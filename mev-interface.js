/* Minha Estante Virtual
   Interface e animações: ficha que vira caixa, gestos e ações rápidas, estante mais real,
   números visuais (calendário de sessões e crescimento) e layout de computador com atalhos. */

const openSmallSheet0 = openSmallSheet;
openSmallSheet = function (title, ...content) { return openSmallSheet0(title, ...content.filter(x => x != null && x !== false)); };
const wideQ = matchMedia("(min-width: 1100px)");
const finePtr = matchMedia("(pointer: fine)");
const hap = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const FMT_VAR = { "VHS": "var(--vhs)", "DVD": "var(--dvd)", "Blu-ray": "var(--bd)", "4K UHD": "var(--uhd-gold)" };

/* ================= 0. lista longa sem travar ================= */
(() => {
  const more = $("#more"); if (!more || !("IntersectionObserver" in window)) return;
  more.textContent = "Carregando mais…";
  new IntersectionObserver(en => { if (en[0].isIntersecting && !more.classList.contains("hidden")) { S.shown += 150; renderList(); } }, { rootMargin: "600px" }).observe(more);
})();
const itemsInto0 = itemsInto;
itemsInto = function (ul, arr, onTap) { itemsInto0(ul, arr, onTap); [...ul.children].forEach((li, k) => { if (arr[k]) li.dataset.id = arr[k].id; }); };

/* ================= A. ficha que vira caixa ================= */
const EAN_L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const EAN_P = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
const EAN_R = EAN_L.map(c => [...c].map(b => b === "1" ? "0" : "1").join(""));
const EAN_G = EAN_R.map(c => [...c].reverse().join(""));
function barcodeSVG(code) {
  let d = String(code || "").replace(/\D/g, ""); if (d.length === 12) d = "0" + d;
  const svg = (inner, w) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", `0 0 ${w} 60`); s.setAttribute("class", "bc"); s.setAttribute("role", "img"); s.setAttribute("aria-label", `Código de barras ${code}`); s.innerHTML = inner; return s; };
  if (d.length !== 13) return el("div", { class: "bc-txt", text: code });
  const p = EAN_P[+d[0]]; let bits = "101";
  for (let i = 1; i <= 6; i++) bits += (p[i - 1] === "L" ? EAN_L : EAN_G)[+d[i]];
  bits += "01010"; for (let i = 7; i <= 12; i++) bits += EAN_R[+d[i]]; bits += "101";
  const guard = i => i < 3 || (i >= 45 && i < 50) || i >= 92;
  let r = `<rect width="${bits.length + 18}" height="60" fill="#fff"/>`;
  for (let i = 0; i < bits.length; i++) if (bits[i] === "1") r += `<rect x="${i + 9}" y="4" width="1" height="${guard(i) ? 50 : 44}" fill="#111"/>`;
  const t = (x, s) => `<text x="${x}" y="58" font-size="8" font-family="monospace" text-anchor="middle" fill="#111">${s}</text>`;
  r += t(4, d[0]) + t(9 + 24, d.slice(1, 7)) + t(9 + 70, d.slice(7));
  return svg(r, bits.length + 18);
}
function ticketBack(m) {
  const cps = copiesOf(m); const withCode = cps.find(c => c.ean);
  const photos = el("div", { class: "bk-ph" });
  (async () => { for (const c of cps) for (const [slot, lab] of SLOTS) { const src = await IDB.get("photos", photoKey(m.id, c.id, slot)); if (src) photos.append(el("figure", {}, el("img", { src, alt: `${lab} da cópia em ${c.f}` }), el("figcaption", { text: `${c.f} · ${lab}` }))); } if (!photos.childNodes.length) photos.append(el("p", { class: "small muted", text: "Sem fotos da caixa. Adicione frente, verso e lombada em cada cópia." })); })();
  return el("div", { class: "ticket tk-back " + fcls(topFmt(m)) },
    el("div", { class: "tk-band" }, el("span", { text: "Verso da caixa" }), el("span", { text: cps.length === 1 ? "1 cópia" : `${cps.length} cópias` })),
    el("div", { class: "bk-body" },
      withCode ? el("div", { class: "bk-bc" }, barcodeSVG(withCode.ean)) : el("p", { class: "small muted", text: "Nenhuma cópia com código de barras anotado." }),
      el("ul", { class: "bk-list" }, cps.map(c => el("li", {},
        el("span", { class: "badge " + fcls(c.f), text: c.f === "4K UHD" ? "4K" : c.f }),
        el("div", {}, el("b", { text: [c.seasons, c.ed || "Edição padrão"].filter(Boolean).join(" · ") }),
          el("small", { text: [c.dist, c.reg ? "região " + c.reg : null, c.cond, langLabel(c.leg, c.dub)].filter(Boolean).join(" · ") || "Sem detalhes" }),
          c.loc ? el("small", { text: "Onde está: " + c.loc }) : null,
          c.loan ? el("small", { class: "flag", text: `Com ${c.loan.to}${c.loan.since ? ` desde ${fmtDate(c.loan.since)}` : ""}` }) : null,
          c.status === "pre" ? el("small", { class: "wish-tag", text: "Pré-venda, ainda não chegou" }) : null,
          c.price != null ? el("small", { text: `${money(c.price)}${c.store ? " · " + c.store : ""}${c.buy ? " · " + fmtDate(c.buy) : ""}` }) : null)))),
      photos),
    el("div", { class: "tk-stub" }, el("span", { text: "Toque para virar" }), el("span", { text: m.cid ? "ficha da base" : "" })));
}
function buildFlip(m) {
  const front = ticketView(m);
  const inner = el("div", { class: "flip-in" }, front, ticketBack(m));
  const fl = el("div", { class: "flip", "data-id": m.id }, inner);
  fl.addEventListener("click", e => { if (e.target.closest("button, a, input, select")) return; flipTicket(fl); });
  return fl;
}
function flipTicket(fl) {
  fl = fl || $("#sheet .flip"); if (!fl) return;
  const on = fl.classList.toggle("on"); hap(8);
  fl.querySelector(".flip-in").setAttribute("aria-label", on ? "Verso do ingresso" : "Frente do ingresso");
  const fb = $("#sheet .btn-flip"); if (fb) fb.textContent = on ? "Ver a frente" : "Ver o verso";
}
function mountFlip(id) {
  const sh = $("#sheet"); const m = S.movies.get(id); if (!m) return;
  const tk = sh.querySelector(":scope > .ticket"); if (!tk) return;
  tk.replaceWith(buildFlip(m));
  sh.querySelector(".tk-actions")?.prepend(el("button", { class: "btn ghost small btn-flip", text: "Ver o verso", onclick: () => flipTicket() }));
}
refreshTicket = function (id) {
  const sh = $("#sheet"); const m = S.movies.get(id); if (!m || !sh.classList.contains("on")) return;
  const fl = sh.querySelector(".flip");
  if (!fl) { const old = sh.querySelector(".ticket"); if (old) old.replaceWith(ticketView(m)); return; }
  const was = fl.classList.contains("on"); const n = buildFlip(m); if (was) n.classList.add("on"); fl.replaceWith(n);
};
/* capa da lista vira a capa da ficha */
document.addEventListener("click", e => { const it = e.target.closest("#list .item, #list .gcard"); S._vtSrc = it && !S.selMode ? it.querySelector(".poster") : null; }, true);
const openDetail1 = openDetail;
openDetail = function (id) {
  const src = S._vtSrc; S._vtSrc = null; const sh = $("#sheet");
  const go = () => { openDetail1(id); mountFlip(id); preBanner(id); };
  if (!src || !document.startViewTransition || mvReduce() || !src.isConnected) { go(); return; }
  src.style.viewTransitionName = "mev-cover"; sh.classList.add("instant");
  let vt; try {
    vt = document.startViewTransition(() => { src.style.viewTransitionName = ""; go(); const tp = sh.querySelector(".flip .tk-poster"); if (tp) tp.style.viewTransitionName = "mev-cover"; });
  } catch (e) { src.style.viewTransitionName = ""; sh.classList.remove("instant"); go(); return; }
  vt.finished.finally(() => { sh.classList.remove("instant"); const tp = sh.querySelector(".tk-poster"); if (tp) tp.style.viewTransitionName = ""; });
};
/* capa inclina com o dedo ou o mouse */
document.addEventListener("pointermove", e => {
  if (mvReduce()) return;
  const p = e.target.closest("#sheet .flip:not(.on) .tk-poster" + (finePtr.matches ? ", #list.grid .gcard .poster" : ""));
  if (S._tilt && S._tilt !== p) { S._tilt.style.transform = ""; S._tilt.classList.remove("tilt"); S._tilt = null; }
  if (!p) return;
  const r = p.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
  p.classList.add("tilt"); p.style.transform = `perspective(600px) rotateY(${x * 16}deg) rotateX(${-y * 14}deg) scale(1.04)`; p.style.setProperty("--gx", `${(x + .5) * 100}%`); p.style.setProperty("--gy", `${(y + .5) * 100}%`); S._tilt = p;
}, { passive: true });
document.addEventListener("pointerleave", () => { if (S._tilt) { S._tilt.style.transform = ""; S._tilt = null; } });

