"""Builds the complete static site into ./site, ready for GitHub Pages."""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "server" / "static"
SITE = ROOT / "site"

subprocess.run(
    [sys.executable, "-m", "jupyter", "lite", "build", "--lite-dir", "lite", "--output-dir", "dist"],
    cwd=ROOT, check=True,
)
if SITE.exists():
    shutil.rmtree(SITE)
shutil.copytree(ROOT / "dist", SITE / "lite")
(SITE / "static").mkdir()
shutil.copy(STATIC / "tab.js", SITE / "static")
shutil.copy(STATIC / "tab.html", SITE)
shutil.copy(STATIC / "about.html", SITE)
# The bare address opens the notebook too.
shutil.copy(STATIC / "tab.html", SITE / "index.html")
print(f"Built {SITE}")
