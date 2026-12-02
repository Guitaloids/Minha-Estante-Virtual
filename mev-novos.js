/* Minha Estante Virtual — sessão dupla, linha do tempo da coleção e modo loja */

/* ================= SESSÃO DUPLA ================= */
const dirsDuo = m => String(m.director || "").split(/\s*,\s*|\s+e\s+/).map(s => s.trim()).filter(Boolean);
function pairFor(a, pool) {
  const cands = pool.filter(m => m.id !== a.id && m.kind !== "serie");
  if (!cands.length) return null;
  const dec = m => m.year ? Math.floor(m.year / 10) * 10 : null;
  const scored = cands.map(b => {
    let s = Math.random() * 1.5; const why = [];
    if (a.saga && b.saga && norm(a.saga) === norm(b.saga)) { s += 9; why.push([9, `Mesma saga: ${a.saga}`]); }
    const d = dirsDuo(a).find(x => dirsDuo(b).some(y => norm(y) === norm(x)));
    if (d) { s += 7; why.push([7, `Mesma direção: ${d}`]); }
    const g = (a.genres || []).filter(x => (b.genres || []).includes(x));
    if (g.length) { s += 2 * g.length; why.push([2 * g.length, g.length > 1 ? `${g[0]} e ${g[1]}` : `Dois de ${g[0].toLowerCase()}`]); }
    if (dec(a) && dec(a) === dec(b)) { s += 2; why.push([2, `anos ${String(dec(a)).slice(-2)}`]); }
    const t = (a.tags || []).find(x => (b.tags || []).includes(x));
    if (t) { s += 2; why.push([2, `#${t}`]); }
    if (a.country && a.country === b.country && !/estados unidos|eua|usa/i.test(a.country)) { s += 2; why.push([2, `cinema de ${a.country}`]); }
    const tot = (a.runtime || 110) + (b.runtime || 110);
    if (tot > 300) s -= 4; else if (tot <= 240) s += 1;
    return { b, s, why: why.sort((x, y) => y[0] - x[0]).map(x => x[1]) };
  }).sort((x, y) => y.s - x.s);
  const top = scored.slice(0, 3); const r = top[Math.floor(Math.random() * top.length)];
  let why = r.why.slice(0, 2).join(" · ");
  if (!why) why = "Sessão de contraste: dois filmes que não têm nada a ver";
  else why = why.charAt(0).toUpperCase() + why.slice(1);
  /* saga e mesmo diretor: na ordem de lançamento */
  const pair = (a.year || 0) <= (r.b.year || 0) ? [a, r.b] : [r.b, a];
  return { pair, why };
}
const hmTxt = r => r ? `${Math.floor(r / 60)}h${String(r % 60).padStart(2, "0")}` : null;
function duoDecorate(duo) {
  const res = document.querySelector(".rs.done .rs-res"); if (!res || !duo) return;
  const [a, b] = duo.pair; res.classList.add("rs-duo-on");
  const st = res.querySelector(".rs-stamp"); if (st) st.textContent = "Sessão dupla";
  const mk = (m, n) => { const tk = ticketView(m); tk.removeAttribute("id"); tk.querySelector("#d-title")?.removeAttribute("id"); return el("div", { class: "rs-slot" }, el("div", { class: "rs-n", text: n }), tk); };
  const old = res.querySelector(".ticket"); if (old) old.remove();
  const tot = (a.runtime || 0) + (b.runtime || 0);
  res.querySelector(".rs-stamp").after(
    el("p", { class: "rs-why", text: duo.why }),
    el("div", { class: "rs-duo" }, mk(a, "Primeiro"), el("div", { class: "rs-plus", "aria-hidden": "true", text: "+" }), mk(b, "Depois")),
    a.runtime && b.runtime ? el("p", { class: "rs-tot", text: `${hmTxt(tot)} de sessão, sem contar o intervalo` }) : null);
  /* encaixa as duas fichas na tela: mede pelo layout (offsetTop), que não sofre com a animação de giro */
  setTimeout(() => requestAnimationFrame(() => {
    const rs = res.closest(".rs"); if (!rs) return; res.dataset.fit = "1"; res.style.zoom = "";
    const ks = [...res.children]; const last = ks[ks.length - 1];
    const need = last.offsetTop + last.offsetHeight - ks[0].offsetTop + 24;
    const max = matchMedia("(min-width:1100px)").matches ? 1.35 : 1;
    const z = Math.max(.5, Math.min(max, (rs.clientHeight - 80) / need, rs.clientWidth * .96 / res.offsetWidth));
    res.style.zoom = z.toFixed(3);
  }), 80);
  const acts = res.querySelector(".rs-acts");
  if (acts) { const see = [...acts.querySelectorAll("button")].find(x => x.textContent === "Ver ficha"); if (see) { see.textContent = `Ficha de ${displayTitle(a).slice(0, 18)}`; see.onclick = null; see.addEventListener("click", () => { document.querySelector(".rs")?.remove(); openDetail(a.id); }); }
    acts.append(el("button", { class: "btn ghost", text: `Ficha de ${displayTitle(b).slice(0, 18)}`, onclick: () => { document.querySelector(".rs")?.remove(); openDetail(b.id); } })); }
}
document.head.append(el("style", { text: `
.rs-res.rs-duo-on{width:min(940px,96vw)}.rs-duo-on .rs-acts{flex-wrap:wrap;justify-content:center}.rs-duo-on .rs-acts .btn{padding:.55rem .9rem}
.rs-why{margin:-.4rem 0 .9rem;color:#F1E8D8;font:600 1.05rem/1.3 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-align:center;animation:rsFade .4s .6s both}
.rs-duo{display:flex;align-items:stretch;gap:.8rem;width:100%}.rs-slot .ticket{flex:1}.rs-plus{align-self:center}
.rs-slot{flex:1;min-width:0;display:flex;flex-direction:column;gap:.35rem}
.rs-slot:nth-child(3) .ticket{animation-delay:.25s}
.rs-n{font:700 .8rem "Barlow Condensed",sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#EBA840;text-align:center}
.rs-plus{flex:none;font:700 2.2rem "Barlow Condensed",sans-serif;color:#EBA840;animation:rsFade .4s .7s both}
.rs-tot{margin:.8rem 0 0;color:#C9BCA6;font-size:.9rem;animation:rsFade .4s .9s both}
@media (max-width:700px){.rs-duo{flex-direction:column;gap:.3rem}.rs-plus{font-size:1.6rem;line-height:1}}
.roll-duo{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}.roll-duo .ticket{margin:0}
@media (max-width:560px){.roll-duo{grid-template-columns:1fr}}
` }));