/* ================= C (parte). pré-venda que chegou: abrir a caixa ================= */
function preBanner(id) {
  const m = S.movies.get(id); const sh = $("#sheet"); if (!m) return;
  const pre = copiesOf(m).filter(c => c.status === "pre"); if (!pre.length) return;
  const acts = sh.querySelector(".tk-actions"); if (!acts) return;
  acts.before(el("div", { class: "card pre-card" }, el("div", {}, el("b", { text: "Pré-venda" }), el("p", { class: "small", style: "margin:.2rem 0 0", text: pre.map(c => `${c.f}${c.ed ? " " + c.ed : ""}${c.store ? ", " + c.store : ""}`).join("; ") + ". Ainda não chegou." })),
    el("button", { class: "btn small", text: "Chegou!", onclick: () => arrive(id, pre[0].id) })));
}
async function arrive(id, cpId) {
  const m = S.movies.get(id); if (!m) return; const c = copiesOf(m).find(x => x.id === cpId); if (!c) return;
  closeSheet(); await unboxAnim(m, c);
  await put(withCopies(S.movies.get(id), copiesOf(S.movies.get(id)).map(x => x.id === cpId ? { ...x, status: null, buy: x.buy || hojeISO() } : x)));
  if (location.hash !== "#estante" && location.hash !== "") location.hash = "#estante";
  render(); toast(`${displayTitle(m)} chegou e foi para a estante`, { label: "Anotar local", fn: () => openDetail(id) });
}
function unboxAnim(m, c) {
  if (mvReduce()) return Promise.resolve();
  return new Promise(res => {
    const ov = el("div", { class: "unbox", "aria-hidden": "true" },
      el("div", { class: "ub-stage" },
        el("div", { class: "ub-disc", style: `--dc:${FMT_VAR[c.f] || "var(--ink-2)"}` }),
        el("div", { class: "ub-box" }, el("i", { class: "ub-lid l" }), el("i", { class: "ub-lid r" })),
        el("div", { class: "ub-t" }, el("b", { text: "Chegou!" }), el("span", { text: `${displayTitle(m)} · ${c.f}` }))));
    document.body.append(ov); hap([10, 40, 20]);
    setTimeout(() => { ov.classList.add("out"); }, 1700);
    setTimeout(() => { ov.remove(); res(); }, 2050);
  });
}

/* ================= C. estante mais real: animações de devolução, chegada e upgrade ================= */
S._anim = new Map();
const rankTop = m => Math.max(-1, ...copiesOf(m || {}).map(c => RANKF[c.f]));
const put1 = put;
put = async function (m) {
  const id = m.id || slug(m.title, m.year); const prev = S.movies.get(id); const before = prev ? { ...prev } : null;
  const r = await put1(m);
  try {
    const now = S.movies.get(id);
    if (before && now) {
      const pc = copiesOf(before), nc = copiesOf(now);
      if (nc.filter(c => c.loan).length < pc.filter(c => c.loan).length) S._anim.set(id, { k: "return" });
      else if (nc.filter(c => c.status === "pre").length < pc.filter(c => c.status === "pre").length) S._anim.set(id, { k: "arrive" });
      else if (pc.length && rankTop(now) > rankTop(before)) S._anim.set(id, { k: "upgrade", from: FMT_VAR[FORMATS.find(f => RANKF[f] === rankTop(before))] });
    }
  } catch (e) {}
  return r;
};
function playShelfAnims(root) {
  root = root || $("#shelf"); if (!root || !root.offsetWidth || !S._anim.size || mvReduce()) return;
  for (const [id, a] of [...S._anim]) {
    const sps = root.querySelectorAll(`.spine[data-id="${CSS.escape(id)}"]`); if (!sps.length) continue;
    S._anim.delete(id);
    sps.forEach(sp => { if (a.from) sp.style.setProperty("--from", a.from); sp.classList.add("an-" + a.k); setTimeout(() => sp.classList.remove("an-" + a.k), 1500); });
    if (root.id === "shelf") { const sp = sps[0]; const r = sp.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) sp.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }
}
const renderShelf1 = renderShelf;
renderShelf = function () { renderShelf1(); requestAnimationFrame(() => playShelfAnims()); };
addEventListener("hashchange", () => setTimeout(() => playShelfAnims(), 500));

/* zoom com o título na lombada */
const spineEl1 = spineEl;
spineEl = function (m, c, k) { const sp = spineEl1(m, c, k); sp.dataset.t = displayTitle(m); return sp; };
S.zoom = matchMedia("(min-width: 1100px)").matches ? 2 : 1;
function zoomBar(ov) {
  const set = z => { S.zoom = Math.max(1, Math.min(3, z)); ov.classList.remove("z1", "z2", "z3"); ov.classList.add("z" + S.zoom); bar.querySelectorAll(".chip").forEach((b, i) => b.setAttribute("aria-pressed", String(i + 1 === S.zoom))); };
  const bar = el("div", { class: "chips zbar", role: "group", "aria-label": "Zoom da estante" }, el("span", { class: "small muted", text: "Zoom" }), [1, 2, 3].map(z => el("button", { class: "chip", text: z === 1 ? "Lombadas" : z === 2 ? "Títulos" : "Grande", onclick: () => set(z) })));
  let d0 = null, z0 = 1;
  ov.addEventListener("touchstart", e => { if (e.touches.length === 2) { d0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); z0 = S.zoom; } }, { passive: true });
  ov.addEventListener("touchmove", e => { if (d0 && e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); const z = z0 + Math.round((d / d0 - 1) * 2.2); if (z !== S.zoom) { set(z); hap(5); } } }, { passive: true });
  ov.addEventListener("touchend", () => { d0 = null; }, { passive: true });
  ov.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); set(S.zoom + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
  set(S.zoom); return bar;
}
const openShelfFull1 = openShelfFull;
openShelfFull = function () {
  openShelfFull1(); const ov = $("#shelf-ov"); const head = ov.querySelector(".ov-head");
  if (head && !ov.querySelector(".zbar")) head.after(zoomBar(ov));
  else if (ov.querySelector(".zbar")) { ov.querySelector(".zbar").remove(); head.after(zoomBar(ov)); }
};
const openShelfMap1 = openShelfMap;
openShelfMap = function (hl) { openShelfMap1(hl); const ov = $("#shelf-map"); ov.querySelector(".map-head")?.append(zoomBar(ov)); };

