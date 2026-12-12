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
for name in ("tab.js", "notebook.css", "display.js", "notebook.js", "answers.js", "hints.js", "puzzles.js", "teaching.py",
             "home.css", "home.js"):
    shutil.copy(STATIC / name, SITE / "static")
for folder in ("fonts", "vendor"):
    shutil.copytree(STATIC / folder, SITE / "static" / folder)

# Apply the pupil look to the notebook page. Each change must match exactly
# once, so a JupyterLite update that moves things fails here, not in a lesson.
page = SITE / "lite" / "notebooks" / "index.html"
html = page.read_text(encoding="utf-8")
for old, new in [
    ("</head>", '<link rel="stylesheet" href="../../static/notebook.css">\n'
     '<script src="../../static/display.js"></script>\n'
     '<script src="../../static/notebook.js"></script>\n'
     '<script src="../../static/answers.js"></script>\n'
     '<script src="../../static/hints.js"></script>\n'
     '<script src="../../static/puzzles.js"></script>\n</head>'),
    ("<title>Jupyter Notebook - Notebooks</title>", "<title>Python Notebooks</title>"),
    ("Loading JupyterLite...", "Getting Python ready..."),
]:
    if html.count(old) != 1:
        sys.exit(f"Expected exactly one {old!r} in {page}")
    html = html.replace(old, new)
page.write_text(html, encoding="utf-8")
shutil.copy(STATIC / "tab.html", SITE)
shutil.copy(STATIC / "home.html", SITE)
shutil.copy(STATIC / "about.html", SITE)
# The bare address works too.
shutil.copy(STATIC / "tab.html", SITE / "index.html")
print(f"Built {SITE}")
