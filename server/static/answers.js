// Fill-in fields for pupils. In a text (Markdown) cell, write
//   [blank]  a short gap, in a sentence or a table
//   [box]    a larger box for a written answer
// Answers are stored in the cell's own text, so they are saved and downloaded
// with the notebook and can be read in any version of Jupyter.
(() => {
  const FIELD = /<span class="nb-(blank|box)">([\s\S]*?)<\/span>/g;
  const SAVE_DELAY = 1500;
  const fieldsByCell = new WeakMap();
  let focused = null;
  let saveTimer;

  // Everything except letters, digits and single spaces is written as a
  // character code, so answers can't be mistaken for Markdown, HTML or maths.
  const encode = (text) =>
    text
      .split("\n")
      .map((line) =>
        line
          .replace(/[^\p{L}\p{N} ]/gu, (c) => `&#${c.codePointAt(0)};`)
          .replace(/^ | (?= )| $/g, "&#160;")
      )
      .join("<br>");

  const decode = (html) =>
    html
      .replace(/<br>/g, "\n")
      .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
      .replace(/ /g, " ");

  const panel = () => window.jupyterapp?.shell.currentWidget;

  function store(cell, index, value) {
    const shared = cell.model.sharedModel;
    const source = shared.getSource();
    let n = -1;
    const next = source.replace(FIELD, (whole, kind) => {
      n += 1;
      return n === index ? `<span class="nb-${kind}">${encode(value)}</span>` : whole;
    });
    if (next === source) return;
    shared.setSource(next);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => panel()?.context.save(), SAVE_DELAY);
  }

  function createField(cell, index, kind) {
    const field = document.createElement(kind === "box" ? "textarea" : "input");
    field.className = "nb-field";
    field.autocomplete = "off";
    field.spellcheck = kind === "box";
    if (kind === "box") field.rows = 3;
    let timer;
    const commit = () => {
      clearTimeout(timer);
      store(cell, index, field.value);
    };
    field.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(commit, 400);
    });
    field.addEventListener("change", commit);
    field.addEventListener("focusin", () => { focused = field; });
    field.addEventListener("focusout", () => {
      // Jupyter redraws the cell after each change, which removes the field for
      // a moment. Only forget it if the pupil really moved somewhere else.
      setTimeout(() => {
        if (focused === field && document.activeElement !== field) focused = null;
      });
    });
    field.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") commit();
      if (event.key === "Enter" && kind === "blank") {
        event.preventDefault();
        const all = [...document.querySelectorAll(".nb-field")];
        all[all.indexOf(field) + 1]?.focus();
      }
    });
    return field;
  }

  function updateCell(cell) {
    if (cell.model.type !== "markdown" || !cell.rendered) return;
    const shared = cell.model.sharedModel;
    const source = shared.getSource();
    if (/\[(blank|box)\]/.test(source)) {
      shared.setSource(source.replace(/\[(blank|box)\]/g, '<span class="nb-$1"></span>'));
      return; // Jupyter redraws the cell, which brings us back here
    }
    const found = [...source.matchAll(FIELD)];
    const places = cell.node.querySelectorAll(".jp-MarkdownOutput .nb-blank, .jp-MarkdownOutput .nb-box");
    if (!found.length || places.length !== found.length) return;

    let fields = fieldsByCell.get(cell);
    if (!fields || fields.length !== found.length) {
      fields = found.map((match, i) => createField(cell, i, match[1]));
      fields.forEach((field, i) => { field.value = decode(found[i][2]); });
      fieldsByCell.set(cell, fields);
    }
    places.forEach((place, i) => {
      const field = fields[i];
      if (field.parentNode === place) return;
      const wasFocused = focused === field;
      const { selectionStart, selectionEnd } = field;
      const label = place.closest("tr")?.cells[0]?.textContent.trim();
      field.setAttribute("aria-label", label ? `Answer for ${label}` : "Your answer");
      place.replaceChildren(field);
      if (wasFocused) {
        field.focus({ preventScroll: true });
        field.setSelectionRange(selectionStart, selectionEnd);
      }
    });
  }

  new MutationObserver(() => {
    for (const cell of panel()?.content?.widgets ?? []) updateCell(cell);
  }).observe(document.documentElement, { childList: true, subtree: true });

  // Double-clicking normally opens a text cell for editing. Don't let pupils do
  // that by accident in a cell that holds their answers.
  document.addEventListener("dblclick", (event) => {
    if (event.target.closest?.(".jp-MarkdownCell")?.querySelector(".nb-field, .nb-hint")) event.stopPropagation();
  }, true);
})();