/* ================= B. gestos e ações rápidas ================= */
function lendFlow(id, cpId) {
  const m = S.movies.get(id); if (!m) return; const cps = copiesOf(m);
  const free = cps.filter(c => !c.loan && c.status !== "pre"); if (!free.length) { toast("Nenhuma cópia livre para emprestar."); return; }
  let pick = cpId || free[0].id;
  const who = el("input", { type: "text", list: "lend-f", placeholder: "Nome de quem vai levar", maxlength: "60" });
  const ch = free.length > 1 ? el("div", { class: "chips" }) : null;
  const drawC = () => ch && ch.replaceChildren(...free.map(c => el("button", { class: "chip", "aria-pressed": String(pick === c.id), text: `${c.f}${c.ed ? " " + c.ed : ""}`, onclick: () => { pick = c.id; drawC(); } }))); drawC();
  const go = async () => {
    const n = who.value.trim(); if (!n) { who.focus(); return; }
    await put(withCopies(S.movies.get(id), copiesOf(S.movies.get(id)).map(c => c.id === pick ? { ...c, loan: { to: n, since: hojeISO() } } : c)));
    closeSheet(); render(); hap(10); toast(`Emprestado para ${n}`, { label: "Desfazer", fn: async () => { await put(withCopies(S.movies.get(id), copiesOf(S.movies.get(id)).map(c => c.id === pick ? { ...c, loan: null } : c))); render(); } });
  };
  who.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  openSmallSheet(`Emprestar ${displayTitle(m)}`, ch, el("label", { class: "f small", style: "margin-top:.6rem" }, "Para quem", who), el("datalist", { id: "lend-f" }, knownFriends().map(v => el("option", { value: v }))), el("button", { class: "btn wide", style: "margin-top:.8rem", text: "Emprestar", onclick: go }));
  setTimeout(() => who.focus(), 300);
}
async function giveBack(id) {
  const m = S.movies.get(id); const c = copiesOf(m).find(x => x.loan); if (!c) return;
  await put(withCopies(m, copiesOf(m).map(x => x.id === c.id ? { ...x, loan: null } : x))); closeSheet(); render(); hap(10); toast(`${c.loan.to} devolveu ${displayTitle(m)}`);
}
function moveFlow(id) {
  const m = S.movies.get(id); const inp = el("input", { type: "text", list: "mv-loc", value: copiesOf(m).find(c => c.loc)?.loc || "", maxlength: "80" });
  const go = async () => { const v = inp.value.trim() || null; await put(withCopies(S.movies.get(id), copiesOf(S.movies.get(id)).map(c => ({ ...c, loc: v })))); closeSheet(); render(); toast(v ? `Agora em ${v}` : "Local apagado"); };
  openSmallSheet(`Mover ${displayTitle(m)}`, el("label", { class: "f small" }, "Estante, prateleira ou caixa", inp), el("datalist", { id: "mv-loc" }, knownLocs().map(v => el("option", { value: v }))), el("button", { class: "btn wide", style: "margin-top:.8rem", text: "Mover todas as cópias", onclick: go }));
  setTimeout(() => inp.select(), 300);
}
function quickMenu(id) {
  const m = S.movies.get(id); if (!m) return; hap(12); const cps = copiesOf(m);
  const b = (txt, fn, cls = "ghost") => el("button", { class: `btn ${cls} wide qm`, text: txt, onclick: () => { closeSheet(); setTimeout(fn, 260); } });
  const pre = cps.find(c => c.status === "pre"), loan = cps.find(c => c.loan);
  openSmallSheet(displayTitle(m),
    el("p", { class: "small muted", style: "margin:-.4rem 0 .7rem", text: [m.year, copiesTxt(m), cps.find(c => c.loc)?.loc].filter(Boolean).join(" · ") }),
    el("div", { class: "qm-grid" },
      b("Abrir ficha", () => openDetail(id), ""),
      b(m.watched ? "Desmarcar visto" : "Marcar como visto", () => toggleWatched(id)),
      pre ? b("Chegou!", () => arrive(id, pre.id)) : null,
      loan ? b(`Devolvido por ${loan.loan.to}`, () => giveBack(id)) : b("Emprestar…", () => lendFlow(id)),
      b("Mover de local…", () => moveFlow(id)),
      cps.some(c => c.loc) ? b("Ver na estante", () => openShelfMap(id)) : null,
      b("Quero em outro formato", () => wantOther(S.movies.get(id))),
      cps.length ? b("Vendi ou troquei…", () => cps.length === 1 ? soldFlow(id, cps[0]) : openDetail(id)) : null));
}
/* segurar (ou clique direito) abre o menu rápido */
(() => {
  const list = $("#list"); let t = null, sx = 0, sy = 0, fired = false;
  list.addEventListener("pointerdown", e => { const li = e.target.closest("li[data-id]"); if (!li || S.selMode || e.button > 0) return; fired = false; sx = e.clientX; sy = e.clientY; clearTimeout(t); t = setTimeout(() => { fired = true; quickMenu(li.dataset.id); }, 480); });
  list.addEventListener("pointermove", e => { if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) { clearTimeout(t); t = null; } });
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => list.addEventListener(ev, () => { clearTimeout(t); t = null; }));
  list.addEventListener("click", e => { if (fired) { fired = false; e.preventDefault(); e.stopPropagation(); S._vtSrc = null; } }, true);
  list.addEventListener("contextmenu", e => { const li = e.target.closest("li[data-id]"); if (!li || S.selMode) return; e.preventDefault(); clearTimeout(t); quickMenu(li.dataset.id); });
})();
/* deslizar na lista: direita marca visto, esquerda empresta */
(() => {
  const list = $("#list"); let st = null;
  const paint = (li, dx) => { [...li.children].forEach(c => c.style.transform = dx ? `translateX(${dx}px)` : ""); li.dataset.sw = dx > 0 ? "seen" : dx < 0 ? "lend" : ""; li.classList.toggle("sw-arm", Math.abs(dx) > 84); };
  list.addEventListener("touchstart", e => { const li = e.target.closest("li[data-id]"); if (!li || S.selMode || S.view === "grid" || e.touches.length > 1) return; e.stopPropagation(); st = { li, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, mode: "wait", armed: false }; }, { passive: true });
  list.addEventListener("touchmove", e => {
    if (!st) return; const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (st.mode === "wait") { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; if (Math.abs(dy) > Math.abs(dx) * .9) { st = null; return; } st.mode = "drag"; st.li.classList.add("swiping"); [...st.li.children].forEach(c => c.style.transition = "none"); }
    if (e.cancelable) e.preventDefault(); e.stopPropagation();
    st.dx = Math.max(-140, Math.min(140, dx)); paint(st.li, st.dx);
    const arm = Math.abs(st.dx) > 84; if (arm !== st.armed) { st.armed = arm; if (arm) hap(8); }
  }, { passive: false });
  const end = () => {
    if (!st) return; const { li, dx, mode } = st; st = null; if (mode !== "drag") return;
    [...li.children].forEach(c => c.style.transition = "transform .3s cubic-bezier(.22,1,.36,1)"); li._swiped = true; setTimeout(() => li._swiped = false, 350);
    const id = li.dataset.id;
    if (dx > 84) { paint(li, 0); toggleWatched(id); }
    else if (dx < -84) { paint(li, 0); const m = S.movies.get(id); copiesOf(m).some(c => c.loan) ? giveBack(id) : lendFlow(id); }
    else paint(li, 0);
    setTimeout(() => li.classList.remove("swiping"), 320);
  };
  list.addEventListener("touchend", end); list.addEventListener("touchcancel", end);
  list.addEventListener("click", e => { const li = e.target.closest("li[data-id]"); if (li && li._swiped) { e.preventDefault(); e.stopPropagation(); } }, true);
})();
/* barra de abas sempre fixa; botão discreto para voltar ao topo em listas longas */
(() => {
  const up = el("button", { class: "to-top", "aria-label": "Voltar ao topo", title: "Voltar ao topo", text: "↑", onclick: () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) });
  document.body.append(up);
  let tick = false;
  const upd = () => { tick = false; up.classList.toggle("on", scrollY > innerHeight * 1.5 && ["estante", "lacunas"].includes(cur) && !document.body.classList.contains("ov-open") && !$("#sheet").classList.contains("on")); };
  addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener("hashchange", () => setTimeout(upd, 50));
  new MutationObserver(upd).observe($("#sheet"), { attributes: true, attributeFilter: ["class"] });
})();

