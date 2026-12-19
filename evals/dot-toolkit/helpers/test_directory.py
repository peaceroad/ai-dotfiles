#!/usr/bin/env python3
"""Synthetic CLI regression tests; never read or update a real dot directory."""

import copy
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[3]
VALIDATOR = ROOT / "plugins/dot-toolkit/skills/dot-directory-management/scripts/validate_directory.py"
SELF = {"schema_version": 1, "self_id": "dot-a"}
DOTS = {"schema_version": 1, "dots": [
    {"id": "dot-a", "display_name": "dot-a"},
    {"id": "dot-b", "display_name": "dot-b"},
]}
CLI_TIMEOUT = 30
SENTINEL = "SYNTHETIC_VALUE_NOT_FOR_DIAGNOSTICS"


class DirectoryValidation(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="dot-directory-test-")
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)

    def snapshot(self):
        return {path.name: hashlib.sha256(path.read_bytes()).hexdigest()
                for path in self.directory.iterdir()}

    def run_cli(self, self_text, dots_text, valid=False, warning=False, command=None):
        for name, content in (("myself.json", self_text), ("dots.json", dots_text)):
            path = self.directory / name
            if content is None:
                path.unlink(missing_ok=True)
            else:
                path.write_bytes(content if isinstance(content, bytes) else content.encode("utf-8"))
        before = self.snapshot()
        if command is None:
            command = [sys.executable, str(VALIDATOR)]
        result = subprocess.run([*command, str(self.directory)],
                                capture_output=True, text=True, check=False, timeout=CLI_TIMEOUT)
        self.assertEqual(result.returncode, 0 if valid else 1, result.stdout + result.stderr)
        self.assertEqual("WARNING" in result.stdout, warning, result.stdout)
        self.assertNotIn(SENTINEL, result.stdout + result.stderr)
        self.assertNotIn("Traceback", result.stdout + result.stderr)
        self.assertEqual(before, self.snapshot(), "read-only validation changed the fixture")
        return result

    def pair(self, myself=None, dots=None, **expect):
        self.run_cli(json.dumps(SELF if myself is None else myself),
                     json.dumps(DOTS if dots is None else dots), **expect)

    def test_valid_pairs(self):
        self.pair(valid=True)
        dots = copy.deepcopy(DOTS)
        dots["dots"][1]["display_name"] = "dot-a"
        self.pair(dots=dots, valid=True)  # IDs, not display names, are unique.
        dots["dots"][1]["location"] = "dot-b cloud"
        dots["dots"][1]["routes"] = []
        self.pair(dots=dots, valid=True)
        for kind in ("github", "task", "conversation"):
            with self.subTest(kind=kind):
                dots["dots"][1]["routes"] = [{"kind": kind, "target": "dot-b"}]
                self.pair(dots=dots, valid=True)

    def test_invalid_versions(self):
        for value in (True, False, 1.0, "1", 2, None):
            for target in ("myself", "dots"):
                with self.subTest(value=value, target=target):
                    myself, dots = copy.deepcopy(SELF), copy.deepcopy(DOTS)
                    (myself if target == "myself" else dots)["schema_version"] = value
                    self.pair(myself, dots)

    def test_invalid_fields_and_references(self):
        for field, value in (("id", ""), ("id", " dot-a"), ("id", True), ("id", "dot a"),
                             ("display_name", " "), ("display_name", None),
                             ("location", ""), ("location", None), ("location", "a\nb"),
                             ("routes", None), ("routes", {})):
            with self.subTest(field=field, value=value):
                dots = copy.deepcopy(DOTS)
                dots["dots"][0][field] = value
                self.pair(dots=dots)
        dots = copy.deepcopy(DOTS)
        dots["dots"].append(copy.deepcopy(dots["dots"][0]))
        self.pair(dots=dots)  # duplicate ID, even with identical contents
        self.pair(dots={"schema_version": 1, "dots": [DOTS["dots"][1]]})
        self.pair(dots={"schema_version": 1, "dots": []})
        self.pair(myself={"schema_version": 1})
        self.pair(dots={"schema_version": 1})
        self.run_cli("[]", json.dumps(DOTS))

    def test_invalid_routes(self):
        for route in ({"kind": "shell", "target": "dot-b"},
                      {"kind": [], "target": "dot-b"},
                      {"kind": "task", "target": True},
                      {"kind": "task", "target": " dot-b"},
                      {"kind": "task"}):
            with self.subTest(route=route):
                dots = copy.deepcopy(DOTS)
                dots["dots"][1]["routes"] = [route]
                self.pair(dots=dots)
        dots = copy.deepcopy(DOTS)
        dots["dots"][1]["routes"] = [{"kind": "task", "target": "dot-b"}] * 2
        self.pair(dots=dots)

    def test_unknown_fields_are_inert_and_values_are_not_printed(self):
        myself, dots = copy.deepcopy(SELF), copy.deepcopy(DOTS)
        myself["unknown"] = {"permission": SENTINEL}
        dots["dots"][1]["unknown"] = {"notes": SENTINEL, "number": 10**100}
        dots["dots"][1]["routes"] = [{"kind": "task", "target": "dot-b", "unknown": SENTINEL}]
        self.pair(myself, dots, valid=True, warning=True)
        # A valid large JSON number is not silently read as float Infinity.
        self.run_cli(json.dumps(SELF), json.dumps(DOTS)[:-1] + ', "unknown": 1e400}',
                     valid=True, warning=True)

    def test_parser_and_missing_pair(self):
        for content in (
            '{"schema_version":1,"self_id":"dot-a","self_id":"dot-b"}',
            '{"schema_version":1,"self_id":"dot-a","unknown":{"a":1,"a":2}}',
            '{"schema_version":1,"self_id":"dot-a","unknown":NaN}',
            '{"schema_version":1,"self_id":"dot-a","unknown":Infinity}',
            '{"schema_version":1,"self_id":"dot-a","unknown":1e999999999999999999999999999}',
            '{"schema_version":1,"self_id":"dot-a",}',
            '{"' + SENTINEL + '":',
            b"\xff",
            "null",
            None,
        ):
            with self.subTest(content_type=type(content).__name__):
                self.run_cli(content, json.dumps(DOTS))
        self.run_cli(json.dumps(SELF), None)
        self.run_cli(None, None)

    def test_memory_error_diagnostic(self):
        # Inject in a bounded child instead of depending on platform memory limits.
        code = """
import json
from pathlib import Path
import runpy
import sys

validator, failed_file, sentinel, directory = sys.argv[1:]
original_load = json.load

def load(handle, **kwargs):
    if Path(handle.name).name == failed_file:
        raise MemoryError(sentinel)
    return original_load(handle, **kwargs)

json.load = load
sys.argv = [validator, directory]
runpy.run_path(validator, run_name="__main__")
"""
        for name in ("myself.json", "dots.json"):
            with self.subTest(name=name):
                command = [sys.executable, "-I", "-B", "-c", code,
                           str(VALIDATOR), name, SENTINEL]
                result = self.run_cli(json.dumps(SELF), json.dumps(DOTS), command=command)
                self.assertEqual(result.stdout, f"ERROR {name}: insufficient memory to read JSON\n")
                self.assertEqual(result.stderr, "")

    def check_non_regular_files(self, create):
        # Do not use snapshot(): reading a FIFO in the parent could also block.
        for name in ("myself.json", "dots.json"):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as temp:
                directory = Path(temp)
                other = "dots.json" if name == "myself.json" else "myself.json"
                content = json.dumps(DOTS if other == "dots.json" else SELF).encode("utf-8")
                (directory / other).write_bytes(content)
                path = directory / name
                create(path)
                before = path.stat()
                result = subprocess.run([sys.executable, str(VALIDATOR), str(directory)],
                                        capture_output=True, text=True, check=False,
                                        timeout=CLI_TIMEOUT)
                self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
                self.assertIn(f"ERROR {name}: expected regular file", result.stdout)
                self.assertNotIn("Traceback", result.stdout + result.stderr)
                self.assertEqual({name, other}, {p.name for p in directory.iterdir()})
                self.assertEqual(content, (directory / other).read_bytes())
                after = path.stat()
                self.assertEqual((before.st_mode, before.st_ino, before.st_mtime_ns),
                                 (after.st_mode, after.st_ino, after.st_mtime_ns))

    def test_rejects_directories(self):
        self.check_non_regular_files(Path.mkdir)

    @unittest.skipUnless(hasattr(os, "mkfifo"), "requires POSIX FIFO support")
    def test_rejects_fifos(self):
        self.check_non_regular_files(os.mkfifo)

    def test_usage_error(self):
        result = subprocess.run([sys.executable, str(VALIDATOR)], capture_output=True, check=False,
                                timeout=CLI_TIMEOUT)
        self.assertEqual(result.returncode, 2)

    def test_selected_directory_is_independent_of_layout_and_working_directory(self):
        # These paths are all synthetic children of a temporary directory.
        # They are arguments, not production defaults or automatic discovery.
        locations = [self.directory / relative for relative in (
            "workspace/.agents/dots",
            "workspace/shared/ai-dotfiles/agents/dots",
            "workspace/scratch/assigned/ai-dotfiles/agents/dots",
            "explicit roster",
        )]
        cache = self.directory / "client-cache/plugin/skills/dot-directory-management"
        cache.mkdir(parents=True)

        def write_pair(location, valid=True):
            location.mkdir(parents=True, exist_ok=True)
            (location / "myself.json").write_text(json.dumps(SELF), encoding="utf-8")
            (location / "dots.json").write_text(json.dumps(DOTS) if valid else "{",
                                                encoding="utf-8")

        def snapshot_tree():
            return {str(path.relative_to(self.directory)): path.read_bytes()
                    for path in self.directory.rglob("*") if path.is_file()}

        def check(location, expected):
            before = snapshot_tree()
            result = subprocess.run([sys.executable, str(VALIDATOR), str(location)],
                                    cwd=cache, capture_output=True, text=True, check=False,
                                    timeout=CLI_TIMEOUT)
            self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
            self.assertEqual(before, snapshot_tree(), "validation changed a directory")

        for selected in locations:
            with self.subTest(selected=selected.relative_to(self.directory)):
                for location in [*locations, cache]:
                    write_pair(location, valid=location == selected)
                check(selected, 0)  # Neither another root nor cwd supplies the pair.
                for location in [*locations, cache]:
                    write_pair(location, valid=location != selected)
                check(selected, 1)  # Valid alternatives must not mask the selected error.

        missing = self.directory / "uncreated/dots"
        check(missing, 1)
        self.assertFalse(missing.exists(), "validation created a missing directory")


if __name__ == "__main__":
    unittest.main()