/* ================= LINHA DO TEMPO DA COLEÇÃO ================= */

function timelineData() {
  const all = [...S.movies.values()];
  const dated = all.map(m => [m, arrivedAt(m)]).filter(([, t]) => t > 0).sort((x, y) => x[1] - y[1]);
  const undated = all.filter(m => !(arrivedAt(m) > 0)).sort(byTitle);
  if (!dated.length) return { dated, undated, months: [] };
  const d0 = new Date(dated[0][1]), now = new Date();
  const months = []; let y = d0.getFullYear(), mo = d0.getMonth();
  while (y < now.getFullYear() || (y === now.getFullYear() && mo <= now.getMonth())) { months.push({ y, mo, items: [] }); mo++; if (mo > 11) { mo = 0; y++; } }
  const idx = (yy, mm) => (yy - d0.getFullYear()) * 12 + mm - d0.getMonth();
  for (const [m, t] of dated) { const d = new Date(t); const k = idx(d.getFullYear(), d.getMonth()); if (months[k]) months[k].items.push(m); }
  return { dated, undated, months };
}
function tlDesc(T, n, best) {
  if (n < 5) return "Anote a data de compra nas cópias (Editar cópia) para ver a estante crescendo mês a mês. Filmes vindos do Letterboxd usam a data de lá.";
  let t = fmtN(n) + " filmes com data de chegada, de " + MES[T.months[0].mo] + " " + T.months[0].y + " até hoje.";
  if (best) t += " Mês mais movimentado: " + MES[best.mo] + " " + best.y + ", com " + best.items.length + ".";
  if (T.undated.length) t += " " + fmtN(T.undated.length) + " sem data aparecem como \u201cjá estavam lá\u201d.";
  return t;
}
function timelineCard() {
  const T = timelineData(); const n = T.dated.length;
  const c = el("div", { class: "card tl-card" });
  const best = T.months.reduce((b, x) => x.items.length > (b?.items.length || 0) ? x : b, null);
  c.append(el("h3", { text: "Linha do tempo da coleção" }),
    el("p", { class: "small muted", style: "margin:.2rem 0 .7rem", text: tlDesc(T, n, best) }),
    el("button", { class: "btn", text: "Assistir à linha do tempo", disabled: n < 5, onclick: openTimeline }));
  return c;
}
function openTimeline() {
  const T = timelineData(); if (!T.months.length) return;
  document.querySelector(".tl")?.remove();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lab = el("div", { class: "tl-when" }), cnt = el("div", { class: "tl-cnt" }), news = el("div", { class: "tl-news" });
  const wall = el("div", { class: "tl-wall" });
  const range = el("input", { type: "range", min: "0", max: String(T.months.length - 1), value: "0", "aria-label": "Mês" });
  const play = el("button", { class: "btn tl-play", text: "Pausar" });
  const speed = el("button", { class: "btn ghost small tl-speed", text: "1×" });
  const close = () => { stop(); ov.remove(); document.removeEventListener("keydown", esc, true); };
  const esc = e => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); } else if (e.key === " ") { e.preventDefault(); toggle(); } };
  const ov = el("div", { class: "tl", role: "dialog", "aria-modal": "true", "aria-label": "Linha do tempo da coleção" },
    el("button", { class: "rs-x", text: "Fechar", onclick: close }),
    el("div", { class: "tl-head" }, lab, cnt), wall, news,
    el("div", { class: "tl-ctl" }, play, range, speed));
  document.body.append(ov); document.addEventListener("keydown", esc, true);
  /* tamanho das lombadas para a coleção inteira caber na tela */
  const N = T.dated.length + T.undated.length;
  const fit = () => { const W = wall.clientWidth, H = wall.clientHeight; let w = Math.sqrt(W * H / (N * 4.6 * 1.6)); w = Math.max(3, Math.min(14, w)); wall.style.setProperty("--w", w.toFixed(1) + "px"); wall.style.setProperty("--h", (w * 4.6).toFixed(1) + "px"); };
  requestAnimationFrame(fit); addEventListener("resize", fit);
  const sp = (m, cls) => el("i", { class: `tl-sp ${fcls(topFmt(m))} ${cls || ""}`, title: displayTitle(m) });
  const base = T.undated.map(m => sp(m, "old"));
  const byMonth = T.months.map(x => x.items.map(m => sp(m)));
  let shown = -1, i = 0, timer = null, mult = 1, lit = [];
  const render = k => {
    lit.forEach(x => x.classList.remove("in")); lit = byMonth[k] || [];
    /* mostra até o mês k (anda para frente ou volta) */
    if (k < shown) { wall.replaceChildren(...base); for (let j = 0; j <= k; j++) wall.append(...byMonth[j]); byMonth.slice(0, k + 1).flat().forEach(s => s.classList.remove("in")); }
    else { if (shown < 0) wall.append(...base); for (let j = shown + 1; j <= k; j++) { byMonth[j].forEach((s, n) => { s.classList.remove("in"); if (!reduce && j === k) { s.style.animationDelay = `${Math.min(n * 18, 500)}ms`; void s.offsetWidth; s.classList.add("in"); } }); wall.append(...byMonth[j]); } }
    shown = k; range.value = String(k);
    const M = T.months[k]; const total = T.undated.length + T.months.slice(0, k + 1).reduce((s, x) => s + x.items.length, 0);
    lab.textContent = `${MES[M.mo]} ${M.y}`;
    cnt.textContent = `${fmtN(total)} filmes${M.items.length ? ` · +${M.items.length} neste mês` : ""}`;
    news.replaceChildren(...M.items.slice(0, 4).map(m => el("span", { text: displayTitle(m) })), M.items.length > 4 ? el("span", { class: "more", text: `e mais ${M.items.length - 4}` }) : null);
    news.classList.toggle("quiet", !M.items.length);
    if (k === T.months.length - 1) finish();
  };
  const finish = () => {
    stop(); play.textContent = "Ver de novo";
    const best = T.months.reduce((b, x) => x.items.length > (b?.items.length || 0) ? x : b, null);
    const yrs = {}; T.months.forEach(x => yrs[x.y] = (yrs[x.y] || 0) + x.items.length); const by = Object.entries(yrs).sort((a, b) => b[1] - a[1])[0];
    const per = T.dated.length / Math.max(1, T.months.length);
    news.classList.remove("quiet");
    news.replaceChildren(el("span", { class: "sum", text: `Mês recorde: ${MES[best.mo]} ${best.y} (${best.items.length})` }), el("span", { class: "sum", text: `Ano mais forte: ${by[0]} (${by[1]})` }), el("span", { class: "sum", text: `Ritmo: ${per.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} por mês` }));
  };
  const step = () => { if (i >= T.months.length) { stop(); return; } render(i++); timer = setTimeout(step, (T.months[i - 1]?.items.length ? 520 : 140) / mult); };
  const stop = () => { clearTimeout(timer); timer = null; };
  const toggle = () => { if (timer) { stop(); play.textContent = "Continuar"; } else { if (i >= T.months.length) { i = 0; shown = 9e9; } play.textContent = "Pausar"; step(); } };
  play.addEventListener("click", toggle);
  speed.addEventListener("click", () => { mult = mult === 1 ? 2.5 : mult === 2.5 ? 6 : 1; speed.textContent = mult === 1 ? "1×" : mult === 2.5 ? "2×" : "5×"; });
  range.addEventListener("input", () => { stop(); play.textContent = "Continuar"; i = +range.value; render(i); i++; });
  if (reduce) { i = T.months.length - 1; render(i); i++; } else setTimeout(step, 400);
}
document.head.append(el("style", { text: `
.tl{position:fixed;inset:0;z-index:90;background:radial-gradient(ellipse at 50% 30%,#251c13 0,#0c0907 75%);color:#F1E8D8;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 3.2rem) 1rem calc(env(safe-area-inset-bottom,0px) + 1rem);animation:rsIn .3s ease both}
.tl-head{display:flex;align-items:baseline;justify-content:space-between;gap:1rem;flex-wrap:wrap;margin-bottom:.6rem}
.tl-when{font:700 clamp(2.2rem,8vw,4.2rem)/1 "Barlow Condensed",sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#EBA840;font-variant-numeric:tabular-nums}
.tl-cnt{font:600 1.1rem "Barlow Condensed",sans-serif;letter-spacing:.06em;color:#C9BCA6}
.tl-wall{flex:1;min-height:0;display:flex;flex-wrap:wrap;align-content:flex-end;gap:calc(var(--h,40px) * .3) 0;overflow:hidden;padding-bottom:4px}
.tl-sp{flex:none;width:var(--w,8px);height:var(--h,40px);margin-right:2px;border-radius:1px 1px 0 0;background:#4E4236;box-shadow:0 4px 0 0 #8A6440,2px 4px 0 0 #8A6440}
.tl-sp.f-bd{background:#4A7DB0}.tl-sp.f-dvd{background:#A8987F}.tl-sp.f-vhs{background:#C0614F}
.tl-sp.f-uhd{background:linear-gradient(#0E0B08 0 22%,#EBA840 22% 30%,#0E0B08 30%)}
.tl-sp.old{opacity:.4}
.tl-sp.in{animation:tlIn .55s cubic-bezier(.2,1.4,.4,1) both;box-shadow:0 4px 0 0 #8A6440,2px 4px 0 0 #8A6440,0 0 12px 2px rgba(242,185,52,.6)}
@keyframes tlIn{0%{transform:translateY(-120%);opacity:0}100%{transform:none;opacity:1}}
.tl-news{min-height:2.4rem;display:flex;flex-wrap:wrap;gap:.35rem;margin:.8rem 0;transition:opacity .3s}
.tl-news.quiet{opacity:.3}
.tl-news span{background:#241D16;border:1px solid #3D3328;border-radius:999px;padding:.2rem .7rem;font-size:.88rem;animation:rsFade .35s both}
.tl-news span.more{background:none;border-color:transparent;color:#C9BCA6}
.tl-news span.sum{background:#EBA840;color:#1b140d;border-color:#EBA840;font-weight:600}
.tl-ctl{display:flex;align-items:center;gap:.6rem}
.tl-ctl input{flex:1;accent-color:#EBA840;min-height:auto;padding:0;background:none;border:0}
.tl-play{min-width:7.5rem}.tl-speed{color:#F1E8D8;border-color:#3D3328}
@media (prefers-reduced-motion:reduce){.tl,.tl *{animation:none!important}}
` }));
(() => {
  const r = renderStats;
  renderStats = function () {
    r(); const box = $("#stats"); if (!S.movies.size) return;
    const c = timelineCard(); const grow = [...box.querySelectorAll(":scope > .card")].find(x => x.querySelector(".grow-c"));
    grow ? grow.after(c) : box.append(c);
  };
})();