/* ================= D. números visuais ================= */
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const svgEl = (tag, at = {}) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); return n; };
function chartTip(box) { const t = el("div", { class: "ctip", role: "status" }); box.append(t); return (html, x, y) => { if (!html) { t.classList.remove("on"); return; } t.replaceChildren(...html); t.classList.add("on"); const bw = box.clientWidth, tw = t.offsetWidth; t.style.left = Math.max(0, Math.min(bw - tw, x - tw / 2)) + "px"; t.style.top = Math.max(0, y - t.offsetHeight - 10) + "px"; }; }
function heatCard() {
  const all = [...S.movies.values()]; const byDay = new Map();
  for (const m of all) if (m.watched && m.watchedDate) { const a = byDay.get(m.watchedDate) || []; a.push(m); byDay.set(m.watchedDate, a); }
  const end = new Date(hojeISO() + "T12:00:00"); const start = new Date(end); start.setDate(start.getDate() - 364 - start.getDay());
  const C = 12, G = 3, top = 16, left = 26; const weeks = Math.ceil((end - start) / 864e5 / 7) + 1;
  const W = left + weeks * (C + G), H = top + 7 * (C + G);
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "heat", role: "img", "aria-label": "Calendário de sessões dos últimos 12 meses" });
  const lv = n => n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4;
  let days = 0, total = 0, best = 0, run = 0, wd = [0, 0, 0, 0, 0, 0, 0], lastMonth = -1;
  const d = new Date(start);
  for (let w = 0; w < weeks; w++) for (let k = 0; k < 7; k++) {
    if (d > end) break;
    const iso = isoLocal(d); const films = byDay.get(iso) || []; const n = films.length;
    if (n) { days++; total += n; run++; best = Math.max(best, run); wd[d.getDay()] += n; } else run = 0;
    const r = svgEl("rect", { x: left + w * (C + G), y: top + k * (C + G), width: C, height: C, rx: 2.5, class: "hc l" + lv(n), "data-d": iso, "data-n": n });
    svg.append(r);
    if (k === 0 && d.getMonth() !== lastMonth) { lastMonth = d.getMonth(); const t = svgEl("text", { x: left + w * (C + G), y: 10, class: "hl" }); t.textContent = MES[lastMonth]; svg.append(t); }
    d.setDate(d.getDate() + 1);
  }
  [[1, "seg"], [3, "qua"], [5, "sex"]].forEach(([k, l]) => { const t = svgEl("text", { x: 0, y: top + k * (C + G) + 10, class: "hl" }); t.textContent = l; svg.append(t); });
  const scroller = el("div", { class: "heat-sc" }, svg); const wrap = el("div", { class: "heat-w" }, scroller); const tip = chartTip(wrap);
  const at = e => { const r = e.target.closest?.(".hc"); return r; };
  const show = e => { const r = at(e); if (!r) { tip(null); return; } const iso = r.dataset.d, films = byDay.get(iso) || []; const rr = r.getBoundingClientRect(), wr = wrap.getBoundingClientRect(); tip([el("b", { text: `${fmtDate(iso)}, ${DIAS[new Date(iso + "T12:00:00").getDay()]}` }), el("span", { text: films.length ? films.slice(0, 3).map(displayTitle).join(", ") + (films.length > 3 ? ` e mais ${films.length - 3}` : "") : "Nenhuma sessão" })], rr.left - wr.left + rr.width / 2, rr.top - wr.top); };
  svg.addEventListener("pointermove", show); svg.addEventListener("pointerleave", () => tip(null));
  svg.addEventListener("click", e => { const r = at(e); if (!r) return; const films = byDay.get(r.dataset.d) || []; if (films.length === 1) openDetail(films[0].id); else if (films.length) openGroup(`Assistidos em ${fmtDate(r.dataset.d)}`, films); });
  const topDay = wd.indexOf(Math.max(...wd));
  const legend = el("div", { class: "heat-lg" }, el("span", { text: "menos" }), [0, 1, 2, 3, 4].map(i => el("i", { class: "l" + i })), el("span", { text: "mais" }));
  const card = el("div", { class: "card" }, el("h3", { text: "Sessões nos últimos 12 meses" }),
    el("p", { class: "small muted", text: total ? `${fmtN(total)} filmes em ${fmtN(days)} dias. Maior sequência: ${best} ${best === 1 ? "dia" : "dias"} seguidos. O dia mais forte é ${DIAS[topDay]}.` : "Nenhum filme marcado como visto com data neste período." }),
    wrap, legend);
  requestAnimationFrame(() => { scroller.scrollLeft = scroller.scrollWidth; });
  return card;
}
function growthCard() {
  const all = [...S.movies.values()]; const months = new Map();
  for (const m of all) for (const c of copiesOf(m)) { if (c.status === "pre") continue; const t = c.at || m.addedAt; if (!t) continue; const k = isoLocal(t).slice(0, 7); months.set(k, (months.get(k) || 0) + 1); }
  const keys = [...months.keys()].sort(); if (keys.length < 3) return null;
  const seq = []; let [y, mo] = keys[0].split("-").map(Number); const endK = hojeISO().slice(0, 7); let acc = 0;
  while (true) { const k = `${y}-${String(mo).padStart(2, "0")}`; acc += months.get(k) || 0; seq.push([k, acc, months.get(k) || 0]); if (k >= endK) break; mo++; if (mo > 12) { mo = 1; y++; } if (seq.length > 400) break; }
  const W = 680, H = 230, L = 44, R = 12, T = 14, B = 26; const max = Math.max(...seq.map(s => s[1]));
  const nice = Math.ceil(max / 500) * 500; const xs = i => L + i * (W - L - R) / (seq.length - 1), ys = v => T + (H - T - B) * (1 - v / nice);
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "grow-c", role: "img", "aria-label": `Crescimento da coleção: ${fmtN(max)} cópias hoje` });
  for (let g = 0; g <= 4; g++) { const v = nice * g / 4, yy = ys(v); svg.append(svgEl("line", { x1: L, x2: W - R, y1: yy, y2: yy, class: "gl" })); const t = svgEl("text", { x: L - 6, y: yy + 4, class: "al", "text-anchor": "end" }); t.textContent = v >= 1000 ? `${v / 1000} mil` : v; svg.append(t); }
  seq.forEach(([k], i) => { if (k.endsWith("-01")) { const t = svgEl("text", { x: xs(i), y: H - 8, class: "al", "text-anchor": "middle" }); t.textContent = k.slice(0, 4); svg.append(t); svg.append(svgEl("line", { x1: xs(i), x2: xs(i), y1: H - B, y2: H - B + 4, class: "gl" })); } });
  const pts = seq.map(([, v], i) => `${xs(i).toFixed(1)},${ys(v).toFixed(1)}`);
  svg.append(svgEl("path", { d: `M${xs(0)},${ys(0)} L${pts.join(" L")} L${xs(seq.length - 1)},${ys(0)} Z`, class: "ga" }));
  const line = svgEl("polyline", { points: pts.join(" "), class: "gline" }); svg.append(line);
  for (const ms of [500, 1000, 2000, 3000]) { const i = seq.findIndex(s => s[1] >= ms); if (i < 0 || ms > max) continue; svg.append(svgEl("circle", { cx: xs(i), cy: ys(seq[i][1]), r: 4, class: "gm" })); const t = svgEl("text", { x: xs(i) - 6, y: ys(seq[i][1]) - 8, class: "al", "text-anchor": "end" }); t.textContent = `${fmtN(ms)} em ${MES[+seq[i][0].slice(5) - 1]} ${seq[i][0].slice(0, 4)}`; svg.append(t); }
  const cross = svgEl("line", { y1: T, y2: H - B, class: "gx" }), dot = svgEl("circle", { r: 5, class: "gd" }); cross.style.display = dot.style.display = "none"; svg.append(cross, dot);
  const wrap = el("div", { class: "heat-w" }, svg); const tip = chartTip(wrap);
  svg.addEventListener("pointermove", e => {
    const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * W; const i = Math.max(0, Math.min(seq.length - 1, Math.round((x - L) / ((W - L - R) / (seq.length - 1)))));
    const [k, v, n] = seq[i]; cross.setAttribute("x1", xs(i)); cross.setAttribute("x2", xs(i)); dot.setAttribute("cx", xs(i)); dot.setAttribute("cy", ys(v)); cross.style.display = dot.style.display = "";
    const sc = r.width / W; tip([el("b", { text: `${MES[+k.slice(5) - 1]} de ${k.slice(0, 4)}` }), el("span", { text: `${fmtN(v)} cópias · +${fmtN(n)} no mês` })], xs(i) * sc, ys(v) * sc);
  });
  svg.addEventListener("pointerleave", () => { tip(null); cross.style.display = dot.style.display = "none"; });
  const y12 = seq.length > 12 ? seq.at(-1)[1] - seq.at(-13)[1] : null;
  return el("div", { class: "card" }, el("h3", { text: "Crescimento da coleção" }), el("p", { class: "small muted", text: `${fmtN(max)} cópias hoje${y12 !== null ? `; ${fmtN(y12)} entraram nos últimos 12 meses` : ""}. Passe o dedo ou o mouse para ver cada mês.` }), wrap);
}
const renderStats1 = renderStats;
renderStats = function () {
  renderStats1(); const box = $("#stats"); if (!S.movies.size) return;
  const anchor = box.querySelector(":scope > p.small.muted") || box.querySelector(".kpis");
  const g = growthCard(), h = heatCard();
  if (anchor) { anchor.after(h); if (g) anchor.after(g); } else { if (g) box.append(g); box.append(h); }
};

