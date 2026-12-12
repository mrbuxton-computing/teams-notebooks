"""Serves the Teams tab page and the built JupyterLite site."""
import mimetypes
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# Windows can take these from the registry and get them wrong, which stops
# browsers loading modules and WebAssembly.
for mime, ext in [
    ("text/javascript", ".js"),
    ("text/javascript", ".mjs"),
    ("application/wasm", ".wasm"),
    ("application/json", ".json"),
    ("application/json", ".ipynb"),
    ("text/css", ".css"),
]:
    mimetypes.add_type(mime, ext)

ROOT = Path(__file__).resolve().parent.parent
STATIC = Path(__file__).resolve().parent / "static"

# https://learn.microsoft.com/microsoftteams/platform/tabs/how-to/tab-requirements
FRAME_ANCESTORS = " ".join([
    "'self'",
    "https://*.cloud.microsoft",
    "https://teams.microsoft.com",
    "https://*.teams.microsoft.com",
    "https://*.microsoft365.com",
    "https://*.office.com",
    "https://outlook.office.com",
    "https://outlook.office365.com",
])

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def add_headers(request, call_next):
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = f"frame-ancestors {FRAME_ANCESTORS}"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers.setdefault("Cache-Control", "no-cache")
    return response


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/tab")
def tab():
    return FileResponse(STATIC / "tab.html")


@app.get("/about")
def about():
    return FileResponse(STATIC / "about.html")


app.mount("/static", StaticFiles(directory=STATIC), name="static")
app.mount("/lite", StaticFiles(directory=ROOT / "dist", html=True), name="lite")
