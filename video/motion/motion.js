// Deterministic motion timeline: window.seek(t) renders the frame at time t (seconds).
const $ = (id) => document.getElementById(id);
const P = (t, a, d) => Math.min(1, Math.max(0, (t - a) / d));
const E = {
  o3: (x) => 1 - Math.pow(1 - x, 3),
  o5: (x) => 1 - Math.pow(1 - x, 5),
  expo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  back: (x) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
};
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function S(el, o) {
  if (typeof el === "string") el = $(el);
  if (!el) return;
  let tr = "";
  if (o.x != null || o.y != null) tr += `translate(${o.x || 0}px,${o.y || 0}px) `;
  if (o.rx != null || o.ry != null) tr += `perspective(1400px) rotateX(${o.rx || 0}deg) rotateY(${o.ry || 0}deg) `;
  if (o.s != null) tr += `scale(${o.s}) `;
  if (o.r != null) tr += `rotate(${o.r}deg) `;
  if (tr || o.x === 0) el.style.transform = tr;
  if (o.o != null) el.style.opacity = o.o;
  if (o.f != null) el.style.filter = o.f;
  else if (o.b != null) el.style.filter = o.b > 0.05 ? `blur(${o.b.toFixed(2)}px)` : "none";
}
// Appear at `a`, optionally leave at `b`.
function vis(el, t, a, opt = {}) {
  const { d = 0.8, dy = 46, dx = 0, s0 = null, blur = 12, ease = E.o5, b = null, bd = 0.5, by = -30, extra = {} } = opt;
  const ki = ease(P(t, a, d)), oi = E.o3(P(t, a, d * 0.55));
  let o = oi, y = (1 - ki) * dy, x = (1 - ki) * dx, s = s0 != null ? lerp(s0, 1, ki) : null, bl = (1 - ki) * blur;
  if (b != null) { const ko = E.io(P(t, b, bd)); o *= 1 - ko; y += ko * by; bl += ko * 8; }
  S(el, Object.assign({ o, x, y, s, b: bl }, extra));
}
function swap(a, b, t, at, d = 0.45) { // a hides, b shows (status flips)
  const k = P(t, at, d);
  S(a, { o: 1 - E.o3(Math.min(1, k * 1.6)), s: lerp(1, 0.85, E.o3(k)), y: 0 });
  S(b, { o: E.o3(P(t, at + d * 0.3, d * 0.7)), s: lerp(1.25, 1, E.back(P(t, at + d * 0.3, d * 0.9))), y: 0 });
}
function split(el) {
  el = typeof el === "string" ? $(el) : el;
  const nodes = [...el.childNodes]; el.innerHTML = ""; const out = [];
  for (const n of nodes) {
    if (n.nodeType === 3) {
      n.textContent.split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) { el.appendChild(document.createTextNode(" ")); return; }
        const m = document.createElement("span"); m.className = "wm"; const i = document.createElement("span"); i.className = "wi"; i.textContent = w; m.appendChild(i); el.appendChild(m); out.push(i);
      });
    } else { const m = document.createElement("span"); m.className = "wm"; m.style.overflow = "visible"; const i = document.createElement("span"); i.className = "wi"; i.appendChild(n); m.appendChild(i); el.appendChild(m); out.push(i); }
  }
  el._w = out; return out;
}
function reveal(el, t, times, d = 0.7) {
  el = typeof el === "string" ? $(el) : el;
  el._w.forEach((w, i) => { const at = Array.isArray(times) ? times[Math.min(i, times.length - 1)] + (i >= times.length ? (i - times.length + 1) * 0.08 : 0) : times + i * 0.075;
    const k = E.o5(P(t, at, d)); w.style.transform = `translateY(${(1 - k) * 108}%)`; w.style.opacity = E.o3(P(t, at, d * 0.5)); });
}
function draw(el, t, a, d, ease = E.io) { el = typeof el === "string" ? $(el) : el; el.style.strokeDashoffset = 1 - ease(P(t, a, d)); }
function typeSeg(el, segs, t, a, cps) { // segs: [[text, cls]]
  let n = Math.max(0, Math.floor((t - a) * cps)); let html = ""; let total = 0;
  for (const [txt, cls] of segs) { total += txt.length; if (n <= 0) break; const part = txt.slice(0, n); n -= part.length;
    const esc = part.replace(/&/g, "&amp;").replace(/</g, "&lt;"); html += cls ? `<span class="${cls}">${esc}</span>` : esc; }
  const done = Math.floor((t - a) * cps) >= total; const blink = !done || Math.floor(t * 2.2) % 2 === 0;
  el.innerHTML = html + (t >= a && blink ? '<span style="display:inline-block;width:.55em;height:1.05em;vertical-align:-.18em;background:#e5432a;margin-left:2px"></span>' : "");
}
const segLen = (segs) => segs.reduce((s, x) => s + x[0].length, 0);
const fmt = (n) => Math.round(n).toLocaleString("en-US");

// ---------- timing ----------
const PL = window.PLAN, VO = PL.vo;
function W(sid, word, n = 0) { let c = 0; for (const w of PL.words[sid]) { if (w[0] === word.toLowerCase()) { if (c === n) return w[1]; c++; } } console.warn("word not found", sid, word, n); return VO[sid]; }
function WE(sid, word, n = 0) { let c = 0; for (const w of PL.words[sid]) { if (w[0] === word.toLowerCase()) { if (c === n) return w[2]; c++; } } return VO[sid]; }
const END = PL.end;
const SC = [
  { id: "A", t0: 0, ch: "", dark: true },
  { id: "B", t0: VO.s02 - 0.5, ch: "01 / 08 · The problem" },
  { id: "L", t0: VO.STING, ch: "", dark: true, hud: false },
  { id: "C", t0: VO.s03 - 0.55, ch: "What Stiles is" },
  { id: "D", t0: VO.s04 - 0.5, ch: "02 / 08 · How a test runs", dark: true },
  { id: "E", t0: VO.s05 - 0.5, ch: "03 / 08 · The attack", dark: true },
  { id: "F", t0: VO.s06 - 0.5, ch: "04 / 08 · Integrators" },
  { id: "G", t0: VO.s07 - 0.5, ch: "05 / 08 · The successor" },
  { id: "H", t0: VO.s08 - 0.5, ch: "06 / 08 · Rule changes", dark: true },
  { id: "I", t0: VO.s09 - 0.5, ch: "07 / 08 · The integrity log" },
  { id: "J", t0: VO.s10 - 0.5, ch: "08 / 08 · Integrate", dark: true },
  { id: "K", t0: VO.s11 - 1.3, ch: "", dark: true, hud: false, fade: true },
];
SC.forEach((s, i) => { s.t1 = i + 1 < SC.length ? SC[i + 1].t0 : END; s.el = $(s.id); s.cam = $(s.id + "cam"); });
const WIPE = 0.85;

