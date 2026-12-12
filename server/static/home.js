// The home page: recent work saved in this browser, lessons, opening a
// downloaded notebook and starting a new one.
(() => {
  const $ = (selector) => document.querySelector(selector);
  const SHOW = 6;
  // Other tools name their Python differently, which makes Jupyter ask which to use.
  const PYTHON = {
    kernelspec: { display_name: "Python (Pyodide)", language: "python", name: "python" },
    language_info: { name: "python" },
  };
  const MAX_SIZE = 20 * 1024 * 1024;

  // JupyterLite keeps pupils' files in this browser database. Using the same
  // library and names means both pages see the same files.
  const options = { name: `JupyterLite Storage - ${new URL("lite/", location.href).pathname}`, version: 1 };
  const files = localforage.createInstance({ ...options, storeName: "files" });
  const checkpoints = localforage.createInstance({ ...options, storeName: "checkpoints" });

  // ---- Dark mode and text size, shared with the notebook page
  const KEY = "nb-display";
  let display = { dark: matchMedia("(prefers-color-scheme: dark)").matches, size: 0 };
  try {
    display = { ...display, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch { /* use the defaults */ }
  function showDisplay() {
    const classes = document.documentElement.classList;
    classes.toggle("nb-dark", display.dark);
    classes.toggle("nb-large", display.size === 1);
    classes.toggle("nb-larger", display.size === 2);
    const toggle = $(".nb-switch");
    toggle.setAttribute("aria-checked", display.dark);
    toggle.firstElementChild.innerHTML = display.dark
      ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>'
      : '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>';
  }
  $(".nb-switch").addEventListener("click", () => {
    display.dark = !display.dark;
    try {
      localStorage.setItem(KEY, JSON.stringify(display));
    } catch { /* not remembered */ }
    showDisplay();
  });
  showDisplay();

  // ---- Helpers
  const stem = (name) => name.replace(/\.ipynb$/i, "");
  const title = (name) => {
    const text = stem(name).replace(/[-_]+/g, " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const address = (name) => `tab?notebook=${encodeURIComponent(stem(name))}`;
  const open = (name) => window.parent.location.assign(new URL(address(name), location.href));
  const say = (text) => { $("#message").textContent = text; };

  function when(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((day(new Date()) - day(date)) / 86400000);
    const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (days === 0) return `Today at ${time}`;
    if (days === 1) return `Yesterday at ${time}`;
    return date.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
  }

  // Letters, numbers, spaces and a few safe symbols only.
  const cleanName = (name) =>
    stem(name).replace(/[^\p{L}\p{N} _()-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "notebook";

  let lessons = [];
  async function freeName(wanted) {
    const taken = new Set([...(await files.keys()), ...lessons].map((name) => name.toLowerCase()));
    let name = `${wanted}.ipynb`;
    for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `${wanted} (${n}).ipynb`;
    return name;
  }

  async function store(name, content) {
    const now = new Date().toISOString();
    await files.setItem(name, {
      name, path: name, type: "notebook", format: "json", mimetype: "application/x-ipynb+json",
      content, created: now, last_modified: now, size: JSON.stringify(content).length, writable: true,
    });
  }

  // ---- Lists
  const ICON = {
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    remove: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  };
  function iconButton(icon, label, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24">${ICON[icon]}</svg>`;
    button.addEventListener("click", action);
    return button;
  }
  function row(name, detail, buttons = []) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.className = "home-file";
    link.href = address(name);
    link.target = "_parent";
    const heading = document.createElement("strong");
    heading.textContent = title(name);
    link.append(heading);
    if (detail) {
      const small = document.createElement("span");
      small.textContent = detail;
      link.append(small);
    }
    item.append(link, ...buttons);
    return item;
  }
  function empty(text) {
    const item = document.createElement("li");
    item.className = "home-empty";
    item.textContent = text;
    return item;
  }

  function download(file) {
    const text = typeof file.content === "string" ? file.content : JSON.stringify(file.content, null, 1);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "application/x-ipynb+json" }));
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  function ask(dialog) {
    dialog.returnValue = "cancel";
    dialog.showModal();
    return new Promise((resolve) =>
      dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok"), { once: true }));
  }

  async function remove(file) {
    $("#delete-text").textContent = lessons.includes(file.path)
      ? `Your answers in ${title(file.name)} will be deleted from this browser. The blank lesson will still be here.`
      : `${title(file.name)} will be deleted from this browser. You can't undo this.`;
    if (!(await ask($("#delete-dialog")))) return;
    await files.removeItem(file.path);
    await checkpoints.removeItem(file.path);
    await show();
    $("#open").focus();
  }

  let showAll = false;
  async function show() {
    const saved = [];
    await files.iterate((file) => {
      if (file?.type === "notebook" && !file.path.includes("/")) saved.push(file);
    });
    saved.sort((a, b) => new Date(b.last_modified) - new Date(a.last_modified));
    const visible = showAll ? saved : saved.slice(0, SHOW);
    $("#recent").replaceChildren(...(visible.length
      ? visible.map((file) => row(file.name, when(file.last_modified), [
        iconButton("download", `Download ${title(file.name)}`, () => download(file)),
        iconButton("remove", `Delete ${title(file.name)}`, () => remove(file)),
      ]))
      : [empty("Nothing yet. Open a lesson to get started.")]));
    $("#more").hidden = visible.length === saved.length;

    const started = new Set(saved.map((file) => file.path));
    $("#lessons").replaceChildren(...(lessons.length
      ? lessons.map((name) => row(name, started.has(name) ? "Started" : ""))
      : [empty("No lessons yet.")]));
  }
  $("#more").addEventListener("click", () => {
    showAll = true;
    show();
  });

  // ---- Open a downloaded notebook
  async function importFile(file) {
    if (file.size > MAX_SIZE) throw new Error("is too big to open");
    let content;
    try {
      content = JSON.parse(await file.text());
    } catch {
      throw new Error("isn't a notebook, or is damaged");
    }
    if (content?.nbformat !== 4 || !Array.isArray(content.cells)) throw new Error("isn't a notebook this site can open");
    // Never trust saved output from a file: Jupyter then shows it safely.
    for (const cell of content.cells) if (cell?.metadata) delete cell.metadata.trusted;
    content.metadata = { ...content.metadata, ...PYTHON };
    const name = await freeName(cleanName(file.name));
    await store(name, content);
    return name;
  }
  $("#open").addEventListener("click", () => $("#file").click());
  $("#file").addEventListener("change", async (event) => {
    const chosen = [...event.target.files];
    event.target.value = "";
    say("");
    const added = [];
    const problems = [];
    for (const file of chosen) {
      try {
        added.push(await importFile(file));
      } catch (error) {
        problems.push(`${file.name} ${error.message || "couldn't be saved"}.`);
      }
    }
    if (added.length === 1 && !problems.length) return open(added[0]);
    say(problems.join(" "));
    await show();
  });

  // ---- New notebook
  $("#new").addEventListener("click", async () => {
    $("#new-name").value = "";
    if (!(await ask($("#new-dialog")))) return;
    const name = await freeName(cleanName($("#new-name").value));
    await store(name, {
      cells: [{ cell_type: "code", execution_count: null, id: "start", metadata: {}, outputs: [], source: "" }],
      metadata: PYTHON,
      nbformat: 4,
      nbformat_minor: 5,
    });
    open(name);
  });

  async function start() {
    try {
      const response = await fetch("lite/api/contents/all.json");
      lessons = (await response.json()).content
        .filter((file) => file.type === "notebook")
        .map((file) => file.name)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    } catch (error) {
      console.error("Lessons failed to load", error);
    }
    await show();
  }
  const failed = (error) => {
    console.error(error);
    say("This browser is blocking saved files. Check that you aren't in a private window.");
  };
  start().catch(failed);
  // Coming back with the Back button: refresh the list.
  window.addEventListener("pageshow", (event) => { if (event.persisted) show().catch(failed); });
})();