/* ================= D. computador: ficha ao lado e atalhos ================= */
const dock = el("div", { id: "dock-ph", class: "dock-ph", "aria-hidden": "true" },
  el("div", { class: "empty-art" }), el("h3", { text: "Escolha um filme" }), el("p", { class: "small muted", text: "A ficha abre aqui, ao lado da lista. Use as setas para passar de um filme para outro." }),
  el("ul", { class: "keys" }, [["/", "buscar"], ["N", "adicionar pela base"], ["J ou ↓", "próximo filme"], ["K ou ↑", "filme anterior"], ["V", "virar a ficha"], ["G", "lista ou grade"], ["E", "estante por local"], ["S", "sortear um filme"], ["1 a 5", "trocar de aba"], ["?", "todos os atalhos"]].map(([k, l]) => el("li", {}, el("kbd", { text: k }), el("span", { text: l })))));
$("#sheet").after(dock);
(() => { const art = emptyArt(""); art.querySelector("p")?.remove(); dock.querySelector(".empty-art").replaceWith(art); })();
const syncWide = () => document.body.classList.toggle("wide", wideQ.matches);
wideQ.addEventListener?.("change", syncWide); syncWide();
function moveSel(dir) {
  if (cur !== "estante") location.hash = "#estante";
  const items = [...document.querySelectorAll("#list > li[data-id]")]; if (!items.length) return;
  const curId = $("#sheet.on")?.querySelector(".flip")?.dataset.id || document.activeElement?.closest?.("li[data-id]")?.dataset.id;
  let i = items.findIndex(li => li.dataset.id === curId); i = i < 0 ? (dir > 0 ? 0 : items.length - 1) : Math.max(0, Math.min(items.length - 1, i + dir));
  const li = items[i]; const b = li.querySelector(".item, .gcard"); b?.focus({ preventScroll: true });
  li.scrollIntoView({ block: "nearest", behavior: mvReduce() ? "auto" : "smooth" }); li.classList.add("kb"); setTimeout(() => li.classList.remove("kb"), 600);
  if (wideQ.matches || $("#sheet.on")) openDetail(li.dataset.id);
}
function shortcuts() {
  openSmallSheet("Atalhos de teclado", el("ul", { class: "keys" }, [["/", "buscar na estante"], ["N", "adicionar pela base"], ["J ou ↓", "próximo filme (abre a ficha ao lado)"], ["K ou ↑", "filme anterior"], ["Enter", "abrir a ficha"], ["V", "virar a ficha para o verso"], ["G", "alternar lista e grade"], ["E", "estante por local"], ["S", "sortear o que ver hoje"], ["R", "retrospectiva do ano"], ["1 a 5", "Estante, Adicionar, Números, Desejos, Dados"], ["Esc", "fechar"], ["Segurar ou clique direito", "menu rápido do filme"]].map(([k, l]) => el("li", {}, el("kbd", { text: k }), el("span", { text: l })))));
}
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tg = e.target; if (tg.closest && tg.closest("input, textarea, select, [contenteditable]")) { if (e.key === "Escape" && tg.id === "q") tg.blur(); return; }
  if ($(".shelf-ov.on, #report.on, .rs, #scanner.on")) return;
  const k = e.key;
  const go = fn => { e.preventDefault(); fn(); };
  if (k === "/") go(() => { if (cur !== "estante") location.hash = "#estante"; setTimeout(() => { scrollTo({ top: 0 }); $("#q").focus(); }, cur === "estante" ? 0 : 450); });
  else if (k === "n" || k === "N") go(() => { location.hash = "#adicionar"; setTimeout(() => $("#cat-q").focus(), 450); });
  else if (k === "j" || k === "J" || (k === "ArrowDown" && (wideQ.matches || $("#sheet.on")))) go(() => moveSel(1));
  else if (k === "k" || k === "K" || (k === "ArrowUp" && (wideQ.matches || $("#sheet.on")))) go(() => moveSel(-1));
  else if ((k === "v" || k === "V") && $("#sheet.on .flip")) go(() => flipTicket());
  else if (k === "g" || k === "G") go(() => setView(S.view === "grid" ? "list" : "grid"));
  else if (k === "e" || k === "E") go(() => openShelfMap());
  else if (k === "s" || k === "S") go(() => openRoll());
  else if (k === "r" || k === "R") go(() => openRetro(new Date().getFullYear()));
  else if (k === "?") go(shortcuts);
  else if (/^[1-5]$/.test(k)) go(() => { location.hash = "#" + ["estante", "adicionar", "numeros", "lacunas", "dados"][+k - 1]; });
});

