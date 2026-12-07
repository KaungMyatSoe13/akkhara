/* Akkhara site: language switch, the live leaf demo, copy buttons.
 * The demo first types one chat line once, with real engine output (demo-data.json); when the visitor
 * starts typing, it loads the real web engine (engine/, about 6 MB once) and converts what they type. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ------------------------------------------------------------ language
  function setLang(l) {
    root.dataset.lang = l;
    root.lang = l;
    try { localStorage.setItem("akkhara-lang", l); } catch (e) {}
    document.querySelectorAll("[data-set-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setLang === l)));
    renderStatus();
    renderStrip();
  }
  let saved = null;
  try { saved = localStorage.getItem("akkhara-lang"); } catch (e) {}
  document.querySelectorAll("[data-set-lang]").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.setLang)));

  // two-language text for things the script writes
  const T = (my, en) => `<span class="t" lang="my">${my}</span><span class="t" lang="en">${en}</span>`;

  // ------------------------------------------------------------ copy
  function flashCopied(btn) {
    const old = btn.innerHTML;
    btn.innerHTML = `<svg class="ic"><use href="#i-check"/></svg>` + T("ကူးပြီး", "Copied");
    setTimeout(() => { btn.innerHTML = old; }, 1600);
  }
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    flashCopied(btn);
  }
  document.querySelectorAll("[data-copy]").forEach((b) =>
    b.addEventListener("click", () => copy(document.getElementById(b.dataset.copy).textContent, b)));

  // ------------------------------------------------------------ demo state
  const el = { input: $("#typed"), done: $("#done"), now: $("#now"), strip: $("#strip"), status: $("#status"),
               copy: $("#copy"), clear: $("#clear") };
  const S = { done: [], typed: "", cands: [], sel: 0, auto: true, prev: "" };
  let DEMO = { phrases: [], cands: {} };
  let engine = null, engineState = "idle";       // idle | loading | ready | failed

  function candsFor(t) {
    t = t.trim();
    if (!t) return [];
    if (engine) return engine.convert(t, 6);
    return DEMO.cands[t] || [];
  }

  function update() {
    S.cands = candsFor(S.typed);
    S.sel = Math.min(S.sel, Math.max(0, S.cands.length - 1));
    render();
  }

  function render() {
    const keep = S.done.slice(innerWidth < 760 ? -1 : -2).slice(S.typed.trim() ? -1 : -2);
    el.done.innerHTML = "";
    keep.forEach((c) => {
      const s = document.createElement("span");
      s.textContent = c.text;
      if (c.fresh) { s.className = "fresh"; c.fresh = false; }
      el.done.append(s);
    });
    const t = S.typed.trim();
    el.now.textContent = t ? (S.cands[S.sel] || t) : "";
    renderStrip();
  }

  function renderStrip() {
    el.strip.innerHTML = "";
    if ($("#wrong")) $("#wrong").hidden = true;
    if (!S.typed.trim()) {
      const li = document.createElement("li");
      li.className = "empty";
      li.innerHTML = T("မြန်မာ စကားလုံး ရွေးစရာတွေ ဒီမှာ ပေါ်မယ်", "Burmese choices show up here");
      el.strip.append(li);
      return;
    }
    if (!S.cands.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.innerHTML = engineState === "failed" ? T("အဘိဓာန် မရသေးပါ", "The dictionary didn’t load") : T("ရှာနေတယ်…", "Looking…");
      el.strip.append(li);
      return;
    }
    if ($("#wrong")) $("#wrong").hidden = S.auto || !S.cands.length;
    S.cands.forEach((c, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-current", String(i === S.sel));
      b.innerHTML = `<span class="n">${i + 1}</span><span lang="my"></span>`;
      b.lastChild.textContent = c;
      b.addEventListener("click", () => { takeOver(false); pick(i); el.input.focus(); });
      li.append(b);
      el.strip.append(li);
    });
  }

  function renderStatus() {
    const m = {
      idle: "",
      loading: T("အဘိဓာန် ယူနေတယ် (တစ်ခါပဲ)…", "Getting the dictionary (once)…"),
      ready: T("အဘိဓာန် အဆင်သင့်", "Dictionary ready"),
      failed: T("အဘိဓာန် မရပါ။ ပြန်စမ်းပါ", "Couldn’t load the dictionary. Reload to try again"),
    };
    el.status.innerHTML = S.auto ? T("နမူနာ", "Example") : m[engineState];
  }

  function pick(i, after = "") {
    const t = S.typed.trim();
    if (!t) return;
    const text = (S.cands[i] || t) + after;
    S.done.push({ text, fresh: !reduce });
    S.typed = ""; S.prev = ""; S.sel = 0; S.cands = [];
    el.input.value = "";
    render();
  }

  function keepLetters() {
    const t = S.typed.trim();
    if (!t) return;
    S.done.push({ text: t + " ", fresh: !reduce });
    S.typed = ""; S.prev = ""; S.sel = 0; S.cands = [];
    el.input.value = "";
    render();
  }

  // ------------------------------------------------------------ the visitor types
  function takeOver(clear = true) {
    if (!S.auto) return;
    S.auto = false;
    if (clear) { S.done = []; S.typed = ""; el.input.value = ""; S.cands = []; }
    loadEngine();
    renderStatus();
    render();
  }

  // a click anywhere on the box (the icon too) puts the caret in it
  $(".field").addEventListener("pointerdown", (e) => { if (e.target !== el.input) { e.preventDefault(); el.input.focus(); } });
  el.input.addEventListener("focus", () => takeOver());
  el.input.addEventListener("pointerdown", () => takeOver());

  el.input.addEventListener("input", () => {
    takeOver();
    const v = el.input.value;
    // double space (or the phone's ". " for it): finish with the highlighted choice
    if (v.trim() && (v.endsWith("  ") || (v.endsWith(". ") && S.prev.endsWith(" ")))) {
      S.typed = v.replace(/\.? +$/, "");
      S.cands = candsFor(S.typed);
      pick(S.sel, " ");
      return;
    }
    S.prev = v;
    S.typed = v;
    S.sel = 0;
    update();
  });

  el.input.addEventListener("keydown", (e) => {
    takeOver();
    const has = S.typed.trim() !== "";
    if (/^[1-6]$/.test(e.key) && has && +e.key <= S.cands.length) { e.preventDefault(); pick(+e.key - 1); return; }
    if ((e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) && has && S.cands.length) { e.preventDefault(); S.sel = (S.sel + 1) % S.cands.length; render(); return; }
    if ((e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) && has && S.cands.length) { e.preventDefault(); S.sel = (S.sel - 1 + S.cands.length) % S.cands.length; render(); return; }
    if (e.key === "Enter" && has) { e.preventDefault(); if (e.shiftKey) keepLetters(); else pick(S.sel); return; }
    if (e.key === " " && has && S.sel > 0) { e.preventDefault(); pick(S.sel, " "); return; }
    if (e.key === "Escape" && has) { e.preventDefault(); S.typed = ""; el.input.value = ""; S.prev = ""; update(); return; }
    if (e.key === "Backspace" && !has && S.done.length) { e.preventDefault(); S.done.pop(); render(); }
  });

  el.copy.addEventListener("click", () => {
    takeOver(false);
    const t = S.typed.trim();
    copy(S.done.map((c) => c.text).join("") + (t ? S.cands[S.sel] || t : ""), el.copy);
  });
  el.clear.addEventListener("click", () => {
    takeOver(false);
    S.done = []; S.typed = ""; S.prev = ""; el.input.value = ""; update(); el.input.focus();
  });

  // ------------------------------------------------------------ the real engine
  async function loadEngine() {
    if (engineState !== "idle") return;
    engineState = "loading"; renderStatus();
    try {
      await new Promise((ok, bad) => {
        const s = document.createElement("script");
        s.src = "engine/engine.js"; s.onload = ok; s.onerror = bad;
        document.head.append(s);
      });
      const M = "engine/model/";
      const get = (p) => fetch(M + p).then((r) => { if (!r.ok) throw new Error(p); return r; });
      const gunzip = (buf) => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      const [meta, lmGz, lex, words, wordsNC, english] = await Promise.all([
        get("meta.json").then((r) => r.json()), get("lm.bin.gz").then((r) => r.arrayBuffer()),
        get("lex.json").then((r) => r.json()), get("words.json").then((r) => r.json()),
        get("nc/words_nc.json").then((r) => r.json()).catch(() => null),
        get("english.txt").then((r) => r.text()),
      ]);
      const lmBuffer = await gunzip(lmGz);
      engine = new window.Akkhara.Converter({ meta, lmBuffer, lex, words, wordsNC, english: new Set(english.split("\n")) });
      engineState = "ready";
    } catch (e) {
      engineState = "failed";
    }
    renderStatus();
    update();
  }

  // ------------------------------------------------------------ the example plays itself
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function play() {        // types one example once, then waits for the visitor
    await sleep(600);
    for (const ch of DEMO.phrases[0]) {
      if (!S.auto) return;
      S.typed += ch; el.input.value = S.typed;
      update();
      await sleep(120 + Math.random() * 70);
    }
  }

  fetch("demo-data.json").then((r) => r.json()).then((d) => {
    DEMO = d;
    if (reduce) {               // no self-typing: show one finished example
      S.typed = DEMO.phrases[0]; el.input.value = S.typed; update();
    } else if (S.auto) play();
  }).catch(() => {});

  // ------------------------------------------------------------ newest Mac download (latest.json)
  fetch("latest.json", { cache: "no-store" }).then((r) => r.json()).then((d) => {
    if (d.mac && d.mac.url) $("#mac-zip").href = d.mac.url;
  }).catch(() => {});

  // ------------------------------------------------------------ feedback
  const API = "https://api.k-the.dev/akkhara/v1/feedback";
  const fb = { form: $("#fb-form"), status: $("#fb-status"), send: $("#fb-send"), wrong: $("#wrong") };
  const opened = Date.now();
  fb.wrong.addEventListener("click", () => {     // "Wrong word?" under the demo: fill in what was typed
    $("#fb-typed").value = S.typed.trim() || S.prev.trim();
    $("#fb-got").value = S.cands[S.sel] || "";
    $("#fb-platform").value = "web";
    setTimeout(() => $("#fb-expected").focus({ preventScroll: true }), 500);
  });
  function say(state, my, en) { fb.status.dataset.state = state; fb.status.innerHTML = T(my, en); }
  fb.form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(fb.form));
    if (!v.expected.trim() && !v.message.trim()) {
      say("error", "ဘာထွက်စေချင်လဲ (သို့) တခြား ပြောချင်တာ တစ်ခုခု ရေးပေးပါ။", "Please fill in what you wanted, or write a message.");
      $("#fb-expected").focus();
      return;
    }
    fb.send.disabled = true;
    say("", "ပို့နေတယ်…", "Sending…");
    try {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v, lang: root.dataset.lang, t: Date.now() - opened }) });
      if (!r.ok) throw new Error(r.status);
      fb.form.reset();
      say("ok", "ရပြီ၊ ကျေးဇူးပါ။ ဒါနဲ့ Akkhara ကို ပြင်ပါမယ်။", "Got it, thank you. We’ll use it to fix Akkhara.");
    } catch (err) {
      say("error", "မပို့နိုင်သေးပါ။ အင်တာနက် စစ်ပြီး ပြန်စမ်းပါ။", "Couldn’t send it. Check your internet and try again.");
    }
    fb.send.disabled = false;
  });

  setLang(saved === "en" || saved === "my" ? saved : "my");
  render();
})();
