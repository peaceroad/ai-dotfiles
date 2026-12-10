"""Check the documented ZIP recipe against the working candidate, without a source checkout."""

import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[2]
PACKAGE = Path("plugins/dot-toolkit")


class DistributionZipTest(unittest.TestCase):
    def test_documented_archive_matches_manifest_with_autocrlf(self):
        manifest = json.loads((ROOT / "evals/dot-toolkit/manifest.json").read_bytes())
        filename = f"dot-toolkit-{manifest['pluginVersion']}.zip"
        args = ["-c", "core.autocrlf=false", "archive", "--format=zip", f"--output=../{filename}"]
        tree_arg = f"HEAD:{PACKAGE.as_posix()}"
        recipe = " ".join(["git", *args, tree_arg])
        for guide in (ROOT / PACKAGE / "README.md", ROOT / "docs/dot-toolkit/setup.md"):
            self.assertIn(recipe, guide.read_text(encoding="utf-8").splitlines(), guide.name)

        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp) / "source"
            shutil.copytree(ROOT / PACKAGE, repo / PACKAGE)
            shutil.copyfile(ROOT / ".gitattributes", repo / ".gitattributes")
            env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
            env.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull)

            def git(*command):
                return subprocess.check_output(["git", *command], cwd=repo, env=env)

            git("init", "-q")
            git("config", "core.autocrlf", "true")
            git("add", "--", ".gitattributes", PACKAGE.as_posix())
            tree = git("write-tree").decode("ascii").strip()
            git(*args, f"{tree}:{PACKAGE.as_posix()}")

            targets = {Path(t["path"]).relative_to(PACKAGE).as_posix(): t for t in manifest["targets"]}
            with ZipFile(repo.parent / filename) as archive:
                self.assertCountEqual(
                    [entry.filename for entry in archive.infolist() if not entry.is_dir()], targets.keys()
                )
                for name, target in targets.items():
                    with self.subTest(name=name):
                        data = archive.read(name)
                        self.assertEqual(len(data), target["bytes"])
                        self.assertEqual(hashlib.sha256(data).hexdigest(), target["sha256"])


if __name__ == "__main__":
    unittest.main()