/* ================= estilos ================= */
document.head.append(el("style", { text: `
/* lista longa */
.list>li{content-visibility:auto;contain-intrinsic-size:auto 66px}.list.grid>li{contain-intrinsic-size:auto 250px}
#list .item:focus-visible,#list .gcard:focus-visible{outline-offset:-3px;border-radius:10px}
#list>li.kb .item,#list>li.kb .gcard{background:color-mix(in srgb,var(--action) 14%,transparent);border-radius:10px}
/* ficha que vira */
.flip{perspective:1400px;cursor:pointer}
.flip-in{display:grid;transition:transform .7s cubic-bezier(.3,1.25,.4,1);transform-style:preserve-3d;position:relative}
.flip-in>.ticket{grid-area:1/1;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.flip-in>.tk-back{transform:rotateY(180deg)}
.flip.on .flip-in{transform:rotateY(180deg)}
.flip:not(.on) .flip-in:hover{transform:rotateY(-3deg)}
.bk-body{padding:.9rem;display:flex;flex-direction:column;gap:.8rem}
.bk-bc{background:#fff;border-radius:8px;padding:.4rem .6rem;align-self:center;width:min(260px,100%)}.bk-bc .bc{display:block;width:100%;height:auto}
.bk-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.55rem}.bk-list li{display:flex;gap:.6rem;align-items:flex-start}
.bk-list li>div{display:flex;flex-direction:column;min-width:0}.bk-list small{color:var(--ink-2);font-size:.84rem;line-height:1.3}
.bk-ph{display:flex;gap:.5rem;overflow-x:auto}.bk-ph figure{margin:0;flex:none;width:84px}.bk-ph img{width:84px;aspect-ratio:2/3;object-fit:cover;border-radius:6px;display:block}.bk-ph figcaption{font-size:.7rem;color:var(--ink-2)}
.tk-poster{transition:transform .25s ease}.poster.tilt{transition:transform .08s linear;box-shadow:0 14px 30px rgba(0,0,0,.28)}
.poster.tilt::before{content:"";position:absolute;inset:0;z-index:3;pointer-events:none;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.35),transparent 55%)}
::view-transition-old(mev-cover),::view-transition-new(mev-cover){animation-duration:.42s;animation-timing-function:cubic-bezier(.22,1,.36,1)}
::view-transition-group(mev-cover){animation-duration:.42s;animation-timing-function:cubic-bezier(.22,1,.36,1);z-index:50}
/* pré-venda e caixa chegando */
.pre-card{display:flex;align-items:center;justify-content:space-between;gap:.8rem;border-left:5px solid var(--uhd-gold);margin:.8rem 0 0}
.unbox{position:fixed;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;background:rgba(14,11,8,.72);backdrop-filter:blur(3px);animation:rsIn .25s ease}
.unbox.out{opacity:0;transition:opacity .35s ease}
.ub-stage{position:relative;width:220px;height:260px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}
.ub-box{position:relative;width:180px;height:110px;background:linear-gradient(#C69A5E,#A97B42);border-radius:4px;box-shadow:inset 0 -10px 0 rgba(0,0,0,.12),0 18px 30px rgba(0,0,0,.4);animation:ubShake .5s ease .05s}
.ub-box::after{content:"";position:absolute;left:50%;top:0;bottom:0;width:22px;margin-left:-11px;background:rgba(255,255,255,.22)}
.ub-lid{position:absolute;top:0;width:90px;height:44px;background:linear-gradient(#D7AB70,#BA8B50);transform-origin:top;border-radius:3px}
.ub-lid.l{left:0;transform-origin:left top;animation:lidL .6s cubic-bezier(.3,1.4,.5,1) .45s forwards}.ub-lid.r{right:0;transform-origin:right top;animation:lidR .6s cubic-bezier(.3,1.4,.5,1) .5s forwards}
.ub-disc{position:absolute;bottom:40px;width:112px;height:112px;border-radius:50%;background:radial-gradient(circle,#fff 0 9%,#ddd 9% 12%,transparent 12%),conic-gradient(from 0deg,#fff6,#fff0 25%,#fff5 50%,#fff0 75%,#fff6),var(--dc);box-shadow:0 0 0 3px rgba(255,255,255,.6),0 0 40px var(--dc);opacity:0;animation:disc 1s cubic-bezier(.22,1.3,.36,1) .8s forwards,spin 1.6s linear .8s infinite}
.ub-t{position:absolute;top:-40px;left:-40px;right:-40px;text-align:center;color:#F1E8D8;opacity:0;animation:up .4s ease 1.15s forwards}.ub-t b{display:block;font-family:"Barlow Condensed",sans-serif;font-size:2.2rem;color:#E39B2D}
@keyframes ubShake{0%,100%{transform:none}25%{transform:rotate(-4deg)}50%{transform:rotate(3deg)}75%{transform:rotate(-2deg)}}
@keyframes lidL{to{transform:rotate(-150deg)}}@keyframes lidR{to{transform:rotate(150deg)}}
@keyframes disc{0%{opacity:0;transform:translateY(40px) scale(.6)}100%{opacity:1;transform:translateY(-120px) scale(1)}}
@keyframes spin{to{rotate:360deg}}
/* estante mais real */
.shelf:not(.shelf-empty){background:linear-gradient(color-mix(in srgb,var(--shelf) 14%,var(--bg)),var(--bg) 85%);padding:8px 6px 0;border-radius:6px;box-shadow:inset 0 10px 14px -12px rgba(0,0,0,.45)}
.spine{position:relative;box-shadow:inset 0 -3px 0 var(--shelf),inset 1px 0 0 rgba(255,255,255,.2),inset -1px 0 0 rgba(0,0,0,.3)}
.spine::before{content:"";position:absolute;inset:0 0 3px 0;pointer-events:none;background:linear-gradient(90deg,rgba(255,255,255,.2),rgba(255,255,255,0) 35%,rgba(0,0,0,.16));border-radius:inherit}
.z2 .shelf .spine{width:17px!important;height:116px!important}.z3 .shelf .spine{width:27px!important;height:150px!important}
.z2 .spine::after,.z3 .spine::after{content:attr(data-t);position:absolute;inset:6px 0 9px;writing-mode:vertical-rl;transform:rotate(180deg);font:600 10px/1 "Barlow Condensed",sans-serif;color:rgba(255,255,255,.95);text-shadow:0 1px 2px rgba(0,0,0,.6);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:flex;align-items:center;letter-spacing:.02em;pointer-events:none}
.z3 .spine::after{font-size:14px}
.z2 .shelf,.z3 .shelf{gap:4px 2px}
.zbar{align-items:center;margin:.2rem 0 .8rem}
.spine.an-return{animation:anRet 1.1s cubic-bezier(.22,1.4,.36,1)}
@keyframes anRet{0%{transform:translateX(46px) rotate(10deg);opacity:.2;filter:brightness(1.6)}60%{transform:translateX(-3px) rotate(-2deg);opacity:1}100%{transform:none}}
.spine.an-arrive{animation:anArr 1.2s cubic-bezier(.22,1.4,.36,1)}
@keyframes anArr{0%{transform:translateY(-70px) scaleY(.7);opacity:0;filter:drop-shadow(0 0 8px var(--uhd-gold))}55%{transform:translateY(4px) scaleY(1.08);opacity:1;filter:drop-shadow(0 0 10px var(--uhd-gold))}100%{transform:none;filter:none}}
.spine.an-upgrade{animation:anUp 1.3s ease}
@keyframes anUp{0%{background:var(--from);transform:scaleY(.92)}35%{background:var(--from);transform:scaleY(1.16);filter:brightness(1.7) drop-shadow(0 0 8px var(--uhd-gold))}55%{transform:scaleY(1.05)}100%{transform:none;filter:none}}
/* gestos */
#list>li[data-id]{position:relative}#list:not(.grid)>li[data-id]{overflow:hidden}
#list:not(.grid)>li.swiping::before{content:"";position:absolute;inset:0;background:var(--ok)}
#list:not(.grid)>li.swiping[data-sw=lend]::before{background:var(--warn)}
#list:not(.grid)>li.swiping::after{position:absolute;top:50%;transform:translateY(-50%);color:#fff;font-weight:600;font-family:"Barlow Condensed",sans-serif;font-size:1.1rem;letter-spacing:.04em}
#list:not(.grid)>li.swiping[data-sw=seen]::after{content:"✓ Visto";left:1rem}#list:not(.grid)>li.swiping[data-sw=lend]::after{content:"Emprestar ↩";right:1rem}
#list:not(.grid)>li.swiping>*{position:relative;z-index:1;background:var(--bg)}
#list:not(.grid)>li.swiping:not(.sw-arm)::after{opacity:.6}
.qm-grid{display:grid;grid-template-columns:1fr 1fr;gap:.45rem}.qm-grid .qm{min-height:52px;font-size:.95rem}
.to-top{position:fixed;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 76px);z-index:19;width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:color-mix(in srgb,var(--surface) 92%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:var(--ink);font-size:1.2rem;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.18);opacity:0;transform:translateY(12px) scale(.9);pointer-events:none;transition:opacity .2s ease,transform .25s cubic-bezier(.22,1,.36,1)}
.to-top.on{opacity:1;transform:none;pointer-events:auto}
@media (min-width:1100px){.to-top{bottom:24px;right:24px}body.wide.sheet-on .to-top{display:none}}
/* gráficos */
.heat-w{position:relative}.heat-sc{overflow-x:auto;padding-bottom:.3rem;scrollbar-width:thin}
.heat{display:block}.hl{font:500 9px Barlow,sans-serif;fill:var(--ink-2)}
.hc{stroke:var(--bg);stroke-width:0;cursor:pointer}.hc:hover{stroke:var(--ink);stroke-width:1.5}
.hc.l0,.heat-lg .l0{fill:var(--surface-2);background:var(--surface-2)}
.hc.l1,.heat-lg .l1{fill:color-mix(in srgb,var(--action) 32%,var(--surface-2));background:color-mix(in srgb,var(--action) 32%,var(--surface-2))}
.hc.l2,.heat-lg .l2{fill:color-mix(in srgb,var(--action) 58%,var(--surface-2));background:color-mix(in srgb,var(--action) 58%,var(--surface-2))}
.hc.l3,.heat-lg .l3{fill:color-mix(in srgb,var(--action) 80%,var(--surface-2));background:color-mix(in srgb,var(--action) 80%,var(--surface-2))}
.hc.l4,.heat-lg .l4{fill:var(--action);background:var(--action)}
.heat-lg{display:flex;align-items:center;gap:3px;justify-content:flex-end;font-size:.78rem;color:var(--ink-2);margin-top:.3rem}.heat-lg i{width:11px;height:11px;border-radius:2.5px;display:inline-block}.heat-lg span{margin:0 .3rem}
.grow-c{display:block;width:100%;height:auto;touch-action:pan-y}
.gl{stroke:var(--line);stroke-width:1}.al{font:500 11px Barlow,sans-serif;fill:var(--ink-2)}
.gline{fill:none;stroke:var(--action);stroke-width:2;stroke-linejoin:round}.ga{fill:color-mix(in srgb,var(--action) 12%,transparent)}
.gm{fill:var(--action);stroke:var(--surface);stroke-width:2}.gx{stroke:var(--ink-2);stroke-width:1;stroke-dasharray:3 3}.gd{fill:var(--surface);stroke:var(--action);stroke-width:2}
.ctip{position:absolute;z-index:5;pointer-events:none;background:var(--ink);color:var(--bg);border-radius:8px;padding:.35rem .6rem;font-size:.82rem;display:flex;flex-direction:column;opacity:0;transition:opacity .12s;max-width:260px}.ctip.on{opacity:1}.ctip span{opacity:.85}
/* computador */
.dock-ph{display:none}
.keys{list-style:none;margin:.6rem 0 0;padding:0;display:grid;gap:.35rem}.keys li{display:flex;gap:.6rem;align-items:center;font-size:.92rem}
kbd{font:600 .8rem "Barlow Condensed",sans-serif;min-width:2.1rem;text-align:center;padding:.15rem .4rem;border-radius:6px;background:var(--surface-2);border:1px solid var(--line);border-bottom-width:2px;color:var(--ink)}
@media (min-width:1100px){
  body.wide main{max-width:none;margin:0;padding-left:max(2rem,calc(50vw - 660px));padding-right:calc(max(2rem,calc(50vw - 660px)) + 500px)}
  body.wide .sheet{left:auto;right:max(2rem,calc(50vw - 660px));top:1.25rem;bottom:1.25rem;width:470px;max-width:470px;max-height:none;margin:0;border-radius:18px;border:1px solid var(--line);transform:translateX(calc(100% + 50vw));visibility:hidden;transition:transform .35s cubic-bezier(.4,0,.6,1),visibility 0s linear .35s;box-shadow:0 12px 40px rgba(20,14,8,.16)}
  body.wide .sheet.on{transform:none;visibility:visible;transition:transform .45s cubic-bezier(.22,1.1,.36,1),visibility 0s}body.wide .sheet::before{display:none}
  body.wide .scrim{display:none}
  body.wide .dock-ph{display:block;position:fixed;right:max(2rem,calc(50vw - 660px));top:1.25rem;width:470px;bottom:1.25rem;border:2px dashed var(--line);border-radius:18px;padding:1.6rem;text-align:center;color:var(--ink-2);overflow:auto}
  body.wide .sheet.on~.dock-ph{display:none}
  body.wide .dock-ph .keys{text-align:left;max-width:280px;margin:1rem auto 0}
  body.wide nav.tabs ul{margin-left:max(2rem,calc(50vw - 660px));max-width:760px}
  body.wide .list.grid{grid-template-columns:repeat(5,minmax(0,1fr))}
  body.wide .minibar{padding-left:max(2rem,calc(50vw - 660px));padding-right:calc(max(2rem,calc(50vw - 660px)) + 500px)}
  body.wide .bulk{left:max(2rem,calc(50vw - 660px));right:auto;width:760px;margin:0}
  body.wide .toast{left:calc(max(2rem,calc(50vw - 660px)) + 380px)}
}
@media (prefers-reduced-motion:reduce){.flip-in{transition:none}}
` }));

