/* Minha Estante Virtual — fluidez: lista que reaproveita itens e desliza ao filtrar, troca de abas com View Transitions e indicador de aba "líquido" */

const fxReduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 1. lista com itens reaproveitados ----------
   Antes, cada letra digitada na busca recriava 120 itens do zero e todos animavam de novo.
   Agora cada filme guarda o seu item; só o que mudou é refeito, e quem continua na tela desliza até o novo lugar. */
(() => {
  const cache = new Map();
  const sigOf = m => [S.view, S.selMode ? (S.sel.has(m.id) ? 2 : 1) : 0, S.prefs.stars ? 1 : 0, S.prefs.orig ? 1 : 0, displayTitle(m), m.title, m.titlePt, m.year, m.director, m.rating, m.watched ? 1 : 0, (m.formats || []).join(), (m.pal || []).join(), m.cover ? m.cover.length : 0,
    copiesOf(m).map(c => [c.f, c.ed, c.loan ? 1 : 0, c.status, c.swap ? 1 : 0, c.box ? 1 : 0].join(",")).join(";"), S.imgOK ? 1 : 0].join("|");
  const prev = itemsInto;
  itemsInto = function (ul, arr, onTap) {
    if (ul.id !== "list") return prev(ul, arr, onTap);
    /* posições antes da troca (só do que está visível) */
    const before = new Map();
    const vh = innerHeight; const flip = !fxReduce() && ul.children.length && arr.length <= 400;
    if (flip) for (const li of ul.children) { const r = li.getBoundingClientRect(); if (r.bottom > -40 && r.top < vh + 40) before.set(li.dataset.id, r); }
    const need = [], sigs = new Map();
    for (const m of arr) { const k = m.id + "@" + S.view, sg = sigOf(m); sigs.set(m.id, sg); const c = cache.get(k); if (!c || c.sig !== sg) need.push(m); }
    if (need.length) {
      const tmp = document.createElement("ul"); prev(tmp, need, onTap);
      [...tmp.children].forEach((li, i) => { const m = need[i]; cache.set(m.id + "@" + S.view, { sig: sigs.get(m.id), li }); li.dataset.fresh = "1"; });
    }
    ul.classList.toggle("grid", S.view === "grid");
    const nodes = arr.map(m => cache.get(m.id + "@" + S.view).li);
    /* itens reaproveitados não repetem a animação de entrada */
    nodes.forEach(li => { if (li.dataset.fresh) delete li.dataset.fresh; else li.classList.remove("anim-up"); });
    ul.replaceChildren(...nodes);
    if (!flip || !before.size) return;
    /* FLIP: quem já estava na tela vai deslizando até o lugar novo; quem chega aparece de leve */
    let n = 0;
    for (const li of nodes) {
      const r = li.getBoundingClientRect(); if (r.top > vh + 40 || r.bottom < -40) continue;
      if (++n > 40) break;
      const b = before.get(li.dataset.id);
      if (b) { const dx = b.left - r.left, dy = b.top - r.top; if (Math.abs(dx) + Math.abs(dy) > 1) li.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" }); }
      else if (!li.classList.contains("anim-up")) li.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: Math.min(n, 12) * 18, easing: "ease-out", fill: "backwards" });
    }
  };
  /* trocar preferências que mudam o texto dos itens limpa o cache */
  const sp = savePrefs; savePrefs = function () { cache.clear(); return sp.apply(this, arguments); };
})();

/* ---------- 2. troca de abas com View Transitions + 3. indicador que escorre entre as abas ---------- */
(() => {
  const ul = document.querySelector("nav.tabs ul"); if (!ul) return;
  const ind = el("span", { class: "tab-ind", "aria-hidden": "true" }); ul.append(ind);
  let last = null;
  const place = animate => {
    const a = ul.querySelector('a[aria-current="page"]'); if (!a) return;
    const ur = ul.getBoundingClientRect(), r = a.getBoundingClientRect();
    const w = Math.min(64, r.width * .5), x = r.left - ur.left + (r.width - w) / 2;
    const to = { x, w };
    ind.style.top = (r.top - ur.top) + "px"; ind.style.width = w + "px"; ind.style.transform = `translateX(${x}px)`;
    if (animate && last && last.x !== x && !fxReduce()) {
      /* estica até cobrir as duas abas e depois encolhe no destino */
      const L = Math.min(last.x, x), R = Math.max(last.x + last.w, x + w);
      ind.animate([
        { width: last.w + "px", transform: `translateX(${last.x}px)` },
        { width: (R - L) + "px", transform: `translateX(${L}px)`, offset: .45 },
        { width: w + "px", transform: `translateX(${x}px)` }], { duration: 460, easing: "cubic-bezier(.3,.7,.2,1)" });
    }
    last = to;
  };
  new MutationObserver(() => place(true)).observe(ul, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
  addEventListener("resize", () => place(false));
  try { new ResizeObserver(() => place(false)).observe(ul); } catch (e) {}
  document.fonts?.ready.then(() => place(false));
  requestAnimationFrame(() => place(false));
})();

document.head.append(el("style", { text: `
nav.tabs ul{position:relative}
nav.tabs a::after{display:none}
.tab-ind{position:absolute;left:0;top:0;height:3px;border-radius:0 0 3px 3px;background:var(--action);pointer-events:none;will-change:transform,width}
nav.tabs{view-transition-name:tabs}
::view-transition-group(tabs){animation:none}
::view-transition-old(tabs){display:none}
::view-transition-new(tabs){animation:none}
::view-transition-old(root){animation:vtOutF .3s cubic-bezier(.4,0,.2,1) both}
::view-transition-new(root){animation:vtInF .44s cubic-bezier(.22,1,.36,1) both}
html[data-vtdir=b]::view-transition-old(root){animation-name:vtOutB}
html[data-vtdir=b]::view-transition-new(root){animation-name:vtInB}
@keyframes vtOutF{to{opacity:0;transform:translateX(-8%) scale(.985)}}
@keyframes vtInF{from{opacity:0;transform:translateX(14%)}}
@keyframes vtOutB{to{opacity:0;transform:translateX(8%) scale(.985)}}
@keyframes vtInB{from{opacity:0;transform:translateX(-14%)}}
@media (prefers-reduced-motion:reduce){::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}
` }));