// ---------- cues for the audio mix ----------
const CUES = []; const cue = (t, s, g = 1, extra = {}) => CUES.push(Object.assign({ t: +t.toFixed(3), s, g }, extra));
window.CUES = CUES;

// ---------- build dynamic DOM ----------
split("A1"); split("A2"); split("B1"); split("C1"); split("D1"); split("G1"); split("H1"); split("I1"); split("J1"); split("F1");
split("Lword"); split("Ltag"); split("Kword"); split("Ktag");
// Lword: per letter
(() => { const el = $("Lword"); el.innerHTML = ""; el._w = []; for (const ch of "Stiles") { const m = document.createElement("span"); m.className = "wm"; const i = document.createElement("span"); i.className = "wi"; i.textContent = ch; m.appendChild(i); el.appendChild(m); el._w.push(i); } })();
(() => { const b = $("Bbars"); const r = rng(7); for (let i = 0; i < 9; i++) { const d = document.createElement("div"); d.style.cssText = `height:14px;border-radius:7px;background:#e5e4dd;width:${55 + r() * 45}%`; b.appendChild(d); } })();
const BMK = ["v1.0 audited", "commit 4f2a", "rules: quest 50 → 40", "new integration", "commit 9c1e", "upgrade", "commit b7d0", "rules: cap change", "commit 21ac", "new dependency"];
(() => { const m = $("Bmk"); BMK.forEach((l, i) => { const d = document.createElement("div"); d.className = "abs"; d.style.cssText = `left:${300 + i * 430}px;top:0;width:400px`; d.innerHTML = `<div class="mono" style="font-size:18px;color:${i === 0 ? "#0f6b4a" : "#525450"};white-space:nowrap">${l}</div><div style="position:absolute;top:22px;left:0;width:16px;height:16px;border-radius:50%;background:${i === 0 ? "#0f6b4a" : (l.startsWith("rules") ? "#e5432a" : "#111312")};border:3px solid #f3f1ea"></div>`; d.id = "bm" + i; m.appendChild(d); }); })();
function mkGrid(id, rows, cols) { const g = $(id); g.innerHTML = ""; rows.forEach((r, ri) => { const row = document.createElement("div"); row.className = "step"; if (id === "Egrid") row.style.gridTemplateColumns = "190px repeat(5,100px)"; row.id = id + "r" + ri; row.innerHTML = `<span class="mono" style="font-size:19px;color:#a3a59f">step ${ri + 1}</span>` + Array.from({ length: cols }, (_, ci) => `<div class="cell" id="${id}c${ri}_${ci}">✓</div>`).join(""); g.appendChild(row); }); }
mkGrid("Dgrid", [0, 1, 2, 3], 5); mkGrid("Egrid", [0, 1, 2, 3], 5);
(() => { const g = $("Gticks"); ["double-claim", "replay", "normal", "boundary", "unauthorised", "malformed"].forEach((n, i) => { const d = document.createElement("span"); d.className = "tick"; d.id = "gt" + i; d.textContent = "✓"; g.appendChild(d); }); })();
const RECS = [["REGISTER", "v1 registered", 1789492], ["SCENARIOS", "S1–S6 added", 1789498], ["RUN", "run-1 · violation", 1789505], ["FINDING", "fnd-1 · INV-4", 1789505], ["SUITE", "v1 suite 4/6", 1789506], ["VAULT", "Enroll v1 refused", 1789507], ["REGISTER", "v2 registered", 1789510], ["SUCCESSOR", "v1 → v2", 1789513], ["SUITE", "v2 suite 6/6", 1789516], ["VAULT", "Enroll v2 accepted", 1789519], ["RULES", "v2 proposed", 1789520], ["SUITE", "6/6 under rules v2", 1789637]];
const hex = (r, n) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(r() * 16)]).join("");
(() => { const tr = $("Itrack"); const r = rng(42); let prev = "0000"; RECS.forEach(([ty, nm, blk], i) => { const h = hex(r, 4); const d = document.createElement("div"); d.className = "rec card"; d.id = "rc" + i; d.style.left = 150 + i * 360 + "px"; d.style.top = "0px";
  const col = ty === "FINDING" || ty === "RUN" && i === 2 ? "#ad2e1b" : ty === "VAULT" && i === 5 ? "#ad2e1b" : "#7b7d78";
  d.innerHTML = `<div class="ty" style="color:${col}">#${i + 1} · ${ty}</div><div class="nm">${nm}</div><div class="hs">block ${fmt(blk)}<br>prev ${prev}… → <b style="color:#111312;font-weight:500">${h}…</b></div><span class="tick" id="rk${i}" style="position:absolute;right:18px;top:18px;opacity:0">✓</span>`; tr.appendChild(d); prev = h;
  if (i) { const l = document.createElement("div"); l.className = "abs"; l.id = "rl" + i; l.style.cssText = `left:${150 + i * 360 - 60}px;top:92px;width:60px;height:3px;background:#c4c4bd`; tr.appendChild(l); } }); })();
