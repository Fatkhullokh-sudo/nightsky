/* Practice workspaces: separate sets of campaigns, accounts and imported files in this browser. */
(function (root) {
  "use strict";
  const MAIN = { id: "main", name: "Demo workspace" };
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  const list = () => {
    const saved = get("ns-workspaces");
    return [MAIN].concat(Array.isArray(saved) ? saved.filter((w) => w && w.id && w.name && w.id !== "main") : []);
  };
  const current = () => list().find((w) => w.id === get("ns-workspace")) || MAIN;
  root.Workspace = {
    list, current,
    key: (base) => (current().id === "main" ? base : `${base}:${current().id}`),
    choose: (id) => set("ns-workspace", id),
    add(name) {
      const w = { id: `w${Date.now().toString(36)}`, name: String(name).trim().slice(0, 40) };
      if (!w.name) return null;
      set("ns-workspaces", list().slice(1).concat(w).slice(-10));
      set("ns-workspace", w.id);
      return w;
    },
  };
})(this);
