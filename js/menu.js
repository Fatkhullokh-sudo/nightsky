/* "Log in" and "Sign up" lead to the same form with a different heading. */
(function () {
  "use strict";
  const title = () => {
    const signup = location.hash === "#signup";
    document.getElementById("authTitle").textContent = signup ? "Create your account" : ["", "#login"].includes(location.hash) ? "Log in" : "Log in to continue";
    document.getElementById("auth").classList.toggle("signup", signup);
  };
  window.addEventListener("hashchange", title);
  title();
})();
