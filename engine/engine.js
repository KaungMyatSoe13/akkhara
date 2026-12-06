/* Akkhara engine: Myanglish <-> Burmese, fully offline.
 * JavaScript port of engine/reverse.py (Myanglish -> Burmese) and
 * engine/translit.py (Burmese -> Myanglish). Model files come from tools/export_web.py.
 * Works in the browser (window.Akkhara) and in Node (module.exports) for tests.
 */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------- segment --
  const STACKER = "္", ASAT = "်";
  const BREAK = new RegExp(
    "((?<!္)[က-အ](?!့?[်္])" +
    "|[ဣ-ဪဿ၌-၏၀-။a-zA-Z0-9!-/:-@\\[-`{-~])", "g");

  function syllables(text) {
    const out = [];
    for (const chunk of text.split(/\s+/)) {
      if (!chunk) continue;
      for (const s of chunk.replace(BREAK, "\x00$1").split("\x00")) if (s) out.push(s);
    }
    return out;
  }

  function soundSyllables(text, markStacks) {
    const out = [];
    for (let syl of syllables(text)) {
      let first = true;
      while (syl.includes(STACKER)) {
        const i = syl.indexOf(STACKER);
        let left = syl.slice(0, i);
        syl = syl.slice(i + 1);
        if (!left.endsWith(ASAT)) left += ASAT;
        out.push(first || !markStacks ? left : STACKER + left);
        first = false;
      }
      out.push(first || !markStacks ? syl : STACKER + syl);
    }
    return out;
  }

  function joinSyllables(syls) {
    let out = "";
    for (const s of syls) {
      if (s.startsWith(STACKER) && out.endsWith(ASAT)) {
        if (out.length >= 2 && out[out.length - 2] === "င") out += s;   // kinzi keeps its asat
        else out = out.slice(0, -1) + s;
      } else if (s.startsWith(STACKER)) out += s.slice(1);
      else out += s;
    }
    return out;
  }

  const stripStack = (s) => (s.startsWith(STACKER) ? s.slice(1) : s);

  // -------------------------------------------------------------- normalize --
  const MEDIAL_ORDER = { "ျ": 0, "ြ": 1, "ွ": 2, "ှ": 3 };

  function zawgyiScore(text) {
    const burmese = (text.match(/[က-႟]/g) || []).length;
    if (!burmese) return 0;
    const hits = 2 * (text.match(/[ၠ-႗]/g) || []).length +
      3 * (text.match(/(?:^|[\s၊။])[ေျ]/g) || []).length +
      2 * (text.match(/်[ါ-ူ]/g) || []).length;
    return Math.min(1, (hits / Math.max(1, burmese)) * 4);
  }

  function normalize(text) {
    text = text.replace(/[​‌‍⁠﻿]/g, "").normalize("NFC");
    text = text.replace(/[ျ-ှ]{2,}/g, (m) => [...m].sort((a, b) => MEDIAL_ORDER[a] - MEDIAL_ORDER[b]).join(""));
    text = text.replace(/([ါ-ှ])\1+/g, "$1");
    return text.split("ဥ်").join("ဉ်");
  }

  // ------------------------------------------------------------------- LM --
  class SyllableLM {
    constructor(meta, buf) {
      const view = (name) => {
        const [off, n, type] = meta.layout[name];
        const T = { float32: Float32Array, uint32: Uint32Array, uint16: Uint16Array, uint8: Uint8Array }[type];
        return new T(buf, off, n);
      };
      this.puni = view("puni"); this.alpha1 = view("alpha1");
      this.biOff = view("bi_off"); this.triOff = view("tri_off");
      this.biNext = view("bi_next"); this.triNext = view("tri_next");
      this.biQ = view("bi_q"); this.alpha2 = view("alpha2"); this.triQ = view("tri_q");
      this.deq = new Float64Array(256);
      for (let i = 0; i < 256; i++) this.deq[i] = Math.exp(meta.qmin + i * meta.qstep);
      this.V = this.puni.length;
      this.cache = new Map();
    }
    static find(arr, lo, hi, x) {          // index of x in sorted arr[lo..hi), or -1
      while (lo < hi) {
        const m = (lo + hi) >> 1, v = arr[m];
        if (v === x) return m;
        if (v < x) lo = m + 1; else hi = m;
      }
      return -1;
    }
    pBi(a, b) {
      const pu = Math.exp(this.puni[b]);
      if (a < 0) return pu;
      const lo = this.biOff[a], hi = this.biOff[a + 1];
      if (lo === hi) return pu;
      const j = SyllableLM.find(this.biNext, lo, hi, b);
      return (j >= 0 ? this.deq[this.biQ[j]] : 0) + Math.exp(this.alpha1[a]) * pu;
    }
    logp3(a, b, c) {                         // log P(c | a b); a or b may be -1 (none)
      const key = ((a + 1) * 32768 + (b + 1)) * 32768 + c;
      let v = this.cache.get(key);
      if (v !== undefined) return v;
      const pb = this.pBi(b, c);
      v = Math.log(pb);
      if (a >= 0 && b >= 0) {
        const j = SyllableLM.find(this.biNext, this.biOff[a], this.biOff[a + 1], b);
        if (j >= 0) {
          const lo = this.triOff[j], hi = this.triOff[j + 1];
          if (lo < hi) {
            const t = SyllableLM.find(this.triNext, lo, hi, c);
            v = Math.log((t >= 0 ? this.deq[this.triQ[t]] : 0) + this.deq[this.alpha2[j]] * pb);
          }
        }
      }
      if (this.cache.size > 500000) this.cache.clear();
      this.cache.set(key, v);
      return v;
    }
  }

  // -------------------------------------------------- Myanglish -> Burmese --
  const QWORDS = new Set(["ဘယ်", "ဘာ"]);
  const NOT_Q_AFTER = { "ဘာ": new Set(["သာ", "မှ"]), "ဘယ်": new Set(["မှ", "ဘက်", "သူမှ"]) };
  const PUNCT_M = { ".": "။", ",": "၊" };
  const TOKEN = /[A-Za-z]+|[0-9]+|[^\sA-Za-z0-9]/g;

  class Converter {
    constructor(data) {
      const { meta, lmBuffer, lex, words, wordsNC, english } = data;
      this.vocab = meta.vocab;
      this.plain = this.vocab.map(stripStack);
      this.S = meta.settings;
      this.lm = new SyllableLM(meta, lmBuffer);
      const id = new Map(this.vocab.map((s, i) => [s, i]));
      this.START = id.get("<s>"); this.END = id.get("</s>");
      this.lex = lex;
      this.short = meta.shortcuts;
      // main + non-commercial word lists: keep the best score per word, top 6
      this.words = {};
      for (const src of [words || {}, wordsNC || {}]) {
        for (const sp in src) {
          const merged = new Map((this.words[sp] || []).map((e) => [e[0].join(","), e]));
          for (const e of src[sp]) {
            const k = e[0].join(","), old = merged.get(k);
            if (!old || old[1] < e[1]) merged.set(k, e);
          }
          this.words[sp] = [...merged.values()].sort((x, y) => y[1] - x[1]).slice(0, 6);
        }
      }
      this.english = english;
      let m = 8;
      for (const k in lex) m = Math.max(m, k.length);
      for (const k in this.words) m = Math.max(m, k.length);
      this.maxlen = Math.min(m, 20);
      this.optCache = new Map();
      this.memo = [];                        // [{tok, hyps}] from the last call, reused while typing
    }

    options(spell) {
      let o = this.optCache.get(spell);
      if (o) return o;
      o = [];
      for (const [s, lp] of this.lex[spell] || []) o.push([[s], lp]);
      for (const e of this.short[spell] || []) o.push(e);
      for (const e of this.words[spell] || []) o.push(e);
      this.optCache.set(spell, o);
      return o;
    }

    close(h) { return h.p1 === this.START ? 0 : this.lm.logp3(h.p0, h.p1, this.END); }

    prune(hyps) {
      hyps.sort((x, y) => y.sc - x.sc);
      const kept = [], perLast = new Map(), seen = new Set();
      for (const h of hyps) {
        const key = h.out.join("\x02");
        if (seen.has(key)) continue;
        seen.add(key);
        const n = perLast.get(h.p1) || 0;
        if (n < 4) {
          kept.push(h);
          perLast.set(h.p1, n + 1);
          if (kept.length >= this.S.BEAM) break;
        }
      }
      return kept;
    }

    chunk(hyps, word) {
      const n = word.length, S = this.S, lm = this.lm;
      const states = Array.from({ length: n + 1 }, () => []);
      states[0] = hyps;
      for (let pos = 0; pos < n; pos++) {
        if (!states[pos].length) continue;
        states[pos] = this.prune(states[pos]);
        const maxL = Math.min(this.maxlen, n - pos);
        for (let L = 1; L <= maxL; L++) {
          const opts = this.options(word.slice(pos, pos + L));
          if (!opts.length) continue;
          const target = states[pos + L];
          for (const h of states[pos]) {
            for (const [syls, lch] of opts) {
              let sc = h.sc + S.CHANNEL_W * lch + (pos ? S.SPLIT_PEN : 0), p0 = h.p0, p1 = h.p1;
              for (const s of syls) { sc += lm.logp3(p0, p1, s); p0 = p1; p1 = s; }
              target.push({ sc, p0, p1, out: h.out.concat(syls) });
            }
          }
        }
      }
      const done = this.prune(states[n]);
      let pen = this.english.has(word) ? S.LITERAL_EN : S.LITERAL_OTHER;
      pen *= Math.max(1, n / 4);
      const literal = this.prune(hyps.slice()).map((h) =>
        ({ sc: h.sc + pen + this.close(h), p0: -1, p1: this.START, out: h.out.concat(["\x00" + word]) }));
      return this.prune(done.concat(literal));
    }

    questionFix(out) {
      out = out.slice();
      let bonus = 0, seg = [];
      for (let i = 0; i <= out.length; i++) {
        const end = i === out.length || (typeof out[i] === "string" && out[i][0] === "\x01");
        if (!end) { if (typeof out[i] === "number") seg.push(i); continue; }
        const syls = seg.map((j) => this.plain[out[j]]);
        let hasQ = false;
        for (let k = 0; k < syls.length - 1; k++) {
          const sy = syls[k];
          if (QWORDS.has(sy) && !NOT_Q_AFTER[sy].has(syls[k + 1])) { hasQ = true; break; }
        }
        if (hasQ) {
          const last = syls[syls.length - 1];
          if (last === "လား") out[seg[seg.length - 1]] = "လဲ";
          else if (last === "လဲ") bonus += this.S.QUESTION_W;
          else if (last === "မယ်") bonus -= this.S.QUESTION_W;
        }
        seg = [];
      }
      return [bonus, out];
    }

    render(parts) {
      let buf = "", syls = [];
      const flush = () => { buf += joinSyllables(syls); syls = []; };
      for (const p of parts) {
        if (typeof p === "number") syls.push(this.vocab[p]);
        else if (p[0] === "\x00") { flush(); buf += (buf ? " " : "") + p.slice(1) + " "; }
        else if (p[0] === "\x01") { flush(); buf = buf.replace(/\s+$/, "") + p.slice(1) + " "; }
        else syls.push(p);                    // a syllable changed by questionFix
      }
      flush();
      return buf.replace(/\s+/g, " ").trim();
    }

    static clean(w) { return w.toLowerCase().replace(/(.)\1{2,}/g, "$1$1"); }

    convert(text, k = 3) {
      const toks = text.match(TOKEN) || [];
      let hyps = [{ sc: 0, p0: -1, p1: this.START, out: [] }];
      let i = 0;
      // reuse the work for the words that did not change since the last call
      while (i < toks.length && i < this.memo.length && this.memo[i].tok === toks[i] &&
             (i < toks.length - 1 || false)) { hyps = this.memo[i].hyps; i++; }
      this.memo.length = i;
      for (; i < toks.length; i++) {
        const tok = toks[i];
        if (/^\p{L}+$/u.test(tok)) hyps = this.chunk(hyps, Converter.clean(tok));
        else if (/^\p{Nd}+$/u.test(tok)) hyps = hyps.map((h) => ({ sc: h.sc, p0: -1, p1: this.START, out: h.out.concat(["\x00" + tok]) }));
        else {
          const mark = PUNCT_M[tok] || tok;
          hyps = hyps.map((h) => ({ sc: h.sc + this.close(h), p0: -1, p1: this.START, out: h.out.concat(["\x01" + mark]) }));
        }
        this.memo.push({ tok, hyps });
      }
      const fin = hyps.map((h) => {
        const [bonus, out] = this.questionFix(h.out);
        return { sc: h.sc + this.close(h) + bonus, out };
      }).sort((x, y) => y.sc - x.sc);
      const results = [];
      for (const f of fin) {
        const s = this.render(f.out);
        if (s && !results.includes(s)) results.push(s);
        if (results.length === k) break;
      }
      return results;
    }
  }

  // -------------------------------------------------- Burmese -> Myanglish --
  const DIGITS_MY = "၀၁၂၃၄၅၆၇၈၉";
  const PUNCT_B = { "။": ".", "၊": "," };
  const RUNS = /[က-ဿ၌-႟]+|[0-9၀-၉]+(?:[.,][0-9၀-၉]+)*|[A-Za-z'’]+|./gu;
  const LETTERS = /^[က-ဿ၌-႟]/;
  const FALLBACK = {
    "ာ": "a", "ါ": "a", "ိ": "i", "ီ": "i", "ု": "u", "ူ": "u", "ေ": "ay", "ဲ": "ae",
    "ံ": "an", "ျ": "y", "ြ": "y", "ွ": "w", "ှ": "h", "ဉ": "ny", "ဥ": "u", "ဦ": "oo",
    "ဧ": "ay", "ဣ": "i", "ဤ": "i", "ဩ": "aw", "ဪ": "aw",
  };

  class Transliterator {
    constructor(b2m) {
      this.syl = b2m.syl; this.ctx = b2m.ctx; this.cons = b2m.cons;
      this.joinedSet = new Set(b2m.joined);
    }
    fallback(syl) {
      let out = "";
      for (let i = 0; i < syl.length; i++) {
        if (syl[i + 1] === ASAT) continue;
        out += this.cons[syl[i]] || FALLBACK[syl[i]] || "";
      }
      return out || "?";
    }
    tokens(text) {
      const out = [];
      for (const piece of normalize(text).split(/(\s+)/)) {
        if (!piece) continue;
        if (/^\s+$/.test(piece)) { out.push(["space", " "]); continue; }
        for (const run of piece.match(RUNS) || []) {
          if (LETTERS.test(run)) for (const s of soundSyllables(run)) out.push(["my", s]);
          else out.push(["other", PUNCT_B[run] || run.replace(/[၀-၉]/g, (d) => String(DIGITS_MY.indexOf(d)))]);
        }
      }
      return out;
    }
    probs(val, prev) {
      return (prev !== null && this.ctx[prev + "|" + val]) || this.syl[val] || [[this.fallback(val), 1]];
    }
    suggest(text, k = 3) {
      const toks = this.tokens(text);
      let beam = [[0, []]], prev = null;
      for (const [kind, val] of toks) {
        if (kind !== "my") { beam = beam.map(([lp, parts]) => [lp, parts.concat(["\x00" + val])]); prev = null; continue; }
        const top = this.probs(val, prev).slice(0, Math.max(k, 3));
        const next = [];
        for (const [lp, parts] of beam) for (const [s, p] of top) next.push([lp + Math.log(p), parts.concat([s])]);
        beam = next.sort((x, y) => y[0] - x[0]).slice(0, k * 4);
        prev = val;
      }
      const results = [];
      for (const [, parts] of beam) {
        const words = [];
        let prevSyl = null;
        toks.forEach(([kind, val], i) => {
          const sp = parts[i];
          if (kind === "space") { if (words.length && words[words.length - 1] !== " ") words.push(" "); prevSyl = null; return; }
          const t = sp[0] === "\x00" ? sp.slice(1) : sp;
          if (kind === "other") {
            if (".,?!".includes(t) && t.length === 1 && words.length) {
              if (words[words.length - 1] === " ") words.pop();
              words.push(t);
            } else {
              if (words.length && words[words.length - 1] !== " ") words.push(" ");
              words.push(t);
            }
            prevSyl = null;
            return;
          }
          if (prevSyl !== null && !this.joinedSet.has(prevSyl + "|" + val)) words.push(" ");
          words.push(t);
          prevSyl = val;
        });
        const out = words.join("").replace(/ +/g, " ").trim();
        if (out && !results.includes(out)) results.push(out);
        if (results.length === k) break;
      }
      return results;
    }
  }

  // ---------------------------------------------------------------- loading --
  async function load(base = "model/", fetchFn = root.fetch && root.fetch.bind(root)) {
    const get = (p) => fetchFn(base + p).then((r) => { if (!r.ok) throw new Error(p + ": " + r.status); return r; });
    const opt = (p) => fetchFn(base + p).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [meta, lmBuffer, lex, words, wordsNC, english, b2m] = await Promise.all([
      get("meta.json").then((r) => r.json()), get("lm.bin").then((r) => r.arrayBuffer()),
      get("lex.json").then((r) => r.json()), get("words.json").then((r) => r.json()),
      opt("nc/words_nc.json"), get("english.txt").then((r) => r.text()), get("b2m.json").then((r) => r.json()),
    ]);
    return fromData({ meta, lmBuffer, lex, words, wordsNC, english: new Set(english.split("\n")), b2m });
  }

  function fromData(d) {
    return { toBurmese: new Converter(d), toMyanglish: new Transliterator(d.b2m) };
  }

  const api = { load, fromData, normalize, zawgyiScore, soundSyllables, joinSyllables, Converter, Transliterator };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Akkhara = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
