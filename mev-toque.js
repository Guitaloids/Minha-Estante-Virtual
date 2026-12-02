/* Minha Estante Virtual — toque e acabamento:
   1. ficha que acompanha o dedo   2. cor da capa na ficha   3. resposta física ao tocar e marcar
   4. profundidade na grade ao rolar   5. esqueleto enquanto identifica   6. brilho holográfico em edições especiais
   7. números que rolam como contador */

const tqReduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SPRING = "linear(0, .009, .035 2.1%, .141, .281 6.7%, .723 12.9%, .938 16.7%, 1.017, 1.077 22.4%, 1.121, 1.149 28.1%, 1.159, 1.163 32.6%, 1.152, 1.134 38.3%, 1.073 46.9%, 1.034 53.4%, 1.003 62.1%, .991 69.4%, .989 77.6%, .999 100%)";
const SPRING_SOFT = "linear(0, .025, .1 3.6%, .395 9.5%, .698 15.5%, .841 19.6%, .946 24%, 1.012 28.9%, 1.044 33.8%, 1.052 38.6%, 1.043 45.4%, 1.012 59.5%, .999 76.1%, 1)";

/* ========== 1. arrastar a ficha para baixo para fechar ========== */
(() => {
  const sh = $("#sheet"), scrim = $("#scrim"); if (!sh) return;
  let st = null;
  const skip = t => t.closest("input, textarea, select, [role=slider], .rate, .nota, .stars, .lj-fmt, .chips");
  sh.addEventListener("touchstart", e => {
    if (wideQ.matches || e.touches.length !== 1 || !sh.classList.contains("on") || skip(e.target)) { st = null; return; }
    st = { y: e.touches[0].clientY, x: e.touches[0].clientX, dy: 0, on: false, top: sh.scrollTop <= 0, hist: [] };
  }, { passive: true });
  sh.addEventListener("touchmove", e => {
    if (!st) return;
    const t = e.touches[0], dy = t.clientY - st.y, dx = t.clientX - st.x;
    if (!st.on) {
      if (!st.top || sh.scrollTop > 0) { st = null; return; }
      if (dy > 8 && dy > Math.abs(dx) * 1.3) { st.on = true; st.y = t.clientY; sh.classList.add("dragging"); }
      else if (Math.abs(dx) > 10 || dy < -6) { st = null; return; }
      else return;
    }
    e.preventDefault();
    const d = Math.max(0, t.clientY - st.y); st.dy = d;
    st.hist.push([performance.now(), d]); if (st.hist.length > 6) st.hist.shift();
    sh.style.transform = `translateY(${d}px)`;
    scrim.style.opacity = String(Math.max(0, 1 - d / (sh.offsetHeight * .9)));
  }, { passive: false });
  const end = () => {
    if (!st || !st.on) { st = null; return; }
    const { dy, hist } = st; st = null; sh.classList.remove("dragging");
    const a = hist[0], b = hist[hist.length - 1]; const v = a && b && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
    if (dy > sh.offsetHeight * .28 || (v > .55 && dy > 40)) {
      S._dragY = dy; S._dragV = v; scrim.style.opacity = ""; closeSheet(); return;
    }
    const an = sh.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 520, easing: SPRING_SOFT });
    sh.style.transform = ""; scrim.style.transition = "opacity .3s ease"; scrim.style.opacity = "";
    an.onfinish = () => { scrim.style.transition = ""; };
  };
  sh.addEventListener("touchend", end); sh.addEventListener("touchcancel", end);
  /* quem fecha arrastando termina o movimento de onde o dedo soltou, na mesma velocidade */
  const closeAnim0 = closeAnim;
  closeAnim = function (mode) {
    if (S._dragY == null) return closeAnim0(mode);
    const dy = S._dragY, v = S._dragV || 0; S._dragY = S._dragV = null;
    sh.classList.add("closing"); document.body.classList.remove("sheet-on");
    const left = sh.offsetHeight - dy; const dur = Math.max(140, Math.min(320, v > .2 ? left / v : 300));
    const an = sh.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(100%)" }], { duration: dur, easing: "cubic-bezier(.2,.6,.35,1)" });
    const fin = () => sh.classList.remove("closing"); an.onfinish = fin; an.oncancel = fin;
  };
})();

