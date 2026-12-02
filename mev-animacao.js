/* Minha Estante Virtual
   Animação da ficha: a capa tocada sai da grade e voa até a ficha, que cresce a partir dela;
   ao fechar, a ficha encolhe de volta para a capa. A grade se reacomoda com cada capa deslizando
   para o lugar novo (técnica FLIP), sem redesenhar a página quadro a quadro. */
/* mola física: gera uma curva linear() a partir de rigidez e amortecimento */
const LINEAR_OK = (() => { try { return CSS.supports("animation-timing-function", "linear(0, 1)"); } catch (e) { return false; } })();
function spring(k = 210, c = 25, m = 1) {
  const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
  const T = Math.min(1.1, Math.log(600) / (z * w0)); const n = 44; const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = T * i / n; let x;
    if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); x = 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + z * w0 / wd * Math.sin(wd * t)); }
    else x = 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    pts.push(i === n ? 1 : +x.toFixed(4));
  }
  return { duration: Math.round(T * 1000), easing: LINEAR_OK ? `linear(${pts.join(",")})` : (z < .9 ? "cubic-bezier(.3,1.35,.45,1)" : "cubic-bezier(.22,1,.36,1)") };
}
const SPR = { suave: spring(190, 27), mola: spring(240, 21), balanco: spring(170, 14), rapido: spring(380, 34) };
const reduce = () => mvReduce();

