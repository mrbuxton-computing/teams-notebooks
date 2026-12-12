// Adds a run/stop button beside every code cell, and loads teaching.py (the loop
// limit and error clues) whenever Python starts.
(() => {
  const TEACHING = fetch(new URL("teaching.py", document.currentScript.src)).then((r) => {
    if (!r.ok) throw new Error(`teaching.py: ${r.status}`);
    return r.text();
  });

  async function teach(panel) {
    const code = await TEACHING;
    const kernel = panel.sessionContext.session?.kernel;
    // Running it twice is harmless: teaching.py checks.
    await kernel?.requestExecute({ code, silent: true, store_history: false, allow_stdin: false }).done;
  }

  async function watchKernel() {
    while (!window.jupyterapp?.shell.currentWidget?.sessionContext) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const panel = window.jupyterapp.shell.currentWidget;
    const context = panel.sessionContext;
    const run = () => teach(panel).catch((error) => console.error("Teaching features failed to load", error));
    // Every restart goes through here, including Jupyter's keyboard shortcut.
    const restart = context.restartKernel.bind(context);
    context.restartKernel = async () => {
      await restart();
      run();
    };
    context.kernelChanged.connect((_, change) => {
      if (change.newValue) run();
    });
    await panel.sessionContext.ready;
    run();
  }
  watchKernel();

  const ICONS = {
    run: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.5v11l9-5.5z"/></svg>',
    stop: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5h9v9h-9z"/></svg>',
  };

  function setState(button, running) {
    const state = running ? "stop" : "run";
    if (button.dataset.state === state) return;
    button.dataset.state = state;
    button.innerHTML = ICONS[state];
    button.title = running ? "Stop" : "Run this cell";
    button.setAttribute("aria-label", button.title);
  }

  // Jupyter's own "interrupt" can't break into a loop here: it needs headers
  // that GitHub Pages can't send. Restarting Python always works.
  async function restartPython(app, panel) {
    if (!panel.sessionContext.session?.kernel) return;
    await panel.sessionContext.restartKernel();
    for (const cell of panel.content.widgets) {
      const model = cell.model;
      if (model.type !== "code") continue;
      if (cell.node.querySelector(".jp-InputPrompt")?.textContent.includes("*")) {
        model.executionState = "idle";
        model.executionCount = null;
        cell.setPrompt("");
      }
      // Remove an input() box that nothing is waiting for any more.
      for (const output of [...cell.outputArea.widgets]) {
        if (output.node.querySelector(".jp-Stdin-input")) output.dispose();
      }
    }
    app.commands.execute("apputils:notify", {
      message: "Python has restarted. Run your earlier code again before you carry on.",
      type: "info",
      options: { autoClose: 6000 },
    });
  }

  window.nbRestartPython = restartPython; // used by the menu in display.js

  async function onClick(event) {
    const button = event.currentTarget;
    const app = window.jupyterapp;
    const panel = app?.shell.currentWidget;
    const notebook = panel?.content;
    if (!notebook) return;
    if (button.dataset.state === "stop") {
      button.disabled = true;
      try {
        await restartPython(app, panel);
      } finally {
        button.disabled = false;
      }
      return;
    }
    const waiting = panel.node.querySelector(".jp-Stdin-input");
    if (waiting && panel.sessionContext.pendingInput) {
      waiting.scrollIntoView({ block: "center" });
      waiting.focus();
      app.commands.execute("apputils:notify", {
        message: "Another program is waiting for your answer. Type it in the box and press Enter first.",
        type: "info",
        options: { autoClose: 6000 },
      });
      return;
    }
    const cell = button.closest(".jp-CodeCell");
    const index = notebook.widgets.findIndex((widget) => widget.node === cell);
    if (index < 0) return;
    notebook.deselectAll();
    notebook.activeCellIndex = index;
    app.commands.execute("notebook:run-cell");
  }

  // Turns the plain error text from teaching.py into a card. The text itself is
  // what gets saved, so it is still readable in any other Jupyter.
  const REPORT = /^(Error[^\n]*)\n(?: {4}([^\n]*)\n)?\n([^\n]+)\nClue: ([^\n]+)\n\nPython's message: ([\s\S]+)$/;
  const WARNING =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3.5 22 20.5H2z"/><path d="M12 10v4.5M12 17.5v.1"/></svg>';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function showErrorCards() {
    for (const pre of document.querySelectorAll(".jp-OutputArea-output pre:not([data-nb-seen])")) {
      pre.dataset.nbSeen = "";
      const match = pre.textContent.trim().match(REPORT);
      if (!match) continue;
      const [, where, line, what, clue, message] = match;
      const card = element("div", "nb-error");
      const heading = element("div", "nb-error-where");
      heading.innerHTML = WARNING;
      heading.append(element("span", "", where));
      card.append(heading);
      if (line) card.append(element("code", "", line));
      card.append(element("p", "", what));
      const clueText = element("p");
      clueText.append(element("strong", "", "Clue: "), clue);
      card.append(clueText);
      const details = element("details");
      details.append(element("summary", "", "Python\u2019s message"), element("code", "", message));
      card.append(details);
      pre.hidden = true;
      pre.after(card);
    }
  }

  function update() {
    showErrorCards();
    for (const cell of document.querySelectorAll(".jp-Notebook .jp-CodeCell")) {
      const area = cell.querySelector(".jp-InputArea");
      if (!area) continue;
      let button = area.querySelector(":scope > .nb-run");
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "nb-run";
        button.addEventListener("click", onClick);
        area.append(button);
      }
      // Jupyter shows [*] while a cell is running or waiting its turn.
      const prompt = area.querySelector(".jp-InputPrompt")?.textContent ?? "";
      setState(button, prompt.includes("*"));
    }
  }

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();