/* ========== 2. a ficha ganha a cor da capa ========== */
const tintCache = new Map();
function tintFromImage(src) {
  return new Promise(res => {
    const img = new Image(); img.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = c.height = 24; const x = c.getContext("2d"); x.drawImage(img, 0, 0, 24, 24);
        const d = x.getImageData(0, 0, 24, 24).data; let best = null, bs = -1; const buckets = new Map();
        for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) + "," + (d[i + 1] >> 5) + "," + (d[i + 2] >> 5); const b = buckets.get(k) || [0, 0, 0, 0]; b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++; buckets.set(k, b); }
        for (const b of buckets.values()) { const r = b[0] / b[3], g = b[1] / b[3], bl = b[2] / b[3]; const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl); const sat = mx ? (mx - mn) / mx : 0; const lum = (mx + mn) / 510; const score = b[3] * (0.3 + sat) * (lum > .12 && lum < .9 ? 1 : .15); if (score > bs) { bs = score; best = [r, g, bl]; } }
        res(best ? `rgb(${best.map(Math.round).join(",")})` : null);
      } catch (e) { res(null); }
    }; img.onerror = () => res(null); img.src = src;
  });
}
async function tintOf(m) {
  const key = m.id + "|" + (m.cover ? m.cover.length : 0) + "|" + (m.pal || []).join();
  if (tintCache.has(key)) return tintCache.get(key);
  let t = null;
  if (m.cover) t = await tintFromImage(m.cover);
  if (!t && Array.isArray(m.pal) && m.pal[0]) t = m.pal[0];
  tintCache.set(key, t); return t;
}
(() => {
  try { CSS.registerProperty({ name: "--tint", syntax: "<color>", inherits: true, initialValue: "transparent" }); } catch (e) {}
  const sh = $("#sheet"); let lastId = null;
  new MutationObserver(async () => {
    const id = sh.classList.contains("on") ? sh.querySelector(".flip")?.dataset.id : null;
    if (!id || id === lastId) return; lastId = id;
    const m = S.movies.get(id); if (!m) return;
    const t = await tintOf(m); if (lastId !== id) return;
    sh.style.setProperty("--tint", t || "transparent"); sh.classList.toggle("tinted", !!t);
  }).observe(sh, { childList: true, attributes: true, attributeFilter: ["class"] });
  new MutationObserver(() => { if (!sh.classList.contains("on")) lastId = null; }).observe(sh, { attributes: true, attributeFilter: ["class"] });
})();

/* ========== 3. resposta física: marcar assistido ========== */
/* o olho de um item recriado depois de marcar faz um "pulo" com anel */
(() => {
  const tw = toggleWatched;
  toggleWatched = async function (id) {
    const r = await tw.apply(this, arguments);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const b = document.querySelector(`#list > li[data-id="${CSS.escape(id)}"] .eye`); if (!b || tqReduce()) return;
      b.classList.remove("burst"); void b.offsetWidth; b.classList.add("burst"); setTimeout(() => b.classList.remove("burst"), 700);
    }));
    navigator.vibrate && navigator.vibrate(S.movies.get(id)?.watched ? [8, 40, 12] : 6);
    return r;
  };
})();

