/* Settings panel: language, theme and what others may see. Browser and Node. */
(function (root) {
  "use strict";
  const I18N = typeof module !== "undefined" ? require("./i18n.js") : root.I18N;

  /* One piece of interface text in the chosen language; unknown text stays as it is. */
  function translate(text, lang) {
    const dict = I18N.words[lang];
    if (!dict) return text;
    const [, before, core, after] = String(text).match(/^(\s*)([\s\S]*?)(\s*)$/);
    const key = core.replace(/\s+/g, " ");
    if (Object.prototype.hasOwnProperty.call(dict, key)) return before + dict[key] + after;
    for (const [re, forms] of I18N.patterns) {
      const m = key.match(re);
      if (m) return before + forms[lang].replace(/\$(\d)/g, (_, i) => translate(m[i], lang)) + after;
    }
    return text;
  }

  if (typeof module !== "undefined") { module.exports = { translate }; return; }

  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
  let lang = read("ns-lang") || "en";

  const ATTRS = ["placeholder", "title", "aria-label"];
  const originals = new WeakMap(); /* node or element -> { key: [english, shown] } */

  function swap(holder, key, current, put) {
    const kept = originals.get(holder) || {};
    /* If the text changed since we wrote it, what is there now is the new English. */
    const english = kept[key] && kept[key][1] === current ? kept[key][0] : current;
    const next = translate(english, lang);
    kept[key] = [english, next];
    originals.set(holder, kept);
    if (next !== current) put(next);
  }

  /* Things people typed themselves are never translated. */
  const SKIP = "script, style, textarea, [data-no-i18n], #chatLog .msg div, #chatLog .msg small";

  function apply(node) {
    if (node.nodeType === 3) {
      const parent = node.parentElement;
      if (parent && !parent.closest(SKIP) && node.data.trim()) swap(node, "text", node.data, (v) => (node.data = v));
      return;
    }
    if (node.nodeType !== 1) return;
    /* An option without a value uses its text as the value. Keep the English one before translating. */
    if (node.tagName === "OPTION" && !node.hasAttribute("value")) node.setAttribute("value", node.textContent);
    ATTRS.forEach((a) => {
      if (node.hasAttribute(a)) swap(node, a, node.getAttribute(a), (v) => node.setAttribute(a, v));
    });
    node.childNodes.forEach(apply);
  }

  const observer = new MutationObserver((changes) => changes.forEach((c) => {
    if (c.type === "childList") c.addedNodes.forEach(apply);
    else apply(c.target);
  }));

  function setLanguage(next, keep = true) {
    lang = next;
    if (keep) write("ns-lang", lang);
    document.documentElement.lang = lang;
    apply(document.body);
  }

  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);

  function select(label, options, value, onChange) {
    const s = el("select");
    s.append(...options.map(([v, name]) => el("option", name, { value: v })));
    s.value = value;
    s.onchange = () => onChange(s.value);
    const l = el("label", label);
    l.append(s);
    return l;
  }

  const panel = el("div", "", { id: "settingsPanel", className: "panel-drop", hidden: true });
  const privacyBox = el("div");
  const languages = select("Language", [["en", "English"], ["uz", "O'zbekcha"], ["ru", "Русский"]], lang, setLanguage);
  languages.querySelector("select").setAttribute("data-no-i18n", "");
  const theme = select("Appearance", [["system", "System"], ["light", "Light mode"], ["dark", "Dark mode"]], root.Theme.mode(), (v) => root.Theme.set(v));
  root.Theme.onChange((mode) => (theme.querySelector("select").value = mode));

  /* The language chosen in another tab, or changed while this page waited in the Back cache. */
  function followLanguage() {
    const next = read("ns-lang") || "en";
    if (next === lang) return;
    setLanguage(next, false);
    languages.querySelector("select").value = next;
  }
  root.addEventListener("storage", (e) => { if (e.key === "ns-lang" || e.key === null) followLanguage(); });
  root.addEventListener("pageshow", (e) => { if (e.persisted) followLanguage(); });
  panel.append(languages, theme, privacyBox);
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", "Settings");
  document.body.append(panel);

  const button = document.getElementById("settingsBtn");
  const toggle = (open) => {
    panel.hidden = !open;
    /* Open under the button, which may sit on a second header row on phones. */
    if (open) panel.style.top = `${Math.max(8, button.getBoundingClientRect().bottom + 8)}px`;
    button.setAttribute("aria-expanded", String(open));
  };
  button.onclick = () => toggle(panel.hidden);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || panel.hidden) return;
    toggle(false);
    button.focus();
  });

  /* Signed-in people choose what others may see. */
  function privacy(options) {
    privacyBox.replaceChildren();
    if (!options) return;
    const owner = options.role === "partner";
    privacyBox.append(el("h3", owner ? "What advertisers can see" : "What media owners can see"),
      el("p", owner ? "Shown to anyone signed in." : "Shown to the owner of an ad you sent for review.", { className: "hint" }));
    const rows = [["show_phone", "Phone number"], ["show_telegram", "Telegram username"]];
    if (owner) rows.push(["show_socials", "Social channels"]);
    rows.forEach(([key, label]) => {
      const box = el("input", "", { type: "checkbox", checked: options.values[key] !== false });
      box.onchange = async () => {
        try { await options.save({ [key]: box.checked }); }
        catch (e) { box.checked = !box.checked; }
      };
      const l = el("label", "", { className: "check" });
      l.append(box, el("span", label));
      privacyBox.append(l);
    });
  }

  document.documentElement.lang = lang;
  apply(document.body);
  observer.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });

  root.Settings = { lang: () => lang, t: (s) => translate(s, lang), privacy };
})(this);
