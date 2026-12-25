/* Opens and closes the menu on small screens. */
(function () {
  "use strict";
  const btn = document.getElementById("menuBtn");
  const menu = document.getElementById("menu");
  const set = (open) => {
    btn.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("open", open);
  };
  btn.onclick = () => set(btn.getAttribute("aria-expanded") !== "true");
  menu.addEventListener("click", (e) => { if (e.target.closest("a, button")) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });

  /* "Log in" and "Sign up" in the menu lead to the same form with a different heading. */
  const title = () => {
    const signup = location.hash === "#signup";
    document.getElementById("authTitle").textContent = signup ? "Create your account" : ["", "#login"].includes(location.hash) ? "Log in" : "Log in to continue";
    document.getElementById("auth").classList.toggle("signup", signup);
  };
  window.addEventListener("hashchange", title);
  title();
})();
