/* Practice ad accounts: as many per platform as needed. Real provider connections are listed apart. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
  const own = (n) => { n.setAttribute("data-no-i18n", ""); return n; };
  const button = (label, onclick) => el("button", label, { type: "button", onclick });
  let state = Ads.load();
  const save = () => { state = Ads.normalize(state); Ads.store(state); draw(); };

  Object.entries(Ads.PLATFORMS).forEach(([id, p]) => $("acPlatform").append(own(el("option", p.name, { value: id }))));
  $("addAccount").onsubmit = (e) => {
    e.preventDefault();
    const name = $("acName").value.trim().slice(0, 60);
    $("acError").hidden = !!name && state.accounts.length < 40;
    if (!$("acError").hidden) return;
    state.accounts.push({ id: `a${Date.now().toString(36)}`, platform: $("acPlatform").value, name, active: true });
    $("acName").value = "";
    save();
  };

  function draw() {
    $("accounts").replaceChildren(...(state.accounts.length ? state.accounts.map((a) => {
      const li = el("li");
      li.append(own(el("b", a.name)), own(el("span", Ads.PLATFORMS[a.platform].name)),
        el("span", a.active ? "Active (practice)" : "Disconnected", { className: a.active ? "state on" : "state" }),
        button(a.active ? "Disconnect" : "Reconnect", () => { a.active = !a.active; save(); }),
        button("Remove", async () => {
          if (!(await UI.confirm("Remove this practice account? Its ads stop.", a.name, "Remove"))) return;
          state.accounts = state.accounts.filter((x) => x.id !== a.id);
          save();
        }));
      return li;
    }) : [el("li", "No accounts yet.")]));
  }
  draw();
})();
