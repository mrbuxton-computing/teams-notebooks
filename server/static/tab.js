// Open the notebook named in the address, e.g. tab?notebook=example-worksheet.
// With no name, show the home page.
const wanted = new URLSearchParams(location.search).get("notebook") ?? "";
document.querySelector("iframe").src = /^[\p{L}\p{N} _()-]+$/u.test(wanted)
  ? `lite/notebooks/index.html?path=${encodeURIComponent(`${wanted}.ipynb`)}`
  : "home.html";

// Tell Teams the tab has loaded. In a normal browser there is no Teams host,
// so this is skipped and the notebook still works.
(async () => {
  if (window.parent === window || !window.microsoftTeams) return;
  try {
    await microsoftTeams.app.initialize();
    microsoftTeams.app.notifySuccess();
  } catch (err) {
    console.warn("Teams did not initialise:", err);
  }
})();