/* ========== 5. esqueleto enquanto identifica ========== */
(() => {
  const busy = $("#add-busy"); if (!busy) return;
  const sk = el("div", { class: "skel", "aria-hidden": "true" }, el("div", { class: "sk-p" }), el("div", { class: "sk-lines" }, el("i", { style: "width:70%" }), el("i", { style: "width:40%" }), el("i", { style: "width:85%" }), el("i", { style: "width:55%" })));
  busy.querySelector(".progress")?.after(sk);
})();
function skeleton(n = 1) { return el("div", { class: "skel-wrap", "aria-hidden": "true" }, Array.from({ length: n }, () => el("div", { class: "card skel" }, el("div", { class: "sk-p" }), el("div", { class: "sk-lines" }, el("i", { style: "width:60%" }), el("i", { style: "width:35%" }), el("i", { style: "width:80%" }))))); }
/* modo loja: troca o "Lendo a caixa…" pelo esqueleto */
new MutationObserver(ms => {
  for (const m of ms) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.classList?.contains("lj-busy") && !n.querySelector(".skel")) n.after(skeleton(1));
    /* resultados chegam campo a campo */
    const cards = n.matches?.(".lj-card, .verdict") ? [n] : [];
    cards.forEach(c => { if (tqReduce()) return; [...c.children].forEach((k, i) => k.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 80 + i * 70, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" })); });
  }
}).observe(document.body, { childList: true, subtree: true });

/* ========== 6. brilho holográfico em steelbooks e edições especiais ========== */
const isHolo = m => copiesOf(m).some(c => isSteel(c) || c.f === "Steelbook" || isSpecial(c) || c.box);
(() => {
  const sh = $("#sheet");
  let tiltOK = false;
  const setHolo = (x, y) => document.querySelectorAll(".holo").forEach(h => { h.style.setProperty("--hx", x.toFixed(1) + "%"); h.style.setProperty("--hy", y.toFixed(1) + "%"); });
  new MutationObserver(() => {
    const id = sh.querySelector(".flip")?.dataset.id; const m = id && S.movies.get(id); if (!m || !isHolo(m)) return;
    sh.querySelectorAll(".tk-poster").forEach(p => { if (!p.querySelector(".holo")) p.append(el("span", { class: "holo", "aria-hidden": "true" })); });
  }).observe(sh, { childList: true, subtree: true });
  /* mouse no computador, inclinação no celular (Android libera direto) e, sem isso, a rolagem da ficha */
  sh.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const r = sh.getBoundingClientRect(); setHolo((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100); });
  sh.addEventListener("scroll", () => { if (!tiltOK) setHolo(50 + Math.sin(sh.scrollTop / 90) * 40, 30 + sh.scrollTop / 8 % 60); }, { passive: true });
  addEventListener("deviceorientation", e => { if (e.gamma == null || !sh.classList.contains("on")) return; tiltOK = true; setHolo(50 + Math.max(-45, Math.min(45, e.gamma)) * 1.1, 50 + Math.max(-45, Math.min(45, (e.beta || 45) - 45)) * 1.1); });
  /* grade: steelbooks ganham o brilho que corre conforme a rolagem */
  const it = itemsInto;
  itemsInto = function (ul, arr, onTap) {
    it.apply(this, arguments);
    if (ul.id !== "list" || S.view !== "grid") return;
    arr.forEach(m => { if (!isHolo(m)) return; const p = ul.querySelector(`li[data-id="${CSS.escape(m.id)}"] .poster`); if (p && !p.querySelector(".holo")) p.append(el("span", { class: "holo g", "aria-hidden": "true" })); });
  };
})();

