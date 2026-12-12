# Python Notebooks for Teams

A Teams tab that opens Jupyter notebooks with JupyterLite. Python runs in the browser. The server only sends the page and its files.

Run these from this folder in PowerShell.

| Task | Command |
|---|---|
| Install | `py -3.14 -m venv .venv; .\.venv\Scripts\python.exe -m pip install -r requirements.txt` |
| Build the notebook site | `.\.venv\Scripts\python.exe tools\build_site.py` |
| Start the server | `.\.venv\Scripts\python.exe -m uvicorn server.main:app --port 8765` |
| Build the Teams package | `.\.venv\Scripts\python.exe teams\build_package.py https://mrbuxton-computing.github.io/teams-notebooks` |

With the server running, open http://localhost:8765/tab for the home page.

- Starter notebooks go in `lite/files`. Rebuild the site after changing them.
- Colours, fonts and sizes for both themes are at the top of `server/static/notebook.css`. The header, menus and display settings are in `server/static/display.js`. Rebuild after changing either.
- The Teams package is written to `teams/build/python-notebooks.zip`. It contains the host address, so rebuild it if the address changes.
- Saved work stays in the browser on that device. Clearing browser data deletes it.

## Writing worksheets

Add an `.ipynb` file to `lite/files`. It appears under Lessons on the home page, and you can link straight to it: `tab?notebook=example-worksheet`. Use letters, numbers, `-` and `_` in the file name.

In a text (Markdown) cell:

- `[blank]` is a short gap, in a sentence or a table cell.
- `[box]` is a larger box for a written answer.
- `[hint 1]` is a button that asks for the pupil's initials, sends them to your Power Automate flow, and shows the flow's reply. Add the flow to the notebook's metadata: `"hints": {"worksheet": "KrillionDictionaries", "url": "https://..."}`.

In a code cell:

- `____` (four underscores) is a gap pupils type into. The cell runs the finished code.
- `# parsons` as the first line makes a Parsons problem. Write the finished program under it. The site shuffles the lines, and pupils order and indent them.
  - `# parsons: order only` keeps your indentation, so pupils only order the lines.
  - End a line with `# extra` if it is a trick line that doesn't belong.

Cells become puzzles when the notebook is opened, not while you type. Before a Parsons problem is first opened, the file contains the correct order.

Keep notebooks containing a flow's address in `private/`, which is never published. Anyone with the address can send it requests.

Start each task with a heading (`## 2. Fill in the table`). Pupils can turn on "One step at a time", and each heading starts a new step.

Answers are saved inside the notebook, so they are there when it is downloaded and opened in any Jupyter. See `lite/files/example-worksheet.ipynb`.

## Teaching features

- `while` loops stop after 20 runs. To allow more in one cell, add the comment `# loop limit: 100`.
- Error wording and clues are in the `MESSAGES` list in `server/static/teaching.py`. After editing, run `.\.venv\Scripts\python.exe tests\test_teaching.py`. Publishing stops if these tests fail.
- The red stop button restarts Python, so variables are lost. Browsers can't interrupt a loop on GitHub Pages.

## Publishing

Pushing to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/pages.yml`). The local server is only needed for development.

Not built yet: Teams sign-in, saving to the server or OneDrive, and Assignments.