/* ================= MODO LOJA ================= */
let lojaLock = null;
function openLoja() {
  document.querySelector(".loja")?.remove();
  const q = el("input", { type: "search", placeholder: "Título do filme na prateleira", "aria-label": "Conferir um filme", autocomplete: "off", enterkeyhint: "search" });
  const out = el("div", { class: "lj-out", "aria-live": "polite" });
  const file = el("input", { type: "file", accept: "image/*", capture: "environment", class: "hidden" });
  const photo = el("button", { class: "btn lj-cam", onclick: () => file.click() }, el("b", { text: "Fotografar a caixa" }), el("small", { text: S.sample && S.imgOK ? "Frente, verso ou código de barras" : "Lê o código de barras" }));
  const close = () => { ov.remove(); document.body.classList.remove("ov-open"); document.removeEventListener("keydown", esc, true); try { lojaLock?.release(); } catch (e) {} lojaLock = null; };
  const esc = e => { if (e.key === "Escape" && !$("#sheet.on")) { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  const ov = el("div", { class: "loja", role: "dialog", "aria-modal": "true", "aria-label": "Modo loja" },
    el("div", { class: "lj-top" }, el("div", {}, el("b", { text: "Modo loja" }), el("small", { text: `Conferindo contra ${fmtN(S.movies.size)} filmes e ${fmtN(S.wish.size)} desejos` })), el("button", { class: "btn ghost small", text: "Fechar", onclick: close })),
    q, photo, file, out);
  document.body.append(ov); document.body.classList.add("ov-open"); document.addEventListener("keydown", esc, true);
  try { navigator.wakeLock?.request("screen").then(l => lojaLock = l).catch(() => {}); } catch (e) {}
  if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => q.focus(), 60);

  const fmtChips = (m, onPick) => el("div", { class: "lj-fmt" }, el("span", { class: "small muted", text: "Esta caixa é:" }), ...FORMATS.filter(f => f !== "Steelbook").map(f => el("button", { class: "chip", text: f, onclick: ev => { ev.currentTarget.parentNode.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(c === ev.currentTarget))); onPick(f); } })));
  const verdictOwned = (m, f) => {
    const have = m.formats || []; const top = Math.max(0, ...have.map(h => RANK[h] ?? 0));
    const w = findWish(m.title, m.year);
    if (w && f && w.f === f) return ["up", `É o upgrade que está nos seus desejos.${w.price ? ` Preço-alvo: ${money(w.price)}.` : ""}`];
    if (!f) return ["warn", null];
    if (have.includes(f)) return ["warn", `Você já tem em ${f}. Não precisa.`];
    if ((RANK[f] ?? 0) > top) return ["up", `Seria upgrade: hoje você tem em ${have.join(" e ")}.`];
    return ["warn", `Seria outra cópia, num formato abaixo do que você tem (${have.join(" e ")}).`];
  };
  const ownedCard = (m, f0) => {
    const cps = copiesOf(m); const line = el("p", { class: "lj-v" });
    const card = el("div", { class: "card verdict lj-card v-warn" },
      el("div", { class: "lj-big", text: "Você já tem" }),
      el("button", { class: "lj-t linkish", text: `${displayTitle(m)}${m.year ? ` (${m.year})` : ""}`, onclick: () => openDetail(m.id) }),
      el("div", { class: "small muted", text: cps.map(c => [c.f, c.ed && c.ed !== "Padrão" ? c.ed : null, c.loan ? `emprestado a ${c.loan.to}` : null, c.loc || null].filter(Boolean).join(", ")).join(" · ") }),
      line, fmtChips(m, f => set(f)));
    const set = f => { const [tone, txt] = verdictOwned(m, f); card.className = "card verdict lj-card v-" + tone; card.querySelector(".lj-big").textContent = tone === "up" ? "Pode valer a pena" : "Você já tem"; line.textContent = txt || ""; navigator.vibrate && navigator.vibrate(tone === "up" ? [10, 40, 10] : 25); };
    if (f0) { set(f0); card.querySelectorAll(".lj-fmt .chip").forEach(c => c.setAttribute("aria-pressed", String(c.textContent === f0))); }
    return card;
  };
  const wishCard = (w, f) => el("div", { class: "card verdict lj-card v-up" },
    el("div", { class: "lj-big", text: "Está nos seus desejos" }),
    el("div", { class: "lj-t", text: `${displayTitle(w)}${w.year ? ` (${w.year})` : ""}` }),
    el("p", { class: "lj-v", text: [w.f ? `Você quer em ${w.f}${f && f !== w.f ? `; esta caixa é ${f}` : ""}.` : "Qualquer formato serve.", w.price ? `Preço-alvo: ${money(w.price)}.` : null, w.prio === "Alta" ? "Prioridade alta." : null].filter(Boolean).join(" ") }),
    el("div", { class: "row" }, el("button", { class: "btn small", text: "Comprei, registrar", onclick: () => bought({ title: w.title, titlePt: w.titlePt, year: w.year, director: w.director, genres: w.genres, format: f || w.f }) })));
  const newCard = (x, f) => {
    const add = el("button", { class: "btn ghost small", text: "Guardar nos desejos", onclick: async () => { add.disabled = true; const ok = await addWish({ title: x.title, titlePt: x.titlePt || null, year: +x.year || null, director: x.director || null, genres: x.genres || [], f: f || null, src: "loja" }); add.textContent = ok ? "Guardado" : "Guardar nos desejos"; add.disabled = !!ok; } });
    return el("div", { class: "card verdict lj-card v-ok" },
      el("div", { class: "lj-big", text: "Você não tem" }),
      el("div", { class: "lj-t", text: `${x.titlePt && norm(x.titlePt) !== norm(x.title) ? `${x.titlePt} (${x.title})` : x.title}${x.year ? ` (${x.year})` : ""}` }),
      x.director || f ? el("div", { class: "small muted", text: [x.director, f].filter(Boolean).join(", ") }) : null,
      el("div", { class: "row", style: "margin-top:.5rem" }, el("button", { class: "btn small", text: "Comprei, registrar", onclick: () => bought({ ...x, format: f }) }), add));
  };
  const bought = x => { close(); if (location.hash !== "#adicionar") location.hash = "#adicionar"; setTimeout(() => showCheck([x]), 320); };
  const cardFor = (x, f) => {
    const ex = findExisting(x.title, +x.year || null) || (x.titlePt ? findExisting(x.titlePt, +x.year || null) : null);
    if (ex) return ownedCard(ex, f);
    const w = findWish(x.title, +x.year || null) || (x.titlePt ? findWish(x.titlePt, +x.year || null) : null);
    return w ? wishCard(w, f) : newCard(x, f);
  };
  const idle = () => {
    const ws = wishSorted().slice(0, 10);
    out.replaceChildren(ws.length ? el("div", { class: "card lj-list" }, el("h3", { text: "Procure por estes" }), el("p", { class: "small muted", style: "margin:.1rem 0 .4rem", text: "Seus desejos, prioridade alta primeiro." }),
      el("ul", { class: "list" }, ws.map(w => el("li", {}, el("div", { class: "item" }, el("div", { class: "grow" }, el("div", { class: "t", text: displayTitle(w) }), el("div", { class: "s", text: [w.year, w.f || "qualquer formato", w.prio === "Alta" ? "prioridade alta" : null].filter(Boolean).join(" · ") })), w.price ? el("b", { class: "lj-price", text: `até ${money(w.price)}` }) : null))))) : el("p", { class: "small muted", text: "Digite o título que você está vendo na prateleira, ou fotografe a caixa." }));
  };
  const search = () => {
    const v = norm(q.value).trim(); if (!v) { idle(); return; }
    const words = v.split(/\s+/);
    const hit = m => { const t = [m.title, m.titlePt].map(norm).join(" | "); return words.every(w => t.includes(w)); };
    const score = m => [m.title, m.titlePt].some(t => norm(t).startsWith(v)) ? 0 : 1;
    const ms = [...S.movies.values()].filter(hit).sort((a, b) => score(a) - score(b) || byTitle(a, b)).slice(0, 5);
    const ws = [...S.wish.values()].filter(hit).filter(w => !ms.some(m => findExisting(w.title, w.year) === m)).slice(0, 4);
    const cards = [...ms.map(m => ownedCard(m)), ...ws.map(w => wishCard(w))];
    if (!cards.length) { const yr = (q.value.match(/\b(19|20)\d{2}\b/) || [])[0]; cards.push(newCard({ title: q.value.replace(/\b(19|20)\d{2}\b/, "").trim(), year: yr ? +yr : null })); }
    out.replaceChildren(...cards);
  };
  let qT; q.addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(search, 120); });
  file.addEventListener("change", async () => {
    const f = file.files[0]; file.value = ""; if (!f) return;
    out.replaceChildren(el("div", { class: "card lj-busy" }, el("div", { class: "spinner", "aria-hidden": "true" }), el("span", { text: "Lendo a caixa…" })));
    let code = null; try { code = await detectBarcode(f); } catch (e) {}
    const hit = code && findByEan(code);
    if (hit) { out.replaceChildren(ownedCard(hit.m, hit.f)); return; }
    if (!S.sample || !S.imgOK) { out.replaceChildren(el("p", { class: "small", text: code ? `Li o código ${code}, mas ele não está na sua coleção. Digite o título acima para conferir.` : "Não consegui ler o código. Digite o título acima." })); return; }
    try {
      const r = await S.sample.json(
        `A foto foi tirada numa loja e mostra uma caixa de filme em mídia física (frente, lombada ou verso). Identifique o filme. ${code ? `O código de barras lido é ${code}. ` : ""}` +
        `Pistas de formato: caixa azul ou logo Blu-ray Disc = "Blu-ray"; caixa preta com faixa "4K Ultra HD" = "4K UHD"; logo DVD Video = "DVD"; fita = "VHS". Não invente: se não der para ler, devolva movies vazio.\n` +
        `Responda só com JSON: {"barcode": dígitos ou null, "movies":[{${ITEM_SCHEMA}; "format": "VHS" | "DVD" | "Blu-ray" | "4K UHD" | null}]}`, { images: f });
      if (!code && /^\d{8,14}$/.test(String(r?.barcode || ""))) { const h2 = findByEan(String(r.barcode)); if (h2) { out.replaceChildren(ownedCard(h2.m, h2.f)); return; } }
      const list = (Array.isArray(r?.movies) ? r.movies : []).filter(x => x && x.title).slice(0, 4);
      if (!list.length) { out.replaceChildren(el("p", { class: "small", text: "Não reconheci o filme. Tente mais de perto, sem reflexo, ou digite o título." })); return; }
      out.replaceChildren(...list.map(x => cardFor({ ...x, ean: code || x.ean || null }, FORMATS.includes(x.format) ? x.format : null)));
    } catch (e) { out.replaceChildren(el("p", { class: "small", text: sampleMsg(e?.code) })); }
  });
  idle();
}
document.head.append(el("style", { text: `
.loja{position:fixed;inset:0;z-index:29;background:var(--bg);overflow:auto;padding:calc(env(safe-area-inset-top,0px) + .8rem) 1rem calc(env(safe-area-inset-bottom,0px) + 2rem);display:flex;flex-direction:column;gap:.7rem;animation:ljIn .28s cubic-bezier(.22,1,.36,1) both}
@keyframes ljIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.loja>*{width:100%;max-width:640px;margin-left:auto;margin-right:auto}
.lj-top{display:flex;justify-content:space-between;align-items:center;gap:1rem}
.lj-top b{display:block;font:700 1.6rem "Barlow Condensed",sans-serif}.lj-top small{color:var(--ink-2)}
.loja input[type=search]{font-size:1.15rem;min-height:54px}
.lj-cam{display:flex;flex-direction:column;align-items:center;gap:.1rem;padding:.9rem;border-radius:14px}
.lj-cam small{opacity:.8;font-weight:400}
.lj-out{display:flex;flex-direction:column;gap:.6rem}
.lj-card{margin:0;animation:ljIn .25s both}
.lj-big{font:700 1.7rem/1.05 "Barlow Condensed",sans-serif;letter-spacing:.01em}
.lj-card.v-warn .lj-big{color:var(--warn)}.lj-card.v-ok .lj-big{color:var(--ok)}.lj-card.v-up .lj-big{color:var(--action)}
.lj-t{display:block;font-weight:600;font-size:1.05rem;margin:.2rem 0;text-align:left;padding:0;color:var(--ink)}
.lj-v{margin:.35rem 0;font-size:1.02rem}.lj-v:empty{display:none}
.lj-fmt{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin-top:.4rem}
.lj-busy{display:flex;align-items:center;gap:.7rem}
.lj-list{margin:0}.lj-list .item{cursor:default}.lj-price{white-space:nowrap;color:var(--action)}
.tools2 #btn-loja{margin-left:auto}
` }));
(() => {
  const sel = $("#btn-select"); if (!sel) return;
  const b = el("button", { id: "btn-loja", class: "chip", text: "Modo loja", title: "Conferir antes de comprar (L)", onclick: openLoja });
  sel.before(b);
  document.addEventListener("keydown", e => { if ((e.key === "l" || e.key === "L") && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea|select/i.test(document.activeElement?.tagName || "") && !document.querySelector(".loja, .rs, .tl, #sheet.on")) { e.preventDefault(); openLoja(); } });
})();