const JSEG = [["import ", "k"], ['"gno.land/r/…/stiles"', "s"], ["\n\n", ""], ["func ", "k"], ["Enroll", "f"], ["(target string) {\n", ""], ["    if ", "k"], ["!", ""], ["stiles", "f"], [".IsVerified(target) {\n", ""], ["        panic", "f"], ["(", ""], ['"NOT_VERIFIED: "', "s"], [" + stiles.StatusOf(target))\n", ""], ["    }\n", ""], ["    ", ""], ["// safe to rely on target", "c"], ["\n}", ""]];
const DSEG = [["1  ", "ln"], ["patron   ", "c"], ["checkin\n", "f"], ["2  ", "ln"], ["patron   ", "c"], ["quest q1\n", "f"], ["3  ", "ln"], ["patron   ", "c"], ["claim 50\n", "f"], ["4  ", "ln"], ["patron   ", "c"], ["quest q2", "f"]];
const ESEG = [["1  ", "ln"], ["attacker ", "c"], ["quest q1\n", "f"], ["2  ", "ln"], ["attacker ", "c"], ["quest q2\n", "f"], ["3  ", "ln"], ["attacker ", "k"], ["claim 100\n", "k"], ["4  ", "ln"], ["attacker ", "c"], ["claim 100", "f"]];
// screenshot wall for the outro
(() => { const w = $("Kwall"); const imgs = ["home-light", "v2-light", "run1-dark", "timeline-light", "fnd1-light", "records-light", "rules-light", "verify-light", "home-dark", "v1-light", "integrate-dark", "realms-light"]; imgs.forEach((n, i) => { const d = document.createElement("div"); d.className = "shot"; d.style.cssText = `left:${(i % 4) * 740}px;top:${Math.floor(i / 4) * 500 + (i % 2) * 60}px;width:700px`; d.innerHTML = `<img src="../hd/${n}.png">`; w.appendChild(d); }); })();
// grain tiles
const GR = []; (() => { for (let k = 0; k < 8; k++) { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); const im = x.createImageData(256, 256); const r = rng(1000 + k); for (let i = 0; i < im.data.length; i += 4) { const v = Math.floor(r() * 255); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); GR.push(`url(${c.toDataURL()})`); } })();
// a floating screenshot card, used as proof inserts
function shotEl(id, img, url, w, parent) { const d = document.createElement("div"); d.className = "shot"; d.id = id; d.style.cssText = `width:${w}px;left:0;top:0;opacity:0`; d.innerHTML = `<div class="browser"><b></b><b></b><b></b><span>${url}</span></div><img src="../hd/${img}.png">`; $(parent).appendChild(d); return d; }
shotEl("Eshot", "run1-dark", "stiles-delta.vercel.app/runs/run-1", 1100, "Ecam");
shotEl("Gshot", "v2-light", "stiles-delta.vercel.app/r/…/tavernpoints/v2", 1100, "Gcam");
shotEl("Ishot", "timeline-light", "stiles-delta.vercel.app/r/…/v2/-/timeline", 1100, "Icam");
shotEl("Jshot", "verify-light", "stiles-delta.vercel.app/verify", 1100, "Jcam");

// ---------- per-scene renderers ----------
const R = {};
let glitchAmt = 0;

