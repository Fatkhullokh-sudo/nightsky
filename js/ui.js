/* Shared confirmation dialog. Nothing that publishes, spends or deletes happens without it. */
(function () {
  "use strict";
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  function confirmDialog(title, detail, yes = "Confirm") {
    return new Promise((resolve) => {
      const box = el("dialog", "", { className: "ui-dialog" });
      box.setAttribute("aria-labelledby", "uiTitle");
      const what = el("p", detail);
      what.setAttribute("data-no-i18n", "");
      const no = el("button", "Cancel", { type: "button" });
      const ok = el("button", yes, { type: "button", className: "primary" });
      const row = el("div", "", { className: "ui-actions" });
      row.append(no, ok);
      box.append(el("h2", title, { id: "uiTitle" }), what, row);
      const done = (answer) => { box.close(); box.remove(); resolve(answer); };
      no.onclick = () => done(false);
      ok.onclick = () => done(true);
      box.oncancel = (e) => { e.preventDefault(); done(false); };
      document.body.append(box);
      box.showModal();
      no.focus();
    });
  }
  window.UI = { confirm: confirmDialog };
})();
