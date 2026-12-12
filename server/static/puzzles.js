// Code puzzles for pupils. Both build real code in the cell, so Run works as normal
// and the notebook still opens in any Jupyter.
//
//   Gaps: write ____ (four underscores) anywhere in a code cell.
//
//   Parsons problem: write the finished program, with this as the first line:
//     # parsons               pupils order the lines and indent them
//     # parsons: order only   the indentation is already done
//   End a line with  # extra  if it is a trick line that doesn't belong.
//
// Cells are only turned into puzzles when the notebook opens, never while typing.
(() => {
  const GAP = /_{4,}/g;
  const STEP = 4; // spaces for each indent
  const MAX_INDENT = 6;
  const seen = new WeakSet();
  const blocks = new WeakMap();
  let saveTimer;

  const panel = () => window.jupyterapp?.shell.currentWidget;

  function element(tag, className = "", text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    if (tag === "button") node.type = "button";
    return node;
  }

  function store(cell, key, data, source) {
    cell.model.setMetadata(key, data);
    if (cell.model.sharedModel.getSource() !== source) cell.model.sharedModel.setSource(source);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => panel()?.context.save(), 1500);
  }

  // ---- Colouring, to match the normal code cells
  const TOKEN = /(#.*)|([fFrRbB]{0,2}(?:"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?))|\b(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b/g;
  function colour(line) {
    const parts = [];
    let end = 0;
    for (const match of line.matchAll(TOKEN)) {
      if (match.index > end) parts.push(["", line.slice(end, match.index)]);
      parts.push([match[1] ? "nb-c" : match[2] ? "nb-s" : "nb-k", match[0]]);
      end = match.index + match[0].length;
    }
    if (end < line.length) parts.push(["", line.slice(end)]);
    return parts;
  }

  // ---------------------------------------------------------------- gaps
  function fill(template, answers) {
    let n = -1;
    return template.replace(GAP, (gap) => {
      n += 1;
      return answers[n] || gap;
    });
  }

  function createGaps(cell, data) {
    const { template } = data;
    const answers = [...data.answers];
    const block = element("div", "nb-puzzle nb-gaps");
    const inputs = [];
    template.split("\n").forEach((line, row) => {
      const div = element("div", "nb-code-line");
      for (const [type, text] of colour(line)) {
        const holder = element("span", type);
        let end = 0;
        for (const gap of text.matchAll(GAP)) {
          holder.append(text.slice(end, gap.index));
          end = gap.index + gap[0].length;
          const index = inputs.length;
          const input = element("input", "nb-gap");
          input.value = answers[index] ?? "";
          input.autocomplete = "off";
          input.spellcheck = false;
          input.setAttribute("autocapitalize", "none");
          input.setAttribute("aria-label", `Gap ${index + 1}, on line ${row + 1}`);
          const resize = () => { input.style.width = `${Math.max(6, input.value.length + 2)}ch`; };
          resize();
          input.addEventListener("input", () => {
            resize();
            answers[index] = input.value;
            store(cell, "nb_gaps", { template, answers: [...answers] }, fill(template, answers));
          });
          input.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            inputs[index + 1]?.focus();
          });
          inputs.push(input);
          holder.append(input);
        }
        holder.append(text.slice(end));
        div.append(holder);
      }
      block.append(div);
    });
    return block;
  }

  function openGaps(cell) {
    const source = cell.model.sharedModel.getSource();
    let data = cell.model.getMetadata("nb_gaps");
    // Edited in another program since? Then treat it as ordinary code.
    if (data && fill(data.template, data.answers) !== source) data = null;
    if (!data) {
      if (!/_{4,}/.test(source)) return null;
      data = { template: source, answers: (source.match(GAP) ?? []).map(() => "") };
    }
    return createGaps(cell, data);
  }

  // ---------------------------------------------------------------- Parsons problems
  const build = ({ lines, program }) =>
    program.map(([line, indent]) => " ".repeat(indent * STEP) + lines[line].text).join("\n");

  function readParsons(source) {
    const [first, ...rest] = source.split("\n");
    const found = first.match(/^\s*#\s*parsons\b(.*)$/i);
    if (!found) return null;
    const lines = rest.filter((line) => line.trim()).map((line) => {
      const text = line.replace(/\s*#\s*extra\s*$/i, "").replace(/\t/g, " ".repeat(STEP));
      return { text: text.trim(), indent: Math.round(text.search(/\S/) / STEP) };
    });
    const orderOnly = /order/i.test(found[1]);
    if (!orderOnly) for (const line of lines) line.indent = 0;
    const before = lines.map((line) => line.text).join("\n");
    for (let tries = 0; tries < 20; tries += 1) {
      for (let i = lines.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [lines[i], lines[j]] = [lines[j], lines[i]];
      }
      if (lines.map((line) => line.text).join("\n") !== before) break;
    }
    return { lines, orderOnly, program: [] };
  }

  const ICON = {
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    out: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    in: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M6 6l12 12M18 6L6 18"/>',
  };

  function createParsons(cell, state) {
    const { lines, orderOnly } = state;
    let program = state.program.map((item) => [...item]);
    let selected = null; // index in lines
    let dragged = false;

    const block = element("div", "nb-puzzle nb-parsons");
    const help = element("p", "nb-parsons-help", orderOnly
      ? "Drag the blocks into the box in the right order."
      : "Drag the blocks into the box in the right order. Drag right to indent.");
    const bank = element("div", "nb-bank");
    const list = element("div", "nb-program");
    const tools = element("div", "nb-parsons-tools");
    const status = element("p", "nb-sr");
    status.setAttribute("role", "status");
    bank.setAttribute("role", "group");
    bank.setAttribute("aria-label", "Lines to use");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "Your program");
    block.append(help, bank, list, tools, status);

    const place = (line) => program.findIndex(([index]) => index === line);
    const save = () => {
      const data = { lines, orderOnly, program };
      store(cell, "nb_parsons", JSON.parse(JSON.stringify(data)), build(data));
    };
    function change(line, message) {
      selected = line;
      save();
      draw();
      status.textContent = message;
      block.querySelector(`[data-line="${line}"]`)?.focus({ preventScroll: true });
    }

    function add(line, at = program.length, indent = null) {
      // A new line starts level with the one above it.
      const level = orderOnly ? lines[line].indent : indent ?? program[at - 1]?.[1] ?? 0;
      program.splice(at, 0, [line, level]);
      change(line, `Added as line ${at + 1}`);
    }
    const actions = {
      up: (i) => i > 0 && (program.splice(i - 1, 0, program.splice(i, 1)[0]), `Moved to line ${i}`),
      down: (i) => i < program.length - 1 && (program.splice(i + 1, 0, program.splice(i, 1)[0]), `Moved to line ${i + 2}`),
      out: (i) => !orderOnly && program[i][1] > 0 && (program[i][1] -= 1, `Indent ${program[i][1]}`),
      in: (i) => !orderOnly && program[i][1] < MAX_INDENT && (program[i][1] += 1, `Indent ${program[i][1]}`),
      back: (i) => (program.splice(i, 1), "Put back"),
    };
    function act(name) {
      const i = place(selected);
      if (i < 0) return;
      const message = actions[name](i);
      if (message) change(selected, message);
    }

    const labels = { up: "Move up", down: "Move down", out: "Indent less", in: "Indent more", back: "Put back" };
    for (const name of Object.keys(labels)) {
      if (orderOnly && (name === "out" || name === "in")) continue;
      const button = element("button");
      button.dataset.action = name;
      button.title = labels[name];
      button.setAttribute("aria-label", labels[name]);
      button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24">${ICON[name]}</svg>`;
      button.addEventListener("click", () => act(name));
      tools.append(button);
    }

    function lineButton(line, indent, position) {
      const button = element("button", "nb-line");
      button.dataset.line = line;
      for (const [type, text] of colour(lines[line].text)) button.append(element("span", type, text));
      if (position !== null) {
        button.style.marginLeft = `${indent * STEP}ch`;
        button.setAttribute("aria-pressed", selected === line);
        button.setAttribute("aria-label", `Line ${position + 1}, indent ${indent}: ${lines[line].text}`);
      } else if (orderOnly) {
        button.style.marginLeft = `${indent * STEP}ch`;
      }
      button.addEventListener("click", () => {
        if (dragged) return;
        if (place(line) < 0) add(line);
        else {
          selected = line;
          draw();
          block.querySelector(`[data-line="${line}"]`).focus({ preventScroll: true });
        }
      });
      button.addEventListener("pointerdown", (event) => startDrag(event, line, button));
      return button;
    }

    function draw() {
      const unused = lines.map((_, i) => i).filter((i) => place(i) < 0);
      bank.replaceChildren(...unused.map((line) => lineButton(line, lines[line].indent, null)));
      bank.hidden = !unused.length;
      list.replaceChildren(...program.map(([line, indent], i) => {
        const row = element("div", "nb-code-line");
        row.append(lineButton(line, indent, i));
        return row;
      }));
      if (!program.length) list.append(element("p", "nb-parsons-empty", "Drag blocks here, or click them"));
      for (const button of tools.children) button.disabled = place(selected) < 0;
    }

    function startDrag(event, line, button) {
      if (event.button !== 0) return;
      const box = button.getBoundingClientRect();
      const start = { x: event.clientX, y: event.clientY };
      let ghost = null;
      let target = null;
      const marker = element("div", "nb-drop");

      const move = (e) => {
        if (!ghost) {
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
          ghost = button.cloneNode(true);
          ghost.classList.add("nb-ghost");
          ghost.style.width = `${box.width}px`;
          ghost.style.marginLeft = "0";
          block.append(ghost);
          button.classList.add("nb-dragging");
        }
        e.preventDefault();
        const left = box.left + e.clientX - start.x;
        ghost.style.left = `${left}px`;
        ghost.style.top = `${box.top + e.clientY - start.y}px`;
        const area = list.getBoundingClientRect();
        if (e.clientY < area.top - 20 || e.clientY > area.bottom + 20 || e.clientX < area.left - 40 || e.clientX > area.right + 40) {
          target = null;
          marker.remove();
          return;
        }
        const rows = [...list.querySelectorAll(".nb-code-line")].filter((row) => !row.contains(button));
        const at = rows.filter((row) => {
          const r = row.getBoundingClientRect();
          return e.clientY > r.top + r.height / 2;
        }).length;
        const letter = parseFloat(getComputedStyle(button).fontSize) * 0.6;
        const base = area.left + parseFloat(getComputedStyle(list).paddingLeft);
        const wanted = Math.round((left - base) / (letter * STEP));
        const indent = orderOnly ? lines[line].indent : Math.min(MAX_INDENT, Math.max(0, wanted));
        target = { at, indent };
        marker.style.marginLeft = `${indent * STEP}ch`;
        if (rows[at]) rows[at].before(marker);
        else list.append(marker);
      };
      const finish = (e) => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        marker.remove();
        if (!ghost) return;
        ghost.remove();
        button.classList.remove("nb-dragging");
        dragged = true; // ignore the click that follows
        setTimeout(() => { dragged = false; });
        if (e.type === "pointercancel") return;
        const from = place(line);
        if (from >= 0) program.splice(from, 1);
        if (target) add(line, target.at, target.indent);
        else if (from >= 0) change(line, "Put back");
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    }

    block.nbKey = (event) => {
      const line = event.target.closest?.("[data-line]");
      const name = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "out", ArrowRight: "in", Delete: "back", Backspace: "back" }[event.key];
      if (!line || !name || place(Number(line.dataset.line)) < 0) return;
      event.preventDefault();
      selected = Number(line.dataset.line);
      act(name);
    };
    draw();
    return block;
  }

  function openParsons(cell) {
    const source = cell.model.sharedModel.getSource();
    const saved = cell.model.getMetadata("nb_parsons");
    if (saved && build(saved) === source) return createParsons(cell, saved);
    const state = readParsons(source);
    if (!state?.lines.length) return null;
    // Replaces the answer straight away, so it isn't left in the notebook.
    store(cell, "nb_parsons", state, "");
    return createParsons(cell, state);
  }

  // ---------------------------------------------------------------- put them in the page
  function updateCell(cell) {
    if (cell.model.type !== "code") return;
    if (!seen.has(cell)) {
      seen.add(cell);
      const block = openParsons(cell) ?? openGaps(cell);
      if (block) blocks.set(cell, block);
    }
    const block = blocks.get(cell);
    const area = cell.node.querySelector(".jp-InputArea");
    if (!block || !area || block.parentNode === area) return;
    cell.node.classList.add("nb-has-puzzle");
    area.append(block);
  }
  new MutationObserver(() => {
    for (const cell of panel()?.content?.widgets ?? []) updateCell(cell);
  }).observe(document.documentElement, { childList: true, subtree: true });

  // Jupyter treats single keys and mouse presses in a cell as its own shortcuts.
  // Window listeners run first, so puzzles can keep theirs.
  window.addEventListener("keydown", (event) => {
    const block = event.target.closest?.(".nb-puzzle");
    if (!block) return;
    if (event.key === "Enter" && (event.shiftKey || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      block.parentNode.querySelector(":scope > .nb-run")?.click();
    } else if (block.nbKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      block.nbKey(event);
      event.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener("mousedown", (event) => {
    if (event.target.closest?.(".nb-puzzle")) event.stopImmediatePropagation();
  }, true);
})();