/* ========== 7. números que rolam como contador ========== */
countUp = function (root) {
  if (tqReduce()) return;
  root.querySelectorAll(".kpi .num").forEach((n, idx) => {
    const txt = n.textContent; if (!/\d/.test(txt) || n.dataset.od === txt) return;
    n.dataset.od = txt; n.setAttribute("aria-label", txt);
    const chars = [...txt]; let col = 0; const digits = chars.filter(c => /\d/.test(c)).length;
    const parts = chars.map(c => {
      if (!/\d/.test(c)) return el("span", { class: "od-s", "aria-hidden": "true", text: c });
      const d = +c, k = col++;
      const strip = el("span", { class: "od-strip" }, ...Array.from({ length: 20 }, (_, i) => el("span", { text: String(i % 10) })));
      const wrap = el("span", { class: "od-c", "aria-hidden": "true" }, strip);
      const target = 10 + d;
      requestAnimationFrame(() => requestAnimationFrame(() => strip.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${target}em)` }], { duration: 900 + (digits - k) * 120, delay: idx * 70, easing: "cubic-bezier(.15,.9,.25,1.04)", fill: "both" })));
      return wrap;
    });
    n.replaceChildren(...parts);
  });
};
(() => { const r = renderStats; renderStats = function () { r.apply(this, arguments); $("#stats")?.querySelectorAll(".kpi .num").forEach(n => delete n.dataset.od); }; })();

/* ========== estilos ========== */
document.head.append(el("style", { text: `
/* 1 */
.sheet{overscroll-behavior:contain}
.sheet.dragging{user-select:none;-webkit-user-select:none}
/* 2 */
.sheet::after{content:"";position:absolute;left:0;right:0;top:0;height:min(460px,70%);background:linear-gradient(180deg,color-mix(in srgb,var(--tint) 42%,transparent) 0,color-mix(in srgb,var(--tint) 16%,transparent) 55%,transparent);opacity:0;transition:opacity .6s ease,--tint .7s ease;pointer-events:none;z-index:-1;border-radius:inherit}
.sheet.tinted::after{opacity:1}
html[data-theme=dark] .sheet::after{background:linear-gradient(180deg,color-mix(in srgb,var(--tint) 30%,transparent) 0,color-mix(in srgb,var(--tint) 10%,transparent) 55%,transparent)}
@media (min-width:1100px){.sheet::after{height:420px}}
/* 3: toque com mola */
.gcard .poster{transition:transform .6s ${SPRING},box-shadow .3s ease}
.gcard:active .poster{transform:scale(.94);transition:transform .09s ease-out}
#list .item{transition:transform .55s ${SPRING},background-color .25s ease}
#list .item:active{transform:scale(.982);transition:transform .08s ease-out}
.btn,.chip,.segb{transition:transform .5s ${SPRING},background-color .2s ease,color .2s ease,box-shadow .2s ease}
.btn:active:not(:disabled),.chip:active,.segb:active{transform:scale(.94);transition:transform .07s ease-out}
.eye{position:relative}
.eye.burst svg{animation:eyePop .55s ${SPRING} both}
.eye.burst::after{content:"";position:absolute;inset:2px;border-radius:50%;border:2px solid var(--ok);animation:eyeRing .55s ease-out both;pointer-events:none}
@keyframes eyePop{0%{transform:scale(.5)}100%{transform:none}}
@keyframes eyeRing{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.9);opacity:0}}
.tk-stamp.in::before{content:"";position:absolute;inset:-10px -14px;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--ok) 45%,transparent),transparent);animation:ink .7s cubic-bezier(.2,.8,.3,1) both;z-index:-1}
@keyframes ink{0%{transform:scale(.2);opacity:1}100%{transform:scale(2.4);opacity:0}}
/* 4: profundidade na grade */
@supports (animation-timeline: view()){
  @media (prefers-reduced-motion:no-preference){
    #list.grid>li .gcard{animation:gDepth linear both;animation-timeline:view();animation-range:entry 0% entry 70%}
    @keyframes gDepth{from{transform:scale(.9) translateY(14px);opacity:.35}to{transform:none;opacity:1}}
    .holo.g{animation:holoScroll linear both;animation-timeline:view()}
    @keyframes holoScroll{from{background-position:0% 0%}to{background-position:100% 100%}}
  }
}
/* 5: esqueleto */
.skel{display:flex;gap:.8rem;align-items:flex-start;margin:.8rem 0}
.skel-wrap .skel{margin:0}
.sk-p{width:64px;aspect-ratio:2/3;border-radius:6px;flex:none}
.sk-lines{flex:1;display:flex;flex-direction:column;gap:.55rem;padding-top:.3rem}
.sk-lines i{display:block;height:.8rem;border-radius:6px}
.sk-p,.sk-lines i{background:linear-gradient(90deg,color-mix(in srgb,var(--ink) 8%,transparent) 0 40%,color-mix(in srgb,var(--ink) 16%,transparent) 50%,color-mix(in srgb,var(--ink) 8%,transparent) 60%);background-size:300% 100%;animation:shimmer 1.3s ease-in-out infinite}
@keyframes shimmer{from{background-position:100% 0}to{background-position:0 0}}
.lj-busy+.skel-wrap{margin-top:-.2rem}
/* 6: holográfico */
.holo{position:absolute;inset:0;z-index:3;pointer-events:none;border-radius:inherit;mix-blend-mode:color-dodge;opacity:.55;--hx:30%;--hy:20%;
  background:linear-gradient(115deg,transparent 18%,rgba(255,80,190,.55) 32%,rgba(255,230,90,.5) 42%,rgba(90,255,200,.5) 52%,rgba(90,160,255,.55) 62%,transparent 78%),repeating-linear-gradient(55deg,rgba(255,255,255,.08) 0 2px,transparent 2px 5px);
  background-size:260% 260%,100% 100%;background-position:var(--hx) var(--hy),0 0;transition:background-position .25s ease-out}
.holo.g{opacity:.35}
.tk-poster .holo{animation:holoIdle 6s ease-in-out infinite alternate}
@keyframes holoIdle{from{filter:hue-rotate(0deg)}to{filter:hue-rotate(60deg)}}
/* 7: contador */
.od-c{display:inline-block;height:1em;overflow:hidden;vertical-align:top;line-height:1}
.od-strip{display:flex;flex-direction:column}
.od-strip span{display:block;height:1em;line-height:1;font-variant-numeric:tabular-nums}
.kpi .num{font-variant-numeric:tabular-nums;white-space:nowrap}
@media (prefers-reduced-motion:reduce){.skel *,.holo{animation:none!important}}
` }));

/* ========== Números enxuto: os gráficos principais na frente, o resto em "Ver mais números" ========== */
(() => {
  const MAIN = [/^Crescimento da coleção$/, /^Por formato$/, /^Linha do tempo/, /^Quanto você investiu/, /^Notas$/, /^Gêneros$/, /^Diretores$/, /^Sessões nos últimos/];
  const KEY = "mev.moreStats";
  const r = renderStats;
  renderStats = function () {
    r.apply(this, arguments);
    const box = $("#stats"); if (!box || !S.movies.size) return;
    /* indicadores zerados de recursos que a pessoa ainda não usa não ocupam espaço */
    box.querySelectorAll(".kpi").forEach(k => { if (k.querySelector(".num")?.textContent.trim() === "0" && /investido|emprestado|pré-venda/i.test(k.querySelector(".l")?.textContent || "")) k.remove(); });
    const cards = [...box.querySelectorAll(":scope > .card")];
    const title = c => (c.querySelector("h3, h2")?.textContent || "").trim();
    const main = [], rest = [];
    for (const c of cards) (MAIN.some(rx => rx.test(title(c))) ? main : rest).push(c);
    main.sort((a, b) => MAIN.findIndex(rx => rx.test(title(a))) - MAIN.findIndex(rx => rx.test(title(b))));
    const anchor = box.querySelector(":scope > p") || box.querySelector(":scope > .kpis");
    let at = anchor; for (const c of main) { at ? at.after(c) : box.append(c); at = c; }
    /* formato e linha do tempo empilhados ao lado do gráfico de crescimento */
    const fm = main.find(c => /^Por formato$/.test(title(c))), tl = main.find(c => /^Linha do tempo/.test(title(c)));
    if (fm && tl) { const col = el("div", { class: "st-col" }); fm.before(col); col.append(fm, tl); }
    if (!rest.length) return;
    let open = false; try { open = localStorage.getItem(KEY) === "1"; } catch (e) {}
    const grid = el("div", { class: "more-grid" }, rest);
    const det = el("details", { class: "more-stats", open }, el("summary", {}, el("span", { text: "Ver mais números" }), el("small", { text: rest.map(title).filter(Boolean).slice(0, 4).join(", ") + (rest.length > 4 ? ` e mais ${rest.length - 4}` : "") })), grid);
    det.addEventListener("toggle", () => {
      try { localStorage.setItem(KEY, det.open ? "1" : "0"); } catch (e) {}
      if (det.open && !tqReduce()) [...grid.children].forEach((c, i) => { c.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: Math.min(i, 10) * 40, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }); c.querySelectorAll(".bar i").forEach((b, j) => b.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 700, delay: Math.min(i, 10) * 40 + Math.min(j, 8) * 50 + 120, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" })); });
    });
    box.append(det);
  };
  document.head.append(el("style", { text: `
.more-stats{grid-column:1/-1;margin-top:.4rem}
.more-stats>summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:.15rem;padding:.9rem 1rem;border:1px dashed var(--line);border-radius:14px;text-align:center;transition:background-color .2s ease}
.more-stats>summary::-webkit-details-marker{display:none}
.more-stats>summary span{font-weight:700;color:var(--action)}
.more-stats>summary span::after{content:"\\00a0▾";display:inline-block;transition:transform .3s ease}
.more-stats[open]>summary span::after{transform:rotate(180deg)}
.more-stats>summary small{color:var(--ink-2);font-size:.82rem}
.more-stats>summary:hover{background:color-mix(in srgb,var(--ink) 4%,transparent)}
.more-stats[open]>summary{margin-bottom:1rem}
.more-grid>.card{margin-bottom:1rem}
.st-col{display:flex;flex-direction:column;gap:1rem;min-width:0}.st-col>.card{margin:0!important}
@media (max-width:1099px){.st-col{margin-bottom:1rem}}
@media (min-width:1100px){.more-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));grid-auto-flow:row dense;gap:1rem;align-items:start}.more-grid>.card{margin:0}.more-grid>.card.wide2{grid-column:span 2}}
` }));
})();
