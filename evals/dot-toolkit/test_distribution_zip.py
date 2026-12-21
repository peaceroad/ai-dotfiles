"""Exercise the ZIP recipe in isolation or check a distribution ZIP against HEAD."""

import argparse
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile
import unittest
from zipfile import BadZipFile, ZipFile


ROOT = Path(__file__).resolve().parents[2]
PACKAGE = Path("plugins/dot-toolkit")
MANIFEST = Path("evals/dot-toolkit/manifest.json")
ARCHIVE = ["-c", "core.autocrlf=false", "archive", "--format=zip"]


def check_contents(data, manifest):
    targets = {Path(t["path"]).relative_to(PACKAGE).as_posix(): t for t in manifest["targets"]}
    parents = {p.as_posix() + "/" for name in targets for p in Path(name).parents if p != Path(".")}
    with ZipFile(BytesIO(data)) as archive:
        seen = set()
        for entry in archive.infolist():
            name = entry.filename
            if name in seen or stat.S_ISLNK(entry.external_attr >> 16):
                raise ValueError(f"Duplicate or linked ZIP entry: {name}")
            seen.add(name)
            if entry.is_dir() and name in parents:
                continue
            if name not in targets:
                raise ValueError(f"Unexpected ZIP entry: {name}")
            target = targets[name]
            if (entry.file_size != target["bytes"]
                    or hashlib.sha256(archive.read(entry)).hexdigest() != target["sha256"]):
                raise ValueError(f"ZIP content differs from the manifest: {name}")
        missing = targets.keys() - seen
        if missing:
            raise ValueError(f"Missing ZIP entry: {min(missing)}")
        if json.loads(archive.read("plugin.json"))["version"] != manifest["pluginVersion"]:
            raise ValueError("Plugin and manifest versions differ")


def verify_zip(repo, path, env=None):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=repo, env=env)

    commit = git("rev-parse", "--verify", "HEAD").decode("ascii").strip()
    if git("status", "--porcelain", "--", PACKAGE.as_posix(), MANIFEST.as_posix()):
        raise ValueError("Uncommitted package or manifest changes. Verify the intended commit first.")
    manifest = json.loads(git("show", f"{commit}:{MANIFEST.as_posix()}"))
    check_contents(git(*ARCHIVE, f"{commit}:{PACKAGE.as_posix()}"), manifest)
    data = path.read_bytes()
    check_contents(data, manifest)
    return commit, hashlib.sha256(data).hexdigest()


class DistributionZipTest(unittest.TestCase):
    def test_documented_archive_matches_manifest_with_autocrlf(self):
        manifest = json.loads((ROOT / MANIFEST).read_bytes())
        filename = f"dot-toolkit-{manifest['pluginVersion']}.zip"
        args = [*ARCHIVE, f"--output=../{filename}", f"HEAD:{PACKAGE.as_posix()}"]
        recipe = " ".join(["git", *args])
        verify = f"python -B evals/dot-toolkit/test_distribution_zip.py --verify-zip ../{filename}"
        for guide in (ROOT / PACKAGE / "README.md", ROOT / "docs/dot-toolkit/setup.md"):
            lines = guide.read_text(encoding="utf-8").splitlines()
            self.assertIn(recipe, lines, guide.name)
            self.assertIn(verify, lines, guide.name)

        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp) / "source"
            shutil.copytree(ROOT / PACKAGE, repo / PACKAGE)
            shutil.copyfile(ROOT / ".gitattributes", repo / ".gitattributes")
            (repo / MANIFEST).parent.mkdir(parents=True)
            shutil.copyfile(ROOT / MANIFEST, repo / MANIFEST)
            env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
            env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull)

            def git(*command):
                return subprocess.check_output(["git", *command], cwd=repo, env=env)

            git("init", "-q")
            git("config", "core.autocrlf", "true")
            git("add", "--", ".gitattributes", PACKAGE.as_posix(), MANIFEST.as_posix())
            git("-c", "user.name=Fixture", "-c", "user.email=test@example.invalid",
                "commit", "-qm", "Synthetic distribution fixture")
            git(*args)
            path = repo.parent / filename
            self.assertEqual(verify_zip(repo, path, env), (
                git("rev-parse", "HEAD").decode("ascii").strip(),
                hashlib.sha256(path.read_bytes()).hexdigest(),
            ))

            readme = repo / PACKAGE / "README.md"
            readme.write_bytes(readme.read_bytes() + b"Another candidate\n")
            with self.assertRaisesRegex(ValueError, "Uncommitted"):
                verify_zip(repo, path, env)

    def test_rejects_stale_missing_extra_and_duplicate_entries(self):
        manifest = json.loads((ROOT / MANIFEST).read_bytes())
        files = {Path(t["path"]).relative_to(PACKAGE).as_posix(): (ROOT / t["path"]).read_bytes()
                 for t in manifest["targets"]}
        for name, replacement, error in [
            ("README.md", b"Older content, same version", "differs"),
            ("README.md", None, "Missing"),
            ("extra.md", b"", "Unexpected"),
            ("README.md", files["README.md"], "Duplicate"),
        ]:
            with self.subTest(error=error):
                data = BytesIO()
                with ZipFile(data, "w") as archive:
                    for entry, content in files.items():
                        if entry != name or error == "Duplicate":
                            archive.writestr(entry, content)
                    if error == "Duplicate":
                        with self.assertWarns(UserWarning):
                            archive.writestr(name, replacement)
                    elif replacement is not None:
                        archive.writestr(name, replacement)
                with self.assertRaisesRegex(ValueError, error):
                    check_contents(data.getvalue(), manifest)


if __name__ == "__main__":
    if "--verify-zip" in sys.argv:
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument("--verify-zip", type=Path, required=True)
        try:
            revision, digest = verify_zip(ROOT, parser.parse_args().verify_zip)
        except (OSError, ValueError, KeyError, BadZipFile, subprocess.CalledProcessError) as exc:
            sys.exit(f"ZIP verification failed: {exc}")
        print(f"Verified commit {revision}\nZIP SHA-256 {digest}")
    else:
        unittest.main()
