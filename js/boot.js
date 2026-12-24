/* Loaded first. The page must never stay blank: if nothing appears, say why. */
(function () {
  "use strict";
  const problems = []; /* the first one is usually the cause */
  const note = (text) => { if (!problems.includes(text) && problems.length < 4) problems.push(text); };
  const nothingShown = () => ![...document.querySelectorAll("main section, #stats")].some((s) => !s.hidden);
  function tell() {
    const box = document.getElementById("boot");
    if (!box || !nothingShown()) return;
    box.hidden = false;
    box.textContent = "The page could not start. Refresh with Ctrl+F5, or try another browser. Details: " +
      (problems.join(" | ") || "the server did not answer");
  }
  addEventListener("error", (e) => {
    if (e.target && String(e.target.href).includes("fonts.g")) return; /* the page works without the web fonts */
    note(e.message
      ? `${e.message} (${String(e.filename).split("/").pop()}:${e.lineno})`
      : `could not load ${(e.target && (e.target.src || e.target.href)) || "a file"}`);
    setTimeout(tell, 500);
  }, true);
  addEventListener("unhandledrejection", (e) => {
    note(String((e.reason && e.reason.message) || e.reason));
    setTimeout(tell, 500);
  });
  addEventListener("load", () => setTimeout(tell, 8000));
})();
