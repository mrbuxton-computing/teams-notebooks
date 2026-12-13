// The page header and its settings: dark mode, text size, line numbers and
// "one step at a time". Choices are remembered in this browser.
(() => {
  const KEY = "nb-display";
  const root = document.documentElement;
  const settings = {
    dark: matchMedia("(prefers-color-scheme: dark)").matches,
    size: 0,
    lines: false,
    focus: false,
  };
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem(KEY)));
  } catch { /* storage blocked or damaged: use the defaults */ }

  function applyClasses() {
    root.classList.toggle("nb-dark", settings.dark);
    root.classList.toggle("nb-large", settings.size === 1);
    root.classList.toggle("nb-larger", settings.size === 2);
    root.classList.toggle("nb-lines", settings.lines);
    root.classList.toggle("nb-focus", settings.focus);
  }
  applyClasses(); // before the page is drawn, so there is no flash of white

  const ICON = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>',
  };
  const svg = (name) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

  const HEADER = `
    <a class="nb-btn nb-home-link" href="../../tab" target="_parent" aria-label="All notebooks">${svg("back")}</a>
    <div class="nb-title"><strong></strong><span class="nb-saved"></span></div>
    <div class="nb-actions">
      <button type="button" class="nb-btn" data-panel="nb-display" aria-expanded="false" aria-label="Display settings">Aa</button>
      <button type="button" class="nb-switch" role="switch" aria-label="Dark mode"><span></span></button>
      <button type="button" class="nb-btn nb-download" data-command="download">Download</button>
      <button type="button" class="nb-btn" data-panel="nb-more" aria-expanded="false" aria-label="More">${svg("more")}</button>
    </div>`;
  const PANELS = `
    <div id="nb-display" class="nb-panel" hidden>
      <strong id="nb-size-label">Text size</strong>
      <div class="nb-sizes" role="group" aria-labelledby="nb-size-label">
        <button type="button" data-size="0" aria-label="Standard">A</button>
        <button type="button" data-size="1" aria-label="Large">A</button>
        <button type="button" data-size="2" aria-label="Larger">A</button>
      </div>
      <label>One step at a time<input type="checkbox" data-setting="focus"></label>
      <label>Line numbers<input type="checkbox" data-setting="lines"></label>
    </div>
    <div id="nb-more" class="nb-panel nb-menu" hidden>
      <button type="button" data-command="notebook:insert-cell-below">Add a code cell</button>
      <button type="button" data-command="notebook:run-all-cells">Run all</button>
      <button type="button" data-command="restart">Restart Python</button>
      <button type="button" class="nb-menu-download" data-command="download">Download</button>
    </div>
    <nav id="nb-steps" aria-label="Steps" hidden>
      <button type="button" data-step="-1">Back</button>
      <span aria-live="polite"></span>
      <button type="button" data-step="1">Next</button>
    </nav>`;

  const waitFor = async (get) => {
    let value;
    while (!(value = get())) await new Promise((resolve) => setTimeout(resolve, 50));
    return value;
  };

  async function start() {
    const top = await waitFor(() => document.querySelector("#top-panel"));
    const app = await waitFor(() => window.jupyterapp);
    const panel = await waitFor(() => app.shell.currentWidget?.context && app.shell.currentWidget);
    const notebook = panel.content;

    const header = document.createElement("div");
    header.className = "nb-header";
    header.innerHTML = HEADER;
    top.append(header);
    const extras = document.createElement("div");
    extras.className = "nb-extras";
    extras.innerHTML = PANELS;
    document.body.append(extras);

    const find = (selector) => header.querySelector(selector) ?? extras.querySelector(selector);
    const all = (selector) => [...header.querySelectorAll(selector), ...extras.querySelectorAll(selector)];

    // ---- Title and saved state
    const name = panel.context.path.split("/").pop().replace(/\.ipynb$/, "").replace(/[-_]+/g, " ");
    find(".nb-title strong").textContent = name.charAt(0).toUpperCase() + name.slice(1);
    const showSaved = () => {
      find(".nb-saved").textContent = panel.context.model.dirty ? "Not saved yet" : "Saved";
    };
    panel.context.model.stateChanged.connect(showSaved);
    panel.context.saveState.connect((_, state) => {
      if (state === "failed") find(".nb-saved").textContent = "Couldn't save. Download your work.";
      else showSaved();
    });
    showSaved();

    // Tries to save. Returns true only if everything on screen is saved.
    async function trySave() {
      document.activeElement?.blur(); // stores an answer that is still being typed
      try {
        if (panel.context.model.dirty) await panel.context.save();
      } catch (error) {
        console.error("Save failed", error);
      }
      return !panel.context.model.dirty;
    }

    // Downloads what is on screen, not the saved copy, so it still works when
    // saving doesn't.
    async function download() {
      await trySave();
      const text = JSON.stringify(panel.context.model.toJSON(), null, 1) + "\n";
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([text], { type: "application/x-ipynb+json" }));
      link.download = panel.context.path.split("/").pop();
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    }

    // Save before going back to the home page. If that fails, stay here, where
    // the header says to download the work.
    find(".nb-home-link").addEventListener("click", async (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const { href } = event.currentTarget;
      if (await trySave()) window.parent.location.assign(href);
    });

    // ---- Steps: a new step starts at each text cell that begins with a heading
    let step = 0;
    const getSteps = () => {
      const steps = [];
      for (const cell of notebook.widgets) {
        const heading = cell.model.type === "markdown" && /^\s*#{1,3}\s/.test(cell.model.sharedModel.getSource());
        if (heading || !steps.length) steps.push([]);
        steps.at(-1).push(cell);
      }
      return steps;
    };
    function showSteps() {
      const steps = getSteps();
      step = Math.max(0, Math.min(step, steps.length - 1));
      steps.forEach((cells, i) =>
        cells.forEach((cell) => cell.node.classList.toggle("nb-off", settings.focus && i !== step)));
      const nav = find("#nb-steps");
      nav.hidden = !settings.focus;
      nav.querySelector("span").textContent = `Step ${step + 1} of ${steps.length}`;
      nav.querySelector('[data-step="-1"]').disabled = step === 0;
      nav.querySelector('[data-step="1"]').disabled = step >= steps.length - 1;
      return steps;
    }
    notebook.model.cells.changed.connect(() => requestAnimationFrame(showSteps));
    notebook.activeCellChanged.connect((_, cell) => {
      // Shift+Enter moves to the next cell. Don't let it wander into a hidden step.
      if (!settings.focus || !cell) return;
      const current = getSteps()[step] ?? [];
      if (current.length && !current.includes(cell)) {
        requestAnimationFrame(() => {
          const last = notebook.widgets.indexOf(current.at(-1));
          if (last >= 0 && settings.focus && getSteps()[step]?.includes(current.at(-1))) notebook.activeCellIndex = last;
        });
      }
    });

    // ---- Settings
    async function apply() {
      applyClasses();
      try {
        localStorage.setItem(KEY, JSON.stringify(settings));
      } catch { /* not remembered, but still works */ }
      const toggle = find(".nb-switch");
      toggle.setAttribute("aria-checked", settings.dark);
      toggle.firstElementChild.innerHTML = svg(settings.dark ? "moon" : "sun");
      for (const button of all("[data-size]")) button.setAttribute("aria-pressed", Number(button.dataset.size) === settings.size);
      for (const box of all("[data-setting]")) box.checked = settings[box.dataset.setting];
      showSteps();
      const theme = settings.dark ? "JupyterLab Dark" : "JupyterLab Light";
      await app.commands.execute("apputils:change-theme", { theme });
    }

    // ---- Panels
    function openPanel(id) {
      for (const button of all("[data-panel]")) {
        const open = button.dataset.panel === id;
        button.setAttribute("aria-expanded", open);
        find(`#${button.dataset.panel}`).hidden = !open;
      }
    }
    const openButton = () => all('[data-panel][aria-expanded="true"]')[0];
    document.addEventListener("pointerdown", (event) => {
      if (openButton() && !event.target.closest?.(".nb-panel, [data-panel]")) openPanel(null);
    }, true);
    for (const area of [header, extras]) {
      area.addEventListener("keydown", (event) => {
        const button = openButton();
        if (event.key === "Escape" && button) {
          openPanel(null);
          button.focus();
        }
      });
      area.addEventListener("change", (event) => {
        const { setting } = event.target.dataset;
        if (!setting) return;
        settings[setting] = event.target.checked;
        if (setting === "focus") {
          step = Math.max(0, getSteps().findIndex((cells) => cells.includes(notebook.activeCell)));
        }
        apply();
      });
      area.addEventListener("click", async (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        const { panel: panelId, size, command, step: move } = button.dataset;
        if (panelId) {
          openPanel(button === openButton() ? null : panelId);
        } else if (size) {
          settings.size = Number(size);
          apply();
        } else if (button.matches(".nb-switch")) {
          settings.dark = !settings.dark;
          apply();
        } else if (move) {
          step += Number(move);
          const cells = showSteps()[step];
          notebook.deselectAll();
          notebook.activeCellIndex = notebook.widgets.indexOf(cells[0]);
          notebook.node.querySelector(".jp-WindowedPanel-outer").scrollTop = 0;
        } else if (command) {
          openPanel(null);
          if (command === "download") {
            await download();
          } else if (command === "restart") {
            await window.nbRestartPython(app, panel);
          } else {
            app.commands.execute(command);
          }
        }
      });
    }
    await apply();
  }
  start().catch((error) => console.error("Header failed to load", error));
})();
