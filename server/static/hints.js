// Tracked hints. In a text (Markdown) cell, write [hint 1], [hint 2] and so on.
// Each becomes a button. The pupil gives their initials, the teacher's Power
// Automate flow records the request, and its reply is shown as the hint.
// The flow's address is in the notebook's own metadata, never in this public code:
//   "hints": { "worksheet": "KrillionDictionaries", "url": "https://..." }
(() => {
  const HOSTS = [".api.powerplatform.com", ".logic.azure.com"]; // Power Automate only
  const INITIALS = "nb-initials"; // forgotten when the tab closes, as computers are shared
  const SAVED = "nb_hints";
  const boxes = new WeakMap();

  const panel = () => window.jupyterapp?.shell.currentWidget;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  async function request(number, name) {
    const { url, worksheet } = panel().content.model.sharedModel.getMetadata("hints") ?? {};
    const address = new URL(url);
    if (address.protocol !== "https:" || !HOSTS.some((host) => address.hostname.endsWith(host))) {
      throw new Error("The hints address is not a Power Automate address");
    }
    const response = await fetch(address, {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      body: JSON.stringify({ name, task: number, worksheet }),
      signal: AbortSignal.timeout(30000),
    });
    const hint = (await response.text()).trim();
    if (!response.ok || !hint) throw new Error(`The hint flow replied ${response.status}`);
    return hint;
  }

  function createBox(cell, number) {
    const box = element("div", "nb-hint-box");
    const button = element("button", "nb-hint-open", `Show hint ${number}`);
    button.type = "button";

    const form = element("form", "nb-hint-form");
    const label = element("label", "", "Your initials");
    const input = element("input", "");
    input.maxLength = 10;
    input.required = true;
    input.autocomplete = "off";
    input.spellcheck = false;
    label.append(input);
    const send = element("button", "nb-hint-send", "Get the hint");
    const cancel = element("button", "", "Cancel");
    cancel.type = "button";
    const note = element("p", "", "Your teacher will see that you asked for this hint.");
    form.append(note, label, send, cancel);
    form.hidden = true;

    const status = element("p", "nb-hint-status");
    status.setAttribute("role", "status");
    const answer = element("div", "nb-hint-answer");
    answer.hidden = true;
    box.append(button, form, status, answer);

    const showHint = (hint) => {
      button.hidden = true;
      form.hidden = true;
      status.textContent = "";
      answer.hidden = false;
      answer.replaceChildren(
        element("p", "", "Here is a working answer. Compare it with yours."),
        element("pre", "", hint));
    };
    const saved = cell.model.getMetadata(SAVED)?.[number];
    if (saved) showHint(saved);

    button.addEventListener("click", () => {
      button.hidden = true;
      form.hidden = false;
      input.value = sessionStorage.getItem(INITIALS) ?? "";
      (input.value ? send : input).focus();
    });
    cancel.addEventListener("click", () => {
      form.hidden = true;
      status.textContent = "";
      button.hidden = false;
      button.focus();
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = input.value.trim().toUpperCase();
      if (!name || send.disabled) return;
      sessionStorage.setItem(INITIALS, name);
      send.disabled = true;
      cancel.disabled = true;
      status.textContent = "Getting your hint...";
      try {
        const hint = await request(number, name);
        // Saved in the notebook, so opening it again doesn't count as another request.
        cell.model.setMetadata(SAVED, { ...cell.model.getMetadata(SAVED), [number]: hint });
        showHint(hint);
        panel()?.context.save();
      } catch (error) {
        console.error(error);
        status.textContent = "Sorry, the hint did not load. Put your hand up and your teacher will help.";
      } finally {
        send.disabled = false;
        cancel.disabled = false;
      }
    });
    return box;
  }

  function updateCell(cell) {
    if (cell.model.type !== "markdown" || !cell.rendered) return;
    const shared = cell.model.sharedModel;
    const source = shared.getSource();
    if (/\[hint \d+\]/i.test(source)) {
      shared.setSource(source.replace(/\[hint (\d+)\]/gi, '<span class="nb-hint">$1</span>'));
      return; // Jupyter redraws the cell, which brings us back here
    }
    for (const place of cell.node.querySelectorAll(".jp-MarkdownOutput .nb-hint")) {
      if (place.querySelector(".nb-hint-box")) continue;
      const number = Number(place.textContent);
      if (!number) continue;
      if (!boxes.has(cell)) boxes.set(cell, new Map());
      const mine = boxes.get(cell);
      if (!mine.has(number)) mine.set(number, createBox(cell, number));
      place.replaceChildren(mine.get(number));
    }
  }

  new MutationObserver(() => {
    for (const cell of panel()?.content?.widgets ?? []) updateCell(cell);
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
