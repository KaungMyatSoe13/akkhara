// The privacy page's language switch (the home page does this in site.js). A file, not inline, so the page can
// forbid inline scripts.
(function () {
  var root = document.documentElement;
  try { var l = localStorage.getItem("akkhara-lang"); if (l === "en" || l === "my") { root.dataset.lang = l; root.lang = l; } } catch (e) {}
  document.addEventListener("DOMContentLoaded", function () {
    var buttons = document.querySelectorAll("[data-set-lang]");
    function mark() { buttons.forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.setLang === root.dataset.lang)); }); }
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        root.dataset.lang = b.dataset.setLang; root.lang = b.dataset.setLang;
        try { localStorage.setItem("akkhara-lang", b.dataset.setLang); } catch (e) {}
        mark();
      });
    });
    mark();
  });
})();