/* computador: clicar fora da ficha fecha; estantes em tela cheia deixam espaço para a ficha ao lado */
(() => {
  const sh = $("#sheet"); let inside = false;
  const OPENERS = "#list .item, #list .gcard, .spine, .q-row .item, .cat-res .item, .miss, .eye, #toast, .unbox, .rs, .mv-fly";
  let wasOn = false, before = null;
  document.addEventListener("pointerdown", e => { inside = e.composedPath().includes(sh); wasOn = sh.classList.contains("on"); before = sh.firstElementChild; }, true);
  document.addEventListener("click", e => {
    /* só fecha o que já estava aberto antes do clique: um botão que abre uma ficha nova (sorteio, menu) não a fecha na mesma hora */
    if (!wideQ.matches || !sh.classList.contains("on") || inside || !wasOn || sh.firstElementChild !== before) return;
    const path = e.composedPath();
    if (path.includes(sh) || path.some(n => n.matches && n.matches(OPENERS))) return;
    closeSheet();
  });
  const ovOpen = () => !!document.querySelector(".shelf-ov.on");
  new MutationObserver(() => document.body.classList.toggle("ov-on", ovOpen())).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
  document.head.append(el("style", { text: `
@media (min-width:1100px){
  body.wide .shelf-ov .ov-in{max-width:none;margin:0;padding-left:max(2rem,calc(50vw - 660px));padding-right:calc(max(2rem,calc(50vw - 660px)) + 500px)}
  body.wide.ov-on .sheet{z-index:32}
  body.wide.ov-on .dock-ph{display:none}
}` }));
})();

/* computador: sem ficha aberta, a estante usa a tela inteira; com ficha, abre espaço à direita */
(() => {
  const sh = $("#sheet");
  const sync = () => { if (window.animTakeover && window.animTakeover()) return; document.body.classList.toggle("sheet-on", sh.classList.contains("on")); };
  new MutationObserver(sync).observe(sh, { attributes: true, attributeFilter: ["class"] }); sync();
  const pad = "max(2rem,calc(50vw - 900px))", dockW = "500px";
  document.head.append(el("style", { text: `
@media (min-width:1100px){
  body.wide .dock-ph{display:none!important}
  body.wide main,body.wide .minibar{padding-left:${pad};padding-right:${pad};transition:padding-right .35s cubic-bezier(.22,1,.36,1)}
  body.wide.sheet-on main,body.wide.sheet-on .minibar{padding-right:calc(${pad} + ${dockW})}
  body.wide .sheet{right:${pad}}
  body.wide nav.tabs ul{margin-left:${pad};max-width:calc(100vw - 2 * ${pad});transition:max-width .35s cubic-bezier(.22,1,.36,1)}
  body.wide.sheet-on nav.tabs ul{max-width:calc(100vw - 2 * ${pad} - ${dockW})}
  body.wide .list.grid{grid-template-columns:repeat(auto-fill,minmax(170px,1fr))}
  body.wide .shelf-ov .ov-in{padding-left:${pad};padding-right:${pad};transition:padding-right .35s cubic-bezier(.22,1,.36,1)}
  body.wide.sheet-on .shelf-ov .ov-in{padding-right:calc(${pad} + ${dockW})}
  body.wide .bulk{left:${pad};width:auto;right:${pad}}
  body.wide.sheet-on .bulk{right:calc(${pad} + ${dockW})}
  body.wide .toast{left:50%}
  body.wide.sheet-on .toast{left:calc(50% - 250px)}
}` }));
})();

/* computador em tela cheia: Números em colunas; telas de formulário com largura confortável */
document.head.append(el("style", { text: `
@media (min-width:1100px){
  body.wide #stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));grid-auto-flow:row dense;gap:1rem;align-items:start}
  body.wide #stats>*{margin:0!important;min-width:0}
  body.wide #stats>.row,body.wide #stats>.kpis,body.wide #stats>p,body.wide #stats>.empty{grid-column:1/-1}
  body.wide #stats>.kpis{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
  body.wide #stats>.card.wide2{grid-column:span 2}
  body.wide #stats .grow-c{max-height:300px}
  body.wide #stats .bars .lab{max-width:220px}
  body.wide #v-dados,body.wide #v-ajustes,body.wide #v-sobre{max-width:980px}
  body.wide #v-dados{max-width:1400px}
  body.wide #v-dados .dgroup-cols{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:0 1.4rem;align-items:start}
}` }));
(() => {
  const r = renderStats;
  renderStats = function () {
    r(); const box = $("#stats");
    box.querySelectorAll(":scope > .card").forEach(c => { if (c.querySelector(".grow-c, .heat")) c.classList.add("wide2"); });
  };
  const d = $("#v-dados"); const gs = [...d.querySelectorAll(":scope > .dgroup")];
  if (gs.length > 1) { const w = el("div", { class: "dgroup-cols" }); gs[0].before(w); w.append(...gs); }
})();

/* sorteio: sem barra de rolagem; o ingresso encolhe para caber na tela */
document.head.append(el("style", { text: `.rs-res{scrollbar-width:none}.rs-res::-webkit-scrollbar{display:none}.rs-res .tk-src{display:none}` }));
new MutationObserver(() => {
  document.querySelectorAll(".rs:not(.done) .rs-res[data-fit]").forEach(r => { delete r.dataset.fit; r.style.zoom = ""; });
  const rs = document.querySelector(".rs.done"); if (!rs) return; const res = rs.querySelector(".rs-res"); if (!res || res.dataset.fit) return;
  res.dataset.fit = "1";
  requestAnimationFrame(() => {
    res.style.zoom = "";
    const avail = rs.clientHeight - 96, need = res.scrollHeight, availW = rs.clientWidth * .9, needW = res.offsetWidth;
    /* no computador o ingresso cresce para ocupar a tela; no celular só encolhe se não couber */
    const max = wideQ.matches ? 1.7 : 1;
    const z = Math.max(.6, Math.min(max, avail / need, availW / needW) - .01);
    if (Math.abs(z - 1) > .02) res.style.zoom = z.toFixed(3);
  });
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });

/* computador: Adicionar em duas colunas (foto à esquerda, títulos à direita) */
document.head.append(el("style", { text: `
@media (min-width:1100px){
  body.wide #add-start{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:1.4rem;align-items:start}
  body.wide #add-start>#photo-block,body.wide #add-start>#btn-cv,body.wide #add-start>#photo-off{grid-column:1}
  body.wide #add-start>.card{grid-column:2;grid-row:1 / span 4;margin:0}
  body.wide #add-start .bigbtn.snap{min-height:180px}
  body.wide #add-start #titles{min-height:300px}
  body.wide #add-start>#btn-cv{min-height:120px}
  body.wide #review{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));column-gap:1.6rem}
  body.wide #review .ritem{border-top:0;border-bottom:1px solid var(--line)}
  body.wide #add-start:has(#photo-block.hidden)>.card{grid-column:1 / -1;grid-row:auto}
  body.wide #check{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:1rem;align-items:start}
  body.wide #check>.card{margin:0}
  body.wide #add-covers,body.wide #add-busy{max-width:900px}
}` }));

