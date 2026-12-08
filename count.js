/* Akkhara site: the visit counter (see privacy.html, "This website").
 * It sends only: which page, which button (a download, the install line, the demo), and on the first visit
 * of the day the website you came from (its name only). No cookies, no id: to count each visitor once a day,
 * this browser keeps only today's date. Nothing is sent with Global Privacy Control or Do Not Track on. */
(function () {
  "use strict";
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === "1") return;
  if (!/^(k-the\.dev|kaungmyatsoe13\.github\.io)$/.test(location.hostname)) return;   // not on a test copy
  const API = "https://api.k-the.dev/akkhara/v1/hit";
  const page = /privacy/.test(location.pathname) ? "privacy" : "home";
  function send(events, ref) {
    const b = { page, events };
    if (ref !== undefined) b.ref = ref;
    try {
      fetch(API, { method: "POST", keepalive: true, credentials: "omit", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(b) }).catch(() => {});
    } catch (e) {}
  }

  const day = new Date().toISOString().slice(0, 10);
  let first = false;
  try { if (localStorage.getItem("akkhara-seen") !== day) { localStorage.setItem("akkhara-seen", day); first = true; } } catch (e) {}
  if (first) send(["view", "visitor"], document.referrer || "");
  else send(["view"]);

  // each button counts once per page visit
  const done = new Set();
  const event = (e) => { if (!done.has(e)) { done.add(e); send([e]); } };
  const BUTTONS = { "win-dl": "dl-windows", "and-dl": "dl-android", "mac-zip": "dl-mac-zip" };
  document.addEventListener("click", (ev) => {
    const a = ev.target instanceof Element && ev.target.closest("#win-dl, #and-dl, #mac-zip, [data-copy='cmd-install']");
    if (a) event(BUTTONS[a.id] || "dl-mac");
  }, true);
  const typed = document.getElementById("typed");
  if (typed) typed.addEventListener("input", () => event("try"), { once: true });
})();
