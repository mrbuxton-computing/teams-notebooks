# Python Notebooks for Teams

A Teams tab that opens Jupyter notebooks with JupyterLite. Python runs in the browser. The server only sends the page and its files.

Run these from this folder in PowerShell.

| Task | Command |
|---|---|
| Install | `py -3.14 -m venv .venv; .\.venv\Scripts\python.exe -m pip install -r requirements.txt` |
| Build the notebook site | `.\.venv\Scripts\python.exe -m jupyter lite build --lite-dir lite --output-dir dist` |
| Start the server | `.\.venv\Scripts\python.exe -m uvicorn server.main:app --port 8765` |
| Build the Teams package | `.\.venv\Scripts\python.exe teams\build_package.py https://mrbuxton-computing.github.io/teams-notebooks` |

With the server running, open http://localhost:8765/tab.

- Starter notebooks go in `lite/files`. Rebuild the site after changing them.
- The Teams package is written to `teams/build/python-notebooks.zip`. It contains the host address, so rebuild it if the address changes.
- Saved work stays in the browser on that device. Clearing browser data deletes it.

Pushing to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/pages.yml`). The local server is only needed for development.

Not built yet: Teams sign-in, saving to the server or OneDrive, and Assignments.