R.A = (t) => {
  const w = ["every", "smart", "contract", "makes", "promises"].map((x) => W("s01", x) - 0.1);
  reveal("A1", t, w);
  const tb = W("s01", "but");
  const k = E.io(P(t, tb - 0.2, 0.9));
  S("A1", { y: -k * 120, o: 1 - k * 0.72, s: 1 - k * 0.08 });
  $("A1").style.transformOrigin = "0 0";
  $("Arl").style.height = 1080 * E.io(P(t, W("s01", "balances") - 0.7, 1.2)) + "px";
  vis("Ac1", t, W("s01", "balances") - 0.1, { dx: 80, dy: 0 });
  vis("Ac2", t, W("s01", "nobody") - 0.1, { dx: 80, dy: 0 });
  vis("Ac3", t, tb + 0.1, { dx: 80, dy: 0 });
  ["Ac1", "Ac2"].forEach((id) => { $(id).style.opacity = parseFloat($(id).style.opacity) * (1 - k * 0.55); });
  reveal("A2", t, [W("s01", "who") - 0.1, W("s01", "actually") - 0.1, W("s01", "checks") - 0.1]);
  draw("Aul", t, W("s01", "checks") + 0.25, 0.6);
};
R.B = (t) => {
  vis("Be", t, SC[1].t0 + 0.35, { dy: 20 });
  reveal("B1", t, ["an", "audit", "is", "a", "snapshot"].map((x) => W("s02", x) - 0.1));
  const td = W("s02", "report") - 0.35, tl = W("s02", "left") - 0.1;
  const kd = E.o5(P(t, td, 1.0)), kl = E.io(P(t, tl, 1.4));
  S("Bdoc", { x: (1 - kd) * 500 + kl * -40, y: kl * 30, ry: (1 - kd) * -25 - kl * 8, o: E.o3(P(t, td, 0.5)), s: 1 - kl * 0.06, f: `grayscale(${kl}) brightness(${1 - kl * 0.1})` });
  [...$("Bbars").children].forEach((b, i) => { b.style.opacity = E.o3(P(t, td + 0.4 + i * 0.06, 0.3)); b.style.transform = `scaleX(${E.o5(P(t, td + 0.4 + i * 0.06, 0.5))})`; b.style.transformOrigin = "0 0"; });
  const ts = W("s02", "signed") + 0.1;
  const ks = P(t, ts, 0.35);
  S("Bstamp", { o: E.o3(Math.min(1, ks * 2)) * (1 - kl * 0.4), s: lerp(2.6, 1, E.back(ks)), r: -12 });
  vis("Bsig", t, ts + 0.3, { dy: 10 });
  vis("Bold", t, tl + 0.5, { dy: 14 });
  $("Bdays").textContent = fmt(214 * E.io(P(t, tl + 0.5, VO.s02 + PL.dur.s02 - tl)));
  $("Btrack").style.transform = `scaleX(${E.io(P(t, tl - 0.4, 1.0))})`; $("Btrack").style.transformOrigin = "0 0";
  const pan = E.io(P(t, tl - 0.2, SC[2].t0 - tl + 0.4));
  $("Bmk").style.transform = `translateX(${200 - pan * 2600}px)`;
  BMK.forEach((_, i) => { const x = 300 + i * 430 + 200 - pan * 2600; $("bm" + i).style.opacity = E.o3(P(t, tl - 0.4 + i * 0.05, 0.4)) * (x < 1900 ? 1 : 0); });
  vis("B2", t, W("s02", "while") - 0.1, { dy: 24 });
};
R.L = (t) => {
  const t0 = SC[2].t0;
  $("Lgrid").style.opacity = E.o3(P(t, t0, 1.2));
  const ksq = P(t, t0 + 0.3, 0.7);
  S("Lmark", { s: lerp(0.2, 1, E.back(ksq)), o: E.o3(Math.min(1, ksq * 3)), r: lerp(-20, 0, E.o5(ksq)) });
  draw("Lpath", t, t0 + 0.55, 0.75);
  const kb = P(t, t0 + 1.25, 0.45);
  $("Lblk").setAttribute("y", (7.8 - (1 - E.back(kb)) * 14).toFixed(2)); $("Lblk").style.opacity = E.o3(Math.min(1, kb * 3));
  reveal("Lword", t, t0 + 1.55, 0.8);
  $("Lword")._w.forEach((w, i) => { const at = t0 + 1.55 + i * 0.075; w.style.transform = `translateY(${(1 - E.o5(P(t, at, 0.8))) * 108}%)`; });
  reveal("Ltag", t, t0 + 2.25, 0.8);
  draw("Lul", t, t0 + 3.0, 0.55);
  const sw = P(t, t0 + 1.7, 1.1); $("Lsweep").style.transform = `translateX(${sw * 3000}px) skewX(-18deg)`;
  $("Lglow").style.opacity = 0.4 + 0.6 * Math.exp(-Math.pow((t - (t0 + 1.35)) * 1.6, 2)) + 0.25 * E.o3(P(t, t0, 1));
  S("Lglow", { s: 0.8 + 0.4 * E.o3(P(t, t0 + 1.2, 1.5)) });
};
R.C = (t) => {
  const t0 = SC[3].t0;
  vis("Ce", t, t0 + 0.4, { dy: 20 });
  reveal("C1", t, t0 + 0.55);
  vis("Cc1", t, W("s03", "rules") - 0.15, { dy: 80, s0: 0.96 });
  vis("Cc2", t, W("s03", "promises") - 0.15, { dy: 80, s0: 0.96 });
  vis("Cc3", t, W("s03", "anyone") - 0.15, { dy: 80, s0: 0.96 });
  vis("Cbar", t, W("s03", "data") - 0.2, { dy: 40 });
  const ls = $("Clines").querySelectorAll("path");
  draw(ls[0], t, W("s03", "chain") - 0.2, 0.5); draw(ls[1], t, W("s03", "chain") - 0.05, 0.5); draw(ls[2], t, W("s03", "break") - 0.1, 0.5);
  const tc = W("s03", "break");
  const km = E.io(P(t, W("s03", "try") - 0.3, 0.8));
  S("Ccur", { x: lerp(160, 40, km), y: lerp(140, -120, km), o: E.o3(P(t, W("s03", "anyone"), 0.4)) });
  const kc = Math.exp(-Math.pow((t - tc) * 7, 2));
  S("Cbtn", { s: 1 - 0.07 * kc });
  $("Cbtn").style.boxShadow = `0 0 0 ${18 * E.o3(P(t, tc, 0.6)) * (1 - P(t, tc + 0.3, 0.6))}px rgba(229,67,42,.25)`;
  $("Cpulse").style.opacity = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.4));
};
R.D = (t) => {
  const t0 = SC[4].t0;
  vis("De", t, t0 + 0.35, { dy: 20 });
  reveal("D1", t, t0 + 0.5);
  vis("Dcode", t, W("s04", "scenario") - 0.2, { dx: -60, dy: 0 });
  typeSeg($("Dtxt"), DSEG, t, W("s04", "short"), 26);
  vis("Dtx", t, W("s04", "single") - 0.1, { dy: 0, s0: 1.06 });
  vis("Dtxl", t, W("s04", "transaction") - 0.1, { dy: 16 });
  vis("Dsb", t, W("s04", "throwaway") - 0.2, { dx: 60, dy: 0 });
  const tc = W("s04", "checks") - 0.1, tp = W("s04", "production") - 0.3;
  for (let r = 0; r < 4; r++) { $("Dgridr" + r).style.opacity = E.o3(P(t, W("s04", "throwaway") + 0.1 + r * 0.08, 0.4)); for (let c = 0; c < 5; c++) { const at = tc + (r * 5 + c) * ((tp - tc) / 20); $(`Dgridc${r}_${c}`).className = "cell" + (t >= at ? " ok" : ""); S(`Dgridc${r}_${c}`, { s: t >= at ? lerp(1.35, 1, E.o3(P(t, at, 0.25))) : 1 }); } }
  vis("Dprod", t, W("s04", "production") - 0.15, { dy: 40 });
  const kz = P(t, W("s04", "touched") - 0.05, 0.45);
  S("Dzero", { o: E.o3(Math.min(1, kz * 2)), s: lerp(1.4, 1, E.back(kz)) });
};
R.E = (t) => {
  const t0 = SC[5].t0;
  vis("Ee", t, t0 + 0.3, { dy: 20 });
  vis("Erealm", t, W("s05", "meet") - 0.15, { dy: 60 });
  const tcf = W("s05", "confirmed") - 0.05;
  vis("Epill", t, W("s05", "points") + 0.1, { dy: 20 });
  swap("Epn", "Epb", t, tcf, 0.5); if (t < tcf) { S("Epb", { o: 0 }); S("Epn", { o: 1, s: 1 }); }
  vis("Ecode", t, W("s05", "stranger") - 0.25, { dx: -60, dy: 0 });
  typeSeg($("Etxt"), ESEG, t, W("s05", "submitted") - 0.1, 30);
  vis("Esb", t, W("s05", "four") - 0.2, { dx: 60, dy: 0 });
  const st = [W("s05", "steps") - 0.2, W("s05", "steps") + 0.35, W("s05", "three") - 0.05];
  const tbad = W("s05", "inv-4") + 0.05;
  for (let r = 0; r < 4; r++) {
    $("Egridr" + r).style.opacity = r < 3 ? E.o3(P(t, W("s05", "four") + r * 0.1, 0.4)) : 0.35 * E.o3(P(t, W("s05", "four") + 0.3, 0.4));
    for (let c = 0; c < 5; c++) {
      const el = $(`Egridc${r}_${c}`); let cls = "cell", at = 1e9;
      if (r < 2) at = st[r] + c * 0.07; else if (r === 2 && c < 3) at = st[2] + c * 0.18; else if (r === 2 && c === 3) at = tbad;
      if (t >= at) { cls += r === 2 && c === 3 ? " bad" : " ok"; }
      el.className = cls; el.textContent = r === 2 && c === 3 ? "✕" : r === 2 && c === 4 ? "—" : r === 3 ? "·" : "✓";
      if (r === 2 && c === 4) el.style.color = t >= tbad ? "#5b5f5a" : "transparent";
      if (r === 3) el.style.color = "#5b5f5a";
      S(el, { s: t >= at ? lerp(r === 2 && c === 3 ? 1.9 : 1.35, 1, E.o3(P(t, at, 0.35))) : 1 });
    }
  }
  const tbr = W("s05", "broke") - 0.1;
  const kb = P(t, tbr, 0.6);
  S("Eban", { o: E.o3(Math.min(1, kb * 2)), y: (1 - E.o5(kb)) * 60, s: lerp(1.04, 1, E.o5(kb)) });
  glitchAmt = Math.max(glitchAmt, Math.max(0, 1 - Math.abs(t - (tbad + 0.18)) / 0.32));
  $("rflash").style.opacity = Math.max(parseFloat($("rflash").style.opacity) || 0, 0.9 * Math.exp(-Math.max(0, t - tbad) * 3.2) * (t >= tbad ? 1 : 0));
  const tf = W("s05", "finding") - 0.15;
  const kf = P(t, tf, 0.55);
  S("Efnd", { o: E.o3(Math.min(1, kf * 2)), s: lerp(1.25, 1, E.back(kf)), r: lerp(-4, 2, E.o5(kf)), y: 0 });
  const tsh = WE("s05", "permanent") + 0.15;
  const ksh = E.o5(P(t, tsh, 0.8));
  S("Eshot", { x: 780, y: lerp(1100, 210, ksh), o: E.o3(P(t, tsh, 0.4)), rx: lerp(18, 4, ksh), ry: -10, s: 0.95 });
};
R.F = (t) => {
  const t0 = SC[6].t0;
  vis("Fe", t, t0 + 0.3, { dy: 20 });
  reveal("F1", t, [W("s06", "is", 0), W("s06", "this"), W("s06", "realm"), W("s06", "verified")].map((x) => x - 0.12));
  vis("Fvault", t, W("s06", "vault") - 0.15, { dx: -70, dy: 0 });
  vis("Fq", t, W("s06", "question") - 0.2, { dx: 70, dy: 0 });
  const tn = W("s06", "no") - 0.05;
  S("Fans", { o: E.o3(P(t, tn, 0.3)), x: (1 - E.o5(P(t, tn, 0.5))) * 20 });
  const td = W("s06", "deposit") - 0.25, tr = W("s06", "refused") - 0.05;
  const kin = E.io(P(t, td, tr - td)), kout = E.o5(P(t, tr, 0.6));
  const shake = t > tr && t < tr + 0.4 ? Math.sin((t - tr) * 70) * 14 * (1 - (t - tr) / 0.4) : 0;
  S("Fcoin", { x: lerp(40, -100, kin) + kout * 70 + shake, y: -Math.sin(kin * Math.PI) * 60 + kout * 30, o: E.o3(P(t, W("s06", "depends") - 0.1, 0.4)), s: 1 });
  $("Fcoin").style.background = t > tr ? "#7b7d78" : "#e5432a";
  const kr = P(t, tr + 0.05, 0.35);
  S("Fref", { o: E.o3(Math.min(1, kr * 2)), s: lerp(2.4, 1, E.back(kr)), r: -8 });
  vis("Frow", t, W("s06", "record") - 0.3, { dy: 60 });
};
R.G = (t) => {
  const t0 = SC[7].t0;
  vis("Ge", t, t0 + 0.3, { dy: 20 });
  reveal("G1", t, t0 + 0.45);
  vis("Gv1", t, t0 + 0.4, { dx: -60, dy: 0 });
  vis("Gv2", t, W("s07", "ships") - 0.1, { dx: 80, dy: 0 });
  const tsu = W("s07", "successor") - 0.35;
  draw("Garr", t, tsu, 0.6); $("Ghead").style.opacity = E.o3(P(t, tsu + 0.5, 0.2));
  vis("Gsl", t, tsu + 0.2, { dy: 12 }); vis("Gsb", t, tsu + 0.45, { dy: 12 });
  // regression chip flies from v1 to v2
  const tf0 = W("s07", "inherits") - 0.1, tf1 = W("s07", "test") + 0.1;
  const kf = E.io(P(t, tf0, tf1 - tf0));
  const x = lerp(190, 1170, kf), y = lerp(640, 735, kf) - Math.sin(kf * Math.PI) * 220;
  S("Gfly", { x, y, o: (t > tf0 ? 1 : 0) * (1 - E.o3(P(t, tf1, 0.3))), s: 1 + Math.sin(kf * Math.PI) * 0.25 });
  const tp = W("s07", "passes") - 0.1, tsc = W("s07", "scenarios") + 0.25;
  let n = 0;
  for (let i = 0; i < 6; i++) { const at = tp + i * ((tsc - tp) / 6); if (t >= at) n++; const k = P(t, at, 0.35); S("gt" + i, { o: E.o3(Math.min(1, k * 2)), s: lerp(1.6, 1, E.back(k)) }); }
  $("Gcnt").textContent = n + "/6";
  const tv = W("s07", "verified") - 0.05;
  swap("Gp2n", "Gp2v", t, tv); if (t < tv) { S("Gp2v", { o: 0 }); S("Gp2n", { o: 1, s: 1 }); }
  $("Gv2").style.boxShadow = `0 1px 2px rgba(17,19,18,.05),0 24px 60px -28px rgba(17,19,18,.35),0 0 0 ${6 * E.o3(P(t, tv, 0.5))}px rgba(15,107,74,.18)`;
  const tss = W("s07", "superseded") - 0.1;
  swap("Gp1b", "Gp1s", t, tss); if (t < tss) { S("Gp1s", { o: 0 }); S("Gp1b", { o: 1, s: 1 }); }
  $("Gv1").style.filter = `grayscale(${0.5 * E.o3(P(t, tss, 0.6))})`;
  vis("Gtag", t, W("s07", "never") - 0.15, { dy: 24 });
  const tsh = WE("s07", "forgotten") + 0.25;
  const ksh = E.o5(P(t, tsh, 0.8));
  S("Gshot", { x: 760, y: lerp(1100, 260, ksh), o: E.o3(P(t, tsh, 0.4)), rx: lerp(18, 4, ksh), ry: -10, s: 0.95 });
};
R.H = (t) => {
  const t0 = SC[8].t0;
  vis("He", t, t0 + 0.3, { dy: 20 });
  reveal("H1", t, t0 + 0.45);
  vis("Hrules", t, t0 + 0.5, { dx: -60, dy: 0 });
  vis("Hst", t, t0 + 0.7, { dx: 60, dy: 0 });
  vis("Hr2", t, W("s08", "new") - 0.1, { dy: 30 });
  vis("Hwait", t, W("s08", "waits") - 0.15, { dy: 20 });
  const tw = W("s08", "waits"), ta = W("s08", "activates") - 0.05;
  const kw = P(t, tw, ta - tw);
  $("Hbar").style.width = kw * 100 + "%";
  $("Hblk").textContent = "block " + fmt(1789520 + Math.floor(25 * kw));
  $("Hbar").style.background = kw >= 1 ? "#52b98a" : "#e0a243";
  swap("Hr2p", "Hr2a", t, ta); if (t < ta) { S("Hr2a", { o: 0 }); S("Hr2p", { o: 1, s: 1 }); }
  swap("Hr1a", "Hr1s", t, ta + 0.1); if (t < ta + 0.1) { S("Hr1s", { o: 0 }); S("Hr1a", { o: 1, s: 1 }); }
  const to = W("s08", "outdated") - 0.1, tg = W("s08", "tested") - 0.05;
  if (t < to) { S("Hpv", { o: 1, s: 1 }); S("Hpo", { o: 0 }); S("Hpv2", { o: 0 }); }
  else if (t < tg) { swap("Hpv", "Hpo", t, to); S("Hpv2", { o: 0 }); }
  else { S("Hpv", { o: 0 }); swap("Hpo", "Hpv2", t, tg); }
  vis("Hnote1", t, t0 + 0.9, { dy: 10, b: to, bd: 0.3 });
  vis("Hnotx", t, W("s08", "no") - 0.1, { dy: 20, b: tg, bd: 0.3 });
  vis("Hret", t, tg + 0.15, { dy: 20 });
};
R.I = (t) => {
  const t0 = SC[9].t0;
  vis("Ie", t, t0 + 0.3, { dy: 20 });
  reveal("I1", t, [W("s09", "append-only") - 0.1, W("s09", "append-only") + 0.15, W("s09", "hash-linked") - 0.05, W("s09", "hash-linked") + 0.2]);
  const ta = W("s09", "every") - 0.1, tyb = W("s09", "your") - 0.3;
  RECS.forEach((_, i) => { vis("rc" + i, t, ta + i * 0.22, { dy: 40, s0: 0.9 }); if (i) $("rl" + i).style.opacity = E.o3(P(t, ta + i * 0.22 + 0.15, 0.3)); });
  const pan = E.io(P(t, ta + 1.2, tyb - ta - 1.0));
  const PX = -(RECS.length * 360 - 1620 + 150 - 150);
  $("Itrack").style.transform = `translateX(${pan * PX}px)`;
  const tb0 = W("s09", "recomputes") - 0.1, tb1 = W("s09", "checked") + 0.1;
  const kb = E.io(P(t, tb0, tb1 - tb0));
  const bx = lerp(120, 1800, kb);
  S("Ibeam", { x: bx, o: t > tb0 && t < tb1 + 0.3 ? 1 - P(t, tb1, 0.3) : 0 });
  let nok = 0;
  RECS.forEach((_, i) => { const sx = 150 + i * 360 + pan * PX + 150; const ok = t > tb0 && bx > sx; if (ok) nok++; const el = $("rk" + i); el.style.opacity = ok ? 1 : 0; $("rc" + i).style.borderColor = ok ? "#9cc6ad" : ""; });
  vis("Iok", t, W("s09", "browser") - 0.2, { dy: 50 });
  $("Icnt").textContent = Math.min(20, Math.round(20 * kb));
  const tu = W("s09", "including") - 0.05;
  const ku = Math.exp(-Math.pow((t - tu - 0.35) * 3, 2));
  S("Ius", { s: 1 + 0.12 * ku });
  $("Ius").style.color = ku > 0.3 ? "#e5432a" : "#0f6b4a";
  const tsh = WE("s09", "us") + 0.15;
  const ksh = E.o5(P(t, tsh, 0.8));
  S("Ishot", { x: 760, y: lerp(1100, 280, ksh), o: E.o3(P(t, tsh, 0.4)), rx: lerp(18, 4, ksh), ry: -10, s: 0.95 });
};
R.J = (t) => {
  const t0 = SC[10].t0;
  vis("Je", t, t0 + 0.3, { dy: 20 });
  reveal("J1", t, t0 + 0.45);
  vis("Jcode", t, t0 + 0.5, { dx: -60, dy: 0 });
  typeSeg($("Jtxt"), JSEG, t, t0 + 0.9, 58);
  const tc = W("s10", "call") - 0.1;
  const kh = E.o5(P(t, tc, 0.5));
  S("Jhl", { o: E.o3(P(t, tc, 0.3)) * 0.95, x: 0, y: 30 + 58 + 3 * 47.25 - 3 });
  $("Jhl").style.transformOrigin = "0 50%"; $("Jhl").style.width = 976 * kh + "px";
  vis("Jscope", t, W("s10", "scope") - 0.35, { dx: 60, dy: 0 });
};
R.K = (t) => {
  const t0 = SC[11].t0;
  const kw = P(t, t0, END - t0);
  S("Kwall", { o: 0.5 * E.o3(P(t, t0, 1.6)), x: -kw * 260, y: -kw * 120, rx: 32, s: 1.0 });
  $("Kwall").style.transform += " rotateZ(-10deg)";
  const ksq = P(t, t0 + 0.2, 0.7);
  S("Kmark", { s: lerp(0.3, 1, E.back(ksq)), o: E.o3(Math.min(1, ksq * 3)) });
  draw("Kpath", t, t0 + 0.4, 0.7);
  const kb = P(t, t0 + 1.0, 0.45); $("Kblk").setAttribute("y", (7.8 - (1 - E.back(kb)) * 14).toFixed(2)); $("Kblk").style.opacity = E.o3(Math.min(1, kb * 3));
  reveal("Kword", t, W("s11", "stiles") - 0.15);
  reveal("Ktag", t, [W("s11", "realms"), W("s11", "make"), W("s11", "promises"), W("s11", "the") - 0.05].map((x) => x - 0.1));
  vis("Kurl", t, W("s11", "live") - 0.1, { dy: 30 });
  vis("Kfoot", t, W("s11", "gno") + 0.2, { dy: 16 });
};