/* FLIP: mede as capas visíveis, muda o layout de uma vez e anima cada capa do lugar antigo para o novo */
function visibleItems(margin = 160) {
  const out = []; const all = document.querySelectorAll("#list > li");
  for (const li of all) { const r = li.getBoundingClientRect(); if (r.bottom > -margin && r.top < innerHeight + margin && r.width) out.push([li, r]); }
  return out;
}
function flipLayout(change, anchorLi) {
  if (reduce() || cur !== "estante" && !$(".shelf-ov.on")) { change(); return; }
  const before = visibleItems(); const was = new Map(before);
  const anchor = anchorLi && anchorLi.isConnected ? anchorLi : (before.find(([, r]) => r.top >= 0) || [])[0];
  const aTop = anchor ? anchor.getBoundingClientRect().top : 0;
  const shelfOv = $(".shelf-ov.on"); const ovSp = shelfOv ? [...shelfOv.querySelectorAll(".spine")].slice(0, 900).map(sp => [sp, sp.getBoundingClientRect()]) : [];
  change();
  if (anchor) { const d = anchor.getBoundingClientRect().top - aTop; if (Math.abs(d) > 1) scrollBy(0, d); }
  const grid = S.view === "grid"; const sp = SPR.suave;
  const after = visibleItems();
  after.forEach(([li, b], i) => {
    const a = was.get(li);
    if (!a) { li.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: 80 + Math.min(i, 20) * 12, easing: "ease-out", fill: "backwards" }); return; }
    const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height;
    if (Math.abs(dx) < .5 && Math.abs(dy) < .5 && Math.abs(sx - 1) < .01) return;
    li.style.transformOrigin = "0 0";
    const k = li.animate([{ transform: grid ? `translate(${dx}px,${dy}px) scale(${sx},${sy})` : `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: sp.duration, easing: sp.easing, delay: Math.min(i, 24) * 6 });
    k.onfinish = k.oncancel = () => { li.style.transformOrigin = ""; };
  });
  for (const [s, a] of ovSp) { const b = s.getBoundingClientRect(); const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > 1) s.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: sp.duration, easing: sp.easing }); }
}

/* conteúdo da ficha em cascata */
function cascade(dir = "y", start = 60) {
  const kids = [...$("#sheet").children].filter(k => k.offsetParent !== null || k.classList.contains("flip"));
  kids.slice(0, 8).forEach((k, i) => k.animate([{ opacity: 0, transform: dir === "x" ? "translateX(22px)" : "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: start + i * 45, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }));
}

/* abrir */
function openAnim(mode) {
  const sh = $("#sheet"), wide = wideQ.matches;
  const src = S._animSrc, srcRect = S._animRect; S._animSrc = S._animRect = null;
  const li = src && src.closest("li");
  if (wide) flipLayout(() => document.body.classList.add("sheet-on"), li); else document.body.classList.add("sheet-on");
  if (sh.classList.contains("instant") || reduce()) return;
  if (mode === "capa" && src && srcRect) return cardMorph(src, srcRect, li);
  /* aberta sem capa de origem (lombada, teclado, menu): entrada curta com mola */
  sh.animate(wide ? [{ transform: "translateX(64px)", opacity: 0 }, { transform: "none", opacity: 1 }] : [{ transform: "translateY(100%)" }, { transform: "none" }], SPR.mola);
  cascade(wide ? "x" : "y", 70);
}
function cardMorph(src, from, li) {
  const sh = $("#sheet"); const tp = sh.querySelector(".tk-poster");
  const sr = sh.getBoundingClientRect(); const toRect = tp ? tp.getBoundingClientRect() : null;
  /* a ficha cresce a partir da capa */
  sh.style.transformOrigin = "0 0";
  const sp = SPR.mola;
  const a = sh.animate([{ transform: `translate(${from.left - sr.left}px,${from.top - sr.top}px) scale(${from.width / sr.width},${from.height / sr.height})`, borderRadius: "10px", opacity: .9 }, { transform: "none", borderRadius: "18px", opacity: 1 }], sp);
  a.onfinish = a.oncancel = () => { sh.style.transformOrigin = ""; };
  [...sh.children].forEach((k, i) => k.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: sp.duration + i * 40, easing: "ease-out" }));
  /* a capa voa da grade até o lugar dela na ficha */
  if (tp) {
    const to = toRect; const fly = src.cloneNode(true);
    Object.assign(fly.style, { position: "fixed", left: from.left + "px", top: from.top + "px", width: from.width + "px", height: from.height + "px", margin: 0, zIndex: 70, pointerEvents: "none", transformOrigin: "0 0", boxShadow: "0 18px 40px rgba(0,0,0,.35)" });
    document.body.append(fly); tp.style.visibility = "hidden";
    const f = fly.animate([{ transform: "none" }, { transform: `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${to.width / from.width},${to.height / from.height})` }], sp);
    const done = () => { fly.remove(); tp.style.visibility = ""; };
    f.onfinish = done; f.oncancel = done;
  }
}

/* fechar */
function closeAnim(mode) {
  const sh = $("#sheet"), wide = wideQ.matches;
  sh.classList.add("closing");
  const id = sh.querySelector(".flip")?.dataset.id;
  if (wide) flipLayout(() => document.body.classList.remove("sheet-on")); else document.body.classList.remove("sheet-on");
  const end = a => { const fin = () => { sh.classList.remove("closing"); sh.style.transformOrigin = ""; }; if (!a) return fin(); a.onfinish = fin; a.oncancel = fin; };
  if (reduce()) return end(null);
  if (mode === "capa" && id) {
    const li = document.querySelector(`#list > li[data-id="${CSS.escape(id)}"]`); const p = li && li.querySelector(".poster");
    const r = p && p.getBoundingClientRect();
    if (r && r.bottom > 0 && r.top < innerHeight) {
      const sr = sh.getBoundingClientRect(); sh.style.transformOrigin = "0 0";
      return end(sh.animate([{ transform: "none", opacity: 1, borderRadius: "18px" }, { opacity: 1, offset: .6 }, { transform: `translate(${r.left - sr.left}px,${r.top - sr.top}px) scale(${r.width / sr.width},${r.height / sr.height})`, opacity: 0, borderRadius: "10px" }], { duration: 380, easing: "cubic-bezier(.4,0,.2,1)" }));
    }
  }
  end(sh.animate(wide ? [{ transform: "none", opacity: 1 }, { transform: "translateX(64px)", opacity: 0 }] : [{ transform: sh.style.transform || "none" }, { transform: "translateY(100%)" }], { duration: 280, easing: "cubic-bezier(.4,0,1,1)" }));
}

/* assume o controle do layout quando a ficha abre ou fecha */
window.animTakeover = () => {
  const mode = "capa";
  const on = $("#sheet").classList.contains("on"), was = document.body.classList.contains("sheet-on");
  if (on !== was) (on ? openAnim : closeAnim)(mode);
  return true;
};

/* trocar de filme com a ficha aberta: o conteúdo troca com um leve deslize */
const openDetailAnim = openDetail;
openDetail = function (id) {
  const mode = "capa"; const sh = $("#sheet"); const wasOn = sh.classList.contains("on");
  if (mode !== "classico") { const src = S._vtSrc; S._vtSrc = null; S._animSrc = src || null; S._animRect = src ? src.getBoundingClientRect() : null; }
  openDetailAnim(id);
  if (mode !== "classico" && wasOn && !reduce()) { S._animSrc = S._animRect = null; [...sh.children].slice(0, 6).forEach((k, i) => k.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: i * 30, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" })); }
};

document.head.append(el("style", { text: `
.sheet{transition:none!important}
.sheet.closing{visibility:visible!important;transform:none}
@media (min-width:1100px){body.wide main,body.wide .minibar,body.wide nav.tabs ul,body.wide .shelf-ov .ov-in{transition:none!important}}
` }));

/* o filme aberto na ficha fica marcado na lista e na grade */
function markOpen() {
  const sh = $("#sheet"); const id = sh.classList.contains("on") ? sh.querySelector(".flip")?.dataset.id : null;
  document.querySelectorAll("#list > li.is-open").forEach(li => { if (li.dataset.id !== id) li.classList.remove("is-open"); });
  if (id) document.querySelector(`#list > li[data-id="${CSS.escape(id)}"]`)?.classList.add("is-open");
}
new MutationObserver(() => markOpen()).observe($("#sheet"), { attributes: true, attributeFilter: ["class"], childList: true });
const renderListMark = renderList;
renderList = function () { renderListMark(); markOpen(); };
document.head.append(el("style", { text: `
#list.grid>li.is-open .poster{outline:3px solid var(--action);outline-offset:-3px}
#list.grid>li.is-open .poster:not(.tilt)::before{content:"";position:absolute;inset:3px;border-radius:3px;box-shadow:inset 0 0 0 2px var(--bg);z-index:2;pointer-events:none}
#list.grid>li.is-open .g-t{color:var(--action)}
#list:not(.grid)>li.is-open{background:color-mix(in srgb,var(--action) 13%,transparent);box-shadow:inset 4px 0 0 var(--action);border-radius:8px}
#list:not(.grid)>li.is-open .item .t{color:var(--action)}
` }));

/* passar o mouse: indicador visível em qualquer cor de capa (clara ou escura) */
document.head.append(el("style", { text: `
@media (hover:hover) and (pointer:fine){
  #list>li:hover{content-visibility:visible}
  #list.grid>li .gcard:hover .poster{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--ink-2),0 14px 30px rgba(0,0,0,.3)}
  #list.grid>li.is-open .gcard:hover .poster{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--action),0 14px 30px rgba(0,0,0,.3)}
  .poster.tilt::before{background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.38) 0,rgba(255,255,255,.12) 18%,transparent 40%),radial-gradient(circle at var(--gx,50%) var(--gy,50%),transparent 0 30%,rgba(0,0,0,.16) 70%)}
  #list:not(.grid)>li:not(.is-open):hover{background:color-mix(in srgb,var(--ink) 6%,transparent);border-radius:8px}
}` }));
