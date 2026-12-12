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