// ---------- cues ----------
(function cues() {
  // A
  cue(0.15, "drone_in", 0.8);
  ["every", "contract", "promises"].forEach((x, i) => cue(W("s01", x) - 0.12, "tick_soft", 0.35));
  cue(W("s01", "balances") - 0.2, "whoosh_s", 0.5); cue(W("s01", "balances") - 0.05, "pop", 0.55);
  cue(W("s01", "nobody") - 0.2, "whoosh_s", 0.5); cue(W("s01", "nobody") - 0.05, "pop", 0.55);
  cue(W("s01", "but") + 0.0, "whoosh_s", 0.45); cue(W("s01", "but") + 0.12, "pop_low", 0.5);
  cue(W("s01", "checks") + 0.2, "hit_soft", 0.9); cue(W("s01", "checks") + 0.25, "scribble", 0.5);
  // transitions
  SC.slice(1).forEach((s) => { if (s.id === "L" || s.id === "K") return; cue(s.t0 - 0.12, "wipe", 0.8); });
  // B
  cue(W("s02", "report") - 0.4, "whoosh_m", 0.7); cue(W("s02", "report") - 0.05, "paper", 0.6);
  cue(W("s02", "signed") + 0.12, "stamp", 1.0);
  cue(W("s02", "left") - 0.2, "tape_slow", 0.6);
  for (let i = 0; i < 7; i++) cue(W("s02", "left") + 0.4 + i * 0.75, "tick", 0.28);
  cue(SC[2].t0 - 2.6, "riser", 0.95, { len: 2.95 });
  // Sting
  const tL = SC[2].t0;
  cue(tL + 0.3, "impact_big", 1.0); cue(tL + 0.3, "sub_drop", 1.0);
  cue(tL + 0.55, "swoosh_draw", 0.6); cue(tL + 1.3, "click_hard", 0.9); cue(tL + 1.3, "shimmer", 0.6);
  cue(tL + 2.25, "whoosh_s", 0.35); cue(tL + 3.0, "scribble", 0.45);
  // C
  ["rules", "promises", "anyone"].forEach((x) => { cue(W("s03", x) - 0.25, "whoosh_s", 0.5); cue(W("s03", x) - 0.05, "pop", 0.6); });
  cue(W("s03", "chain") - 0.2, "swoosh_draw", 0.45); cue(W("s03", "data") - 0.2, "pop_low", 0.5);
  cue(W("s03", "break") - 0.02, "click_hard", 0.8); cue(W("s03", "break") + 0.02, "ui_confirm", 0.45);
  // D
  cue(W("s04", "scenario") - 0.25, "whoosh_s", 0.5);
  { const a = W("s04", "short"); let acc = 0; DSEG.forEach(([tx]) => { for (const ch of tx) { if (ch !== " " && ch !== "\n") cue(a + acc / 26, "key", 0.22); acc++; } }); }
  cue(W("s04", "single") - 0.1, "lock_in", 0.7); cue(W("s04", "throwaway") - 0.25, "whoosh_m", 0.5);
  { const tc = W("s04", "checks") - 0.1, tp = W("s04", "production") - 0.3; for (let i = 0; i < 20; i++) cue(tc + i * ((tp - tc) / 20), "blip", 0.3, { pitch: 1 + (i % 5) * 0.06 }); }
  cue(W("s04", "production") - 0.2, "whoosh_s", 0.45); cue(W("s04", "touched") - 0.05, "ui_confirm", 0.6);
  // E (attack)
  cue(W("s05", "meet") - 0.2, "whoosh_m", 0.6); cue(W("s05", "points") + 0.1, "pop", 0.45);
  cue(W("s05", "stranger") - 0.3, "whoosh_s", 0.5);
  { const a = W("s05", "submitted") - 0.1; let acc = 0; ESEG.forEach(([tx]) => { for (const ch of tx) { if (ch !== " " && ch !== "\n") cue(a + acc / 30, "key", 0.22); acc++; } }); }
  { const st = [W("s05", "steps") - 0.2, W("s05", "steps") + 0.35]; st.forEach((s) => { for (let c = 0; c < 5; c++) cue(s + c * 0.07, "blip", 0.3, { pitch: 1 + c * 0.05 }); }); for (let c = 0; c < 3; c++) cue(W("s05", "three") - 0.05 + c * 0.18, "blip", 0.32, { pitch: 1 + c * 0.05 }); }
  cue(W("s05", "inv-4") - 0.5, "riser_short", 0.6, { len: 0.55 });
  cue(W("s05", "inv-4") + 0.05, "impact_big", 0.95); cue(W("s05", "inv-4") + 0.05, "glitch", 0.9); cue(W("s05", "inv-4") + 0.1, "alarm", 0.5);
  cue(W("s05", "broke") - 0.1, "whoosh_m", 0.5);
  cue(W("s05", "confirmed") - 0.05, "error", 0.65);
  cue(W("s05", "finding") - 0.15, "stamp", 0.9); cue(W("s05", "permanent") - 0.05, "lock_in", 0.75);
  cue(WE("s05", "permanent") + 0.1, "whoosh_m", 0.55);
  // F
  cue(W("s06", "vault") - 0.2, "whoosh_s", 0.5); cue(W("s06", "vault"), "pop_low", 0.5);
  cue(W("s06", "question") - 0.25, "whoosh_s", 0.5); cue(W("s06", "question"), "pop", 0.5);
  cue(W("s06", "no") - 0.05, "error", 0.7);
  cue(W("s06", "deposit") - 0.25, "coin", 0.6); cue(W("s06", "refused") - 0.05, "thud", 0.9); cue(W("s06", "refused"), "stamp", 0.95);
  cue(W("s06", "record") - 0.35, "whoosh_s", 0.45); cue(W("s06", "record") - 0.05, "pop_low", 0.5);
  // G
  cue(W("s07", "ships") - 0.2, "whoosh_m", 0.6); cue(W("s07", "ships"), "pop", 0.5);
  cue(W("s07", "successor") - 0.35, "swoosh_draw", 0.6);
  cue(W("s07", "inherits") - 0.1, "fly", 0.6, { len: W("s07", "test") + 0.1 - (W("s07", "inherits") - 0.1) });
  { const tp = W("s07", "passes") - 0.1, tsc = W("s07", "scenarios") + 0.25; for (let i = 0; i < 6; i++) cue(tp + i * ((tsc - tp) / 6), "chime", 0.45, { pitch: [1, 1.122, 1.26, 1.335, 1.498, 1.682][i] }); }
  cue(W("s07", "verified") - 0.05, "success", 0.85);
  cue(W("s07", "superseded") - 0.1, "pop_low", 0.55); cue(W("s07", "superseded") - 0.1, "whoosh_rev", 0.35);
  cue(WE("s07", "forgotten") + 0.2, "whoosh_m", 0.55);
  // H
  cue(W("s08", "new") - 0.2, "whoosh_s", 0.5); cue(W("s08", "new"), "pop", 0.5);
  { const tw = W("s08", "waits"), ta = W("s08", "activates") - 0.05; for (let i = 0; i < 25; i += 2) cue(tw + (i / 25) * (ta - tw), "clock", 0.35); }
  cue(W("s08", "activates") - 0.05, "click_hard", 0.75); cue(W("s08", "activates"), "ui_confirm", 0.45);
  cue(W("s08", "outdated") - 0.1, "warn", 0.75); cue(W("s08", "outdated") - 0.1, "glitch_soft", 0.45);
  cue(W("s08", "tested") - 0.05, "success", 0.8);
  // I
  RECS.forEach((_, i) => cue(W("s09", "every") - 0.1 + i * 0.22, "pop", 0.3, { pitch: 1 + (i % 4) * 0.04 }));
  cue(W("s09", "every") + 1.1, "tape_slow", 0.5);
  cue(W("s09", "recomputes") - 0.1, "scan", 0.7, { len: W("s09", "checked") + 0.2 - W("s09", "recomputes") });
  for (let i = 0; i < 6; i++) cue(W("s09", "recomputes") + 0.2 + i * 0.35, "blip", 0.22, { pitch: 1.2 + i * 0.05 });
  cue(W("s09", "browser") - 0.2, "whoosh_s", 0.45); cue(W("s09", "including") + 0.25, "hit_soft", 0.6);
  cue(WE("s09", "us") + 0.1, "whoosh_m", 0.55);
  // J
  { const a = SC[10].t0 + 0.9; let acc = 0; JSEG.forEach(([tx]) => { for (const ch of tx) { if (acc % 2 === 0 && ch !== " " && ch !== "\n") cue(a + acc / 58, "key", 0.18); acc++; } }); }
  cue(W("s10", "call") - 0.1, "swoosh_draw", 0.5); cue(W("s10", "scope") - 0.35, "whoosh_s", 0.5); cue(W("s10", "scope") - 0.15, "pop", 0.5);
  // K outro
  const tK = SC[11].t0;
  cue(tK - 1.6, "riser", 0.8, { len: 1.85 }); cue(tK + 0.25, "impact_big", 0.85); cue(tK + 0.25, "sub_drop", 0.8);
  cue(tK + 0.4, "swoosh_draw", 0.55); cue(tK + 1.05, "click_hard", 0.8); cue(tK + 1.05, "shimmer", 0.55);
  cue(W("s11", "live") - 0.1, "whoosh_s", 0.4); cue(W("s11", "live"), "ui_confirm", 0.4);
  cue(END - 2.6, "tail", 0.7);
  window.MUSIC = { sting: tL + 0.3, attack: W("s05", "inv-4") + 0.05, tension0: VO.s05 - 0.5, resolve: W("s07", "verified"), outro: tK + 0.25, end: END, voStarts: VO, voDur: PL.dur };
})();