/* sorteio no computador: estante grande ocupando a tela */
document.head.append(el("style", { text: `
@media (min-width:1100px){
  .rs-k{font-size:1.5rem;margin-bottom:2.2rem}
  .rs-x{top:1.2rem;right:1.4rem;font-size:1.05rem;padding:.5rem 1.2rem}
  .rs-win{width:min(1500px,92vw);height:clamp(220px,42vh,380px)}
  .rs-track{gap:6px}
  .rs-sp{width:34px;height:clamp(150px,29vh,270px)}
  .rs-sp.f-dvd{width:38px;height:clamp(165px,32vh,295px)}
  .rs-sp.f-vhs{width:46px;height:clamp(178px,34vh,315px)}
  .rs-board{height:12px}
  .rs-beam{width:120px;margin-left:-60px;top:-60px}
  .rs.picked .rs-sp.win{transform:translateY(-48px)}
  .rs-res{width:520px;max-height:none;overflow:visible}
}` }));

/* "×" para limpar qualquer campo de busca */
(() => {
  const wrap = inp => {
    if (inp._sx || inp.closest(".sx")) return; inp._sx = true;
    const box = el("span", { class: "sx" });
    inp.replaceWith(box);
    const x = el("button", { type: "button", class: "sx-x", "aria-label": "Limpar busca", title: "Limpar", text: "×" });
    x.addEventListener("pointerdown", e => e.preventDefault());
    x.addEventListener("click", () => {
      const had = document.activeElement === inp;
      inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true }));
      if (had && !matchMedia("(pointer: coarse)").matches) inp.focus(); else inp.blur();
    });
    inp.addEventListener("keydown", e => { if (e.key === "Escape" && inp.value) { e.stopPropagation(); x.click(); } });
    box.append(inp, x);
  };
  const scan = root => root.querySelectorAll?.('input[type="search"]').forEach(wrap);
  scan(document);
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches?.('input[type="search"]')) wrap(n); else scan(n); } }).observe(document.body, { childList: true, subtree: true });
  document.head.append(el("style", { text: `
.sx{position:relative;display:block;min-width:0}
.sx>input[type=search]{padding-right:2.6rem;margin-bottom:0}
.sx>input[type=search]::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;display:none}
.sx-x{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:34px;height:34px;border:0;border-radius:50%;background:color-mix(in srgb,var(--ink) 12%,transparent);color:var(--ink);font-size:1.25rem;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:opacity .15s ease,transform .15s ease}
.sx>input:placeholder-shown+.sx-x{opacity:0;pointer-events:none;transform:translateY(-50%) scale(.7)}
.wtools .sx{margin-bottom:.5rem}
.gcard.sel .poster{outline-offset:-3px}
` }));
})();

/* índice A–Z (ou por década, quando ordenado por ano) na borda direita: arraste para pular */
(() => {
  const rail = el("div", { class: "azr", role: "navigation", "aria-label": "Pular para a letra" });
  const bubble = el("div", { class: "azb", "aria-hidden": "true" });
  document.body.append(rail, bubble);
  let keys = [], first = new Map(), lastKey = null, sig = "";
  const keyOf = m => {
    if (S.sort === "year") return m.year ? `${String(Math.floor(m.year / 10) * 10).slice(-2)}` : "?";
    const c = norm(displayTitle(m)).trim().charAt(0).toUpperCase();
    return /[A-Z]/.test(c) ? c : "#";
  };
  const build = () => {
    if (!["title", "year", undefined, ""].includes(S.sort)) { keys = []; return; }
    const a = filtered(); first = new Map();
    a.forEach((m, i) => { const k = keyOf(m); if (!first.has(k)) first.set(k, i); });
    keys = [...first.keys()];
    const s = keys.join("|") + S.sort;
    if (s !== sig) { sig = s; rail.replaceChildren(...keys.map(k => el("span", { text: S.sort === "year" && k !== "?" ? k : k }))); }
  };
  const visible = () => cur === "estante" && !S.selMode && keys.length > 4 && scrollY > innerHeight * 0.8 && !document.body.classList.contains("ov-open") && !$("#sheet").classList.contains("on");
  const upd = () => { rail.classList.toggle("on", visible()); };
  const jump = k => {
    const i = first.get(k); if (i == null) return;
    const a = filtered(); const m = a[i]; if (!m) return;
    if (i >= S.shown) { S.shown = a.length; renderList(); } /* carrega tudo de uma vez para não re-renderizar a cada letra */
    const li = document.querySelector(`#list > li[data-id="${CSS.escape(m.id)}"]`); if (!li) return;
    const fix = n => { const d = li.getBoundingClientRect().top - 14; if (Math.abs(d) > 2) scrollTo({ top: scrollY + d, behavior: "auto" }); if (n > 0 && drag !== null) requestAnimationFrame(() => fix(n - 1)); };
    fix(4); /* as alturas reais só aparecem depois de pintar (content-visibility), então corrige por alguns quadros */
  };
  const at = y => { const r = rail.getBoundingClientRect(); const n = keys.length; const i = Math.max(0, Math.min(n - 1, Math.floor((y - r.top) / r.height * n))); return keys[i]; };
  const show = (k, y) => {
    if (k === lastKey) return; lastKey = k;
    bubble.textContent = S.sort === "year" && k !== "?" ? `${k}s` : k;
    bubble.style.top = `${Math.max(70, Math.min(innerHeight - 160, y - 32))}px`;
    bubble.classList.add("on"); [...rail.children].forEach(s => s.classList.toggle("cur", s.textContent === k));
    navigator.vibrate && navigator.vibrate(4);
    jump(k);
  };
  let drag = false;
  rail.addEventListener("pointerdown", e => { drag = true; lastKey = null; rail.classList.add("drag"); try { rail.setPointerCapture(e.pointerId); } catch (x) {} show(at(e.clientY), e.clientY); e.preventDefault(); });
  rail.addEventListener("pointermove", e => { if (drag) show(at(e.clientY), e.clientY); });
  const end = () => { if (!drag) return; drag = false; rail.classList.remove("drag"); setTimeout(() => { bubble.classList.remove("on"); [...rail.children].forEach(s => s.classList.remove("cur")); }, 450); };
  rail.addEventListener("pointerup", end); rail.addEventListener("pointercancel", end);
  rail.addEventListener("touchmove", e => e.preventDefault(), { passive: false });
  const rl = renderList; renderList = function () { rl.apply(this, arguments); if (!drag) { build(); upd(); } };
  let tick = false;
  addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; upd(); }); } }, { passive: true });
  addEventListener("hashchange", () => setTimeout(upd, 60));
  new MutationObserver(upd).observe($("#sheet"), { attributes: true, attributeFilter: ["class"] });
  build(); upd();
  document.head.append(el("style", { text: `
.azr{position:fixed;right:2px;top:calc(env(safe-area-inset-top,0px) + 84px);bottom:calc(env(safe-area-inset-bottom,0px) + 136px);z-index:18;width:26px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:6px 0;border-radius:14px;touch-action:none;user-select:none;-webkit-user-select:none;opacity:0;pointer-events:none;transform:translateX(8px);transition:opacity .2s ease,transform .25s cubic-bezier(.22,1,.36,1),background-color .2s ease}
.azr.on{opacity:1;pointer-events:auto;transform:none}
.azr.drag{background:color-mix(in srgb,var(--surface) 85%,transparent);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.12)}
.azr span{font-size:.66rem;font-weight:700;line-height:1;color:var(--action);font-variant-numeric:tabular-nums;transition:transform .12s ease}
.azr span.cur{transform:scale(1.5)}
.azb{position:fixed;right:44px;z-index:30;min-width:64px;height:64px;padding:0 .6rem;border-radius:18px 18px 4px 18px;background:var(--action);color:#fff;font-family:"Barlow Condensed",sans-serif;font-size:2.4rem;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 26px rgba(0,0,0,.25);opacity:0;transform:scale(.6);transform-origin:right center;pointer-events:none;transition:opacity .15s ease,transform .2s cubic-bezier(.22,1,.36,1)}
.azb.on{opacity:1;transform:none}
@media (min-width:1100px){.azr{right:8px;top:120px;bottom:120px}body.wide.sheet-on .azr{display:none}}
@media (max-width:560px){#list{padding-right:14px}}
` }));
})();