// ---------- master seek ----------
const HUD = { tl: $("hudtl"), tr: $("hudtr"), blk: $("hudblk"), br: $("hudbr"), root: $("hud") };
const BLK = [[0, 1789480], [VO.s05, 1789502], [W("s05", "broke"), 1789505], [VO.s06, 1789506], [W("s06", "refused"), 1789507], [W("s07", "ships"), 1789510], [W("s07", "successor"), 1789513], [W("s07", "verified"), 1789516], [VO.s08, 1789520], [W("s08", "activates"), 1789545], [W("s08", "tested"), 1789637], [VO.s09, 1789640], [END, 1789700]];
function blockAt(t) { for (let i = 1; i < BLK.length; i++) if (t <= BLK[i][0]) { const [a, va] = BLK[i - 1], [b, vb] = BLK[i]; return Math.floor(lerp(va, vb, (t - a) / (b - a))); } return 1789700; }

window.seek = function (t) {
  glitchAmt = 0; $("rflash").style.opacity = 0;
  let top = 0;
  SC.forEach((s, i) => { if (t >= s.t0) top = i; });
  SC.forEach((s, i) => {
    const on = t >= s.t0 && t < s.t1 + (s.fade ? 0 : WIPE) + 0.05;
    s.el.style.visibility = on ? "visible" : "hidden";
    if (!on) return;
    s.el.style.zIndex = i + 1;
    if (i > 0) {
      if (s.fade || s.id === "L") { const k = E.io(P(t, s.t0, s.id === "L" ? 0.35 : 1.1)); s.el.style.opacity = k; s.el.style.clipPath = "none"; }
      else { const k = E.io(P(t, s.t0, WIPE)); s.el.style.clipPath = k >= 1 ? "none" : `inset(0 ${(100 - k * 100).toFixed(3)}% 0 0)`; s.el.style.opacity = 1; }
    }
    const nx = SC[i + 1]; const kc = nx && !nx.fade && nx.id !== "L" ? E.io(P(t, nx.t0, WIPE)) : 0;
    const prog = P(t, s.t0, s.t1 - s.t0);
    s.cam.style.transform = `translateX(${-kc * 160}px) scale(${1 + prog * 0.035})`;
    s.cam.style.filter = kc > 0 ? `brightness(${1 - kc * 0.35})` : "none";
    R[s.id](t);
  });
  // wipe line
  const nxt = SC.find((s) => s.id !== "L" && !s.fade && s.t0 > 0 && t >= s.t0 && t < s.t0 + WIPE);
  const wl = $("wipe");
  if (nxt) { const k = E.io(P(t, nxt.t0, WIPE)); wl.style.opacity = 1; wl.style.left = k * 1920 - 2 + "px"; } else wl.style.opacity = 0;
  // glitch
  if (glitchAmt > 0.01) { const r = rng(Math.floor(t * 30) + 99); const cam = SC[top].cam; const g = glitchAmt;
    cam.style.transform += ` translate(${(r() - 0.5) * 40 * g}px,${(r() - 0.5) * 16 * g}px)`;
    cam.style.filter = `drop-shadow(${(8 * g).toFixed(1)}px 0 0 rgba(255,40,60,.75)) drop-shadow(${(-8 * g).toFixed(1)}px 0 0 rgba(40,220,255,.6))`;
    const r2 = rng(Math.floor(t * 30) + 7); cam.style.clipPath = r2() < 0.5 ? `polygon(0 0,100% 0,100% ${30 + r2() * 20}%,${r2() * 4}% ${32 + r2() * 20}%,0 100%,100% 100%)` : "none";
  } else SC.forEach((s) => { s.cam.style.clipPath = "none"; });
  // flash for the sting and outro impacts
  const fl = [SC[2].t0 + 0.3, SC[11].t0 + 0.25].reduce((m, a) => Math.max(m, t >= a ? 0.55 * Math.exp(-(t - a) * 6) : 0), 0);
  $("flash").style.opacity = fl;
  // HUD
  const cur = SC[top]; const hudOn = cur.hud !== false && !(cur.id === "A" && t < 0.8);
  HUD.root.style.opacity = hudOn ? E.o3(P(t, cur.t0 + 0.3, 0.6)) : 0;
  HUD.root.style.color = cur.dark ? "rgba(243,241,234,.72)" : "rgba(17,19,18,.66)"; HUD.root.style.setProperty("--hbg", cur.dark ? "#0b0c0c" : "#f3f1ea");
  HUD.tr.textContent = cur.ch; HUD.blk.textContent = "onyx-1 · block " + fmt(blockAt(t)); HUD.br.textContent = "stiles-delta.vercel.app";
  // grain, fades
  $("grain").style.backgroundImage = GR[Math.floor(t * 24) % GR.length];
  $("grain").style.opacity = cur.dark ? 0.085 : 0.035; $("vig").style.opacity = cur.dark ? 1 : 0.28;
  $("fade").style.opacity = Math.max(1 - E.o3(P(t, 0.0, 0.9)), E.io(P(t, END - 1.3, 1.2)));
};
window.READY = Promise.all([document.fonts.ready, ...[...document.images].map((im) => im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))]).then(() => { window.seek(0); return true; });
