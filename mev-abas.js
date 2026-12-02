/* Minha Estante Virtual
   Abas: fila da semana e estante por local na Estante; investimento e retrospectiva nos Números;
   compartilhar, relatório, base colaborativa e "Já tive" nos Dados; campos personalizados nas Configurações. */

/* baixar um arquivo, com ou sem o recurso de downloads do Claude */
async function simDownload(name, data, mime, label) {
  if (S.downloads) {
    try { await S.downloads.save({ filename: name, data }); toast(label); return; }
    catch (e) { if (["declined", "rate_limited"].includes(e?.code)) { if (e.code === "rate_limited") toast("Já tem um arquivo esperando confirmação."); return; } }
  }
  try {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); toast(label);
  } catch (e) { if (typeof data === "string") saveFile(name, data, label); else toast("Este navegador não deixou baixar o arquivo."); }
}

/* ================= ESTANTE: fila da semana e estante por local ================= */
const isoWeek = () => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return d.getFullYear() + "-S" + (1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7)); };
function queueCands() {
  return [...S.movies.values()].filter(m => !m.watched && m.kind !== "serie" && copiesOf(m).some(c => !c.loan && c.status !== "pre")).sort((a, b) => arrivedAt(a) - arrivedAt(b));
}
function queueIds() {
  let q = simGet("mev.queue", null) || simGet("sim.queue", null); const wk = isoWeek();
  const ok = id => { const m = S.movies.get(id); return m && !m.watched; };
  if (!q || q.wk !== wk) q = { wk, ids: [], done: [] };
  /* visto desmarcado (engano ou "Desfazer") volta para a fila */
  const back = (q.done || []).filter(id => { const m = S.movies.get(id); return m && !m.watched; });
  const done = (q.done || []).filter(id => { const m = S.movies.get(id); return m && m.watched; });
  q.ids = [...new Set([...back, ...q.ids.filter(ok)])].slice(0, Math.max(0, 5 - done.length));
  if (q.ids.length + done.length < 5) {
    const used = new Set(q.ids.map(id => (S.movies.get(id).genres || [])[0]));
    const cands = queueCands().filter(m => !q.ids.includes(m.id) && !done.includes(m.id));
    for (const pass of [1, 2]) for (const m of cands) { if (q.ids.length + done.length >= 5) break; const g = (m.genres || [])[0]; if (q.ids.includes(m.id)) continue; if (pass === 1 && used.has(g)) continue; q.ids.push(m.id); used.add(g); }
  }
  q.done = done; simSet("mev.queue", q); return q;
}
function renderQueue() {
  let card = $("#queue"); const roll = $("#btn-roll"); if (!roll) return;
  if (!card) { card = el("details", { id: "queue", class: "card queue", open: true }); roll.after(card); }
  if (!S.movies.size) { card.classList.add("hidden"); return; } card.classList.remove("hidden");
  const q = queueIds(); const ms = q.ids.map(id => S.movies.get(id)).filter(Boolean); const done = q.done.map(id => S.movies.get(id)).filter(Boolean);
  const yrs = m => { const t = arrivedAt(m); if (!t) return null; const d = daysSince(isoLocal(t)); return d > 730 ? `há ${Math.floor(d / 365)} anos na estante` : d > 60 ? `há ${Math.floor(d / 30)} meses na estante` : "chegou faz pouco"; };
  const hm = r => r ? `${Math.floor(r / 60)}h${String(r % 60).padStart(2, "0")}` : null;
  const swap = id => { const q2 = simGet("mev.queue", q); const c = queueCands().find(m => !q2.ids.includes(m.id) && !(q2.done || []).includes(m.id) && !(q2.skip || []).includes(m.id)); q2.skip = [...(q2.skip || []), id]; q2.ids = q2.ids.map(x => x === id ? (c ? c.id : x) : x); simSet("mev.queue", q2); renderQueue(); };
  const seen = async id => { const q2 = simGet("mev.queue", q); q2.ids = q2.ids.filter(x => x !== id); q2.done = [...(q2.done || []), id]; simSet("mev.queue", q2); await toggleWatched(id); };
  card.replaceChildren(...[el("summary", {}, el("span", {}, el("b", { text: "Fila da semana" }), el("small", { class: "muted", text: done.length ? ` · ${done.length} de ${done.length + ms.length} vistos` : " · parados há mais tempo" }))),
    el("ul", { class: "list" }, ms.map(m => el("li", { class: "q-row" },
      el("button", { class: "item", onclick: () => openDetail(m.id) }, poster(m, "mini"), el("div", { class: "grow" }, el("div", { class: "t", text: displayTitle(m) }), el("div", { class: "s", text: [m.year, hm(m.runtime), (m.genres || [])[0], yrs(m)].filter(Boolean).join(" · ") }))),
      el("button", { class: "btn small", text: "Vi", "aria-label": `Marcar ${displayTitle(m)} como visto`, onclick: () => seen(m.id) }),
      el("button", { class: "btn ghost small", text: "Trocar", "aria-label": `Trocar ${displayTitle(m)} por outro`, onclick: () => swap(m.id) })))),
    done.length ? el("p", { class: "small have", style: "margin:.5rem 0 0", text: "Vistos nesta semana: " + done.map(displayTitle).join(", ") }) : null,
    !ms.length ? el("p", { class: "small muted", style: "margin:.5rem 0 0", text: "Fila da semana cumprida. Segunda-feira vem outra." }) : null].filter(x => x != null && x !== false));
}
function renderMapBtn() {
  let b = $("#btn-map"); const after = $("#btn-shelf"); if (!after) return;
  if (!b) { b = el("button", { id: "btn-map", class: "btn ghost wide", style: "margin:-.4rem 0 .8rem", text: "Estante por local", onclick: () => openShelfMap() }); after.after(b); }
  b.classList.toggle("hidden", ![...S.movies.values()].some(m => copiesOf(m).some(c => c.loc)));
}
const renderShelf0 = renderShelf;
renderShelf = function () { renderShelf0(); renderQueue(); renderMapBtn(); };

/* quando o filme chegou: data de compra mais antiga das cópias; sem ela, a data em que entrou no app (se não veio de importação) */
function arrivedAt(m) {
  const buys = copiesOf(m).map(c => c.buy).filter(Boolean).map(d => Date.parse(d + "T12:00:00")).filter(n => !isNaN(n));
  if (buys.length) return Math.min(...buys);
  if (m.lbDate) return Date.parse(m.lbDate + "T12:00:00") || 0;
  if (!m.addedAt) return 0;
  /* dia em que entraram muitos filmes de uma vez = importação, não chegada real */
  const day = isoLocal(m.addedAt);
  if (!arrivedAt._c || arrivedAt._n !== S.movies.size) { arrivedAt._c = new Map(); arrivedAt._n = S.movies.size; for (const x of S.movies.values()) if (x.addedAt) { const k = isoLocal(x.addedAt); arrivedAt._c.set(k, (arrivedAt._c.get(k) || 0) + 1); } }
  return (arrivedAt._c.get(day) || 0) > 15 ? 0 : m.addedAt;
}
const locSort = (a, b) => a.localeCompare(b, "pt-BR", { numeric: true });
function openShelfMap(hlId) {
  let ov = $("#shelf-map");
  if (!ov) { ov = el("div", { id: "shelf-map", class: "shelf-ov", role: "dialog", "aria-modal": "true", "aria-label": "Estante por local" }); document.body.append(ov); }
  const groups = new Map();
  for (const m of [...S.movies.values()].sort(byTitle)) for (const c of copiesOf(m)) { const k = c.status === "pre" ? "Pré-venda (ainda não chegou)" : c.loan ? "Emprestados" : c.loc || "Sem local anotado"; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([m, c]); }
  const keys = [...groups.keys()].sort((a, b) => { const r = x => x.startsWith("Sem local") ? 3 : x === "Emprestados" ? 2 : x.startsWith("Pré-venda") ? 1 : 0; return r(a) - r(b) || locSort(a, b); });
  const q = el("input", { type: "search", placeholder: "Onde está… (título)", "aria-label": "Procurar onde está um filme", autocomplete: "off" });
  const info = el("p", { class: "small", style: "min-height:1.4em;margin:.4rem 0 .8rem" });
  const body = el("div");
  let lastShelf = "";
  for (const k of keys) {
    const top = shelfOf(k); if (top !== lastShelf) { body.append(el("h2", { style: "margin:1.2rem 0 .3rem", text: top })); lastShelf = top; }
    const sh = el("div", { class: "shelf shelf-full", style: "margin-bottom:.4rem" });
    groups.get(k).forEach(([m, c], i) => sh.append(spineEl(m, c, i)));
    body.append(el("div", { class: "map-g" }, el("div", { class: "row", style: "justify-content:space-between" }, el("b", { text: k.includes(" · ") ? k.split(" · ").slice(1).join(" · ") : k }), el("small", { class: "muted", text: `${groups.get(k).length} ${groups.get(k).length === 1 ? "volume" : "volumes"}` })), sh));
    bindTip(sh);
  }
  const hl = ids => {
    body.querySelectorAll(".spine.hit").forEach(s => s.classList.remove("hit"));
    if (!ids || !ids.size) { info.textContent = ""; return; }
    const sps = [...body.querySelectorAll(".spine")].filter(s => ids.has(s.dataset.id)); sps.forEach(s => s.classList.add("hit"));
    if (!sps.length) { info.textContent = "Não achei na estante."; return; }
    const m = S.movies.get(sps[0].dataset.id); const where = [...new Set(sps.map(s => s.dataset.loc || "sem local"))];
    info.textContent = ids.size === 1 ? `${displayTitle(m)}: ${where.join(" e ")}` : `${fmtN(ids.size)} filmes acesos em ${where.length} ${where.length === 1 ? "lugar" : "lugares"}`;
    const ov2 = $("#shelf-map"), r = sps[0].getBoundingClientRect(); ov2.scrollTo({ top: ov2.scrollTop + r.top - innerHeight / 2, behavior: "auto" });
  };
  let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { const n = norm(q.value); if (n.length < 2) { hl(null); return; } hl(new Set([...S.movies.values()].filter(m => norm(m.title).includes(n) || norm(m.titlePt).includes(n)).slice(0, 40).map(m => m.id))); }, 200); });
  ov.replaceChildren(el("div", { class: "ov-in" },
    el("div", { class: "ov-head map-head" }, el("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, el("h2", { text: "Estante por local" }), el("button", { class: "btn ghost small", text: "Fechar", onclick: closeShelfMap })), q, info),
    el("p", { class: "small muted", text: "As lombadas na ordem em que estão guardadas. Procure um filme e ele acende onde está; toque numa lombada para abrir a ficha." }), body));
  ov.scrollTop = 0; ov.classList.add("on"); document.body.classList.add("ov-open");
  if (hlId) setTimeout(() => hl(new Set([hlId])), 120); else setTimeout(() => q.focus(), 200);
}
function closeShelfMap() { $("#shelf-map")?.classList.remove("on"); if (!$("#shelf-ov.on")) document.body.classList.remove("ov-open"); }
addEventListener("hashchange", closeShelfMap);
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#shelf-map.on") && !$("#sheet.on")) closeShelfMap(); }, true);
document.head.append(el("style", { text: `
.queue summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center}.queue summary::-webkit-details-marker{display:none}
.queue summary b{font-family:"Barlow Condensed",sans-serif;font-size:1.25rem;font-weight:600}
.q-row{display:flex;align-items:center;gap:.35rem;border-bottom:1px solid var(--line)}.q-row:last-child{border-bottom:0}
@media (max-width:560px){.q-row .btn{min-height:36px;padding:.3rem .65rem;font-size:.88rem;border-radius:10px}.q-row .item .s{font-size:.82rem}}.q-row .item{flex:1;min-width:0;border-bottom:0}
.map-g{margin-bottom:.6rem}.map-head{display:block!important;border-bottom:1px solid var(--line)}.map-head input{margin-top:.5rem}
` }));

function myOffers() { return [...S.movies.values()].flatMap(m => copiesOf(m).filter(c => c.swap).map(c => ({ m, c }))); }

/* ================= NÚMEROS: investimento, locais, empréstimos e retrospectiva ================= */
function moneyCard(title, rows, opt = {}) {
  if (!rows.length) return null;
  const max = Math.max(1, ...rows.map(r => r[1])); const g = el("div", { class: "bars" });
  rows.slice(0, opt.limit || 10).forEach(([lab, v, films], j) => {
    const open = () => openGroup(`${title}: ${lab}`, films);
    g.append(el("button", { class: "lab linkish", text: lab, onclick: open }), el("button", { class: "bar linkish", "aria-label": `Ver ${films.length} filmes`, onclick: open }, el("i", { class: opt.cls ? opt.cls(lab) : "", style: `width:${(v / max * 100).toFixed(1)}%;--i:${Math.min(j, 12)}` })), el("button", { class: "v linkish", text: money(v).replace(",00", ""), onclick: open }));
  });
  return el("div", { class: "card" }, el("h3", { text: title }), opt.sub ? el("p", { class: "small muted", text: opt.sub }) : null, g);
}
const renderStats0 = renderStats;
renderStats = function () {
  renderStats0();
  const all = [...S.movies.values()]; const box = $("#stats"); if (!all.length) return;
  const pairs = all.flatMap(m => copiesOf(m).map(c => [m, c]));
  const paid = pairs.filter(([, c]) => c.price != null); const tot = paid.reduce((s, [, c]) => s + c.price, 0);
  const loans = pairs.filter(([, c]) => c.loan); const late = loans.filter(([, c]) => daysSince(c.loan.since) > LOAN_LATE);
  const pre = pairs.filter(([, c]) => c.status === "pre");
  const uniq = arr => [...new Set(arr.map(([m]) => m))];
  const kp = box.querySelector(".kpis");
  if (kp) kp.append(
    el("button", { class: "kpi linkish", onclick: () => document.getElementById("st-money")?.scrollIntoView({ behavior: "smooth" }) }, el("div", { class: "num", text: tot >= 1000 ? `${(tot / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : fmtN(Math.round(tot)) }), el("div", { class: "l", text: "reais investidos" })),
    el("button", { class: "kpi linkish", onclick: () => openGroup("Emprestados", uniq(loans)) }, el("div", { class: "num", text: fmtN(loans.length) }), el("div", { class: "l", text: late.length ? `emprestados, ${late.length} há mais de ${LOAN_LATE} dias` : "emprestados" })),
    el("button", { class: "kpi linkish", onclick: () => openGroup("Pré-venda", uniq(pre)) }, el("div", { class: "num", text: fmtN(pre.length) }), el("div", { class: "l", text: "em pré-venda" })));
  box.prepend(el("div", { class: "row", style: "margin-bottom:1rem" }, el("button", { class: "btn", text: `Retrospectiva de ${new Date().getFullYear()}`, onclick: () => openRetro(new Date().getFullYear()) })));
  const last = [...box.querySelectorAll(":scope > .card")].pop();
  const add = c => { if (c) last ? last.before(c) : box.append(c); };
  const byF = FORMATS.slice().reverse().map(f => { const p = paid.filter(([, c]) => c.f === f); return [f, p.reduce((s, [, c]) => s + c.price, 0), uniq(p)]; }).filter(r => r[1] > 0);
  const mc = moneyCard("Quanto você investiu", byF, { cls: k => fcls(k), sub: `${money(tot)} em ${fmtN(paid.length)} cópias com valor anotado, média de ${money(paid.length ? tot / paid.length : 0)} por disco. ${fmtN(pairs.length - paid.length)} sem valor (presentes ou não anotados).` });
  if (mc) { mc.id = "st-money"; add(mc); }
  const yrs = groupBy(paid, ([, c]) => (c.buy || "").slice(0, 4) || null).sort((a, b) => b[0] - a[0]).map(([y, p]) => [y, p.reduce((s, [, c]) => s + c.price, 0), uniq(p)]);
  add(moneyCard("Gasto por ano de compra", yrs, { limit: 12 }));
  const st = groupBy(paid, ([, c]) => c.store).map(([s, p]) => [s, p.reduce((x, [, c]) => x + c.price, 0), uniq(p)]).sort((a, b) => b[1] - a[1]);
  add(moneyCard("Onde você mais compra", st));
  add(statCard("Onde estão", groupBy(pairs, ([, c]) => c.status === "pre" ? "Pré-venda" : c.loan ? "Emprestados" : shelfOf(c.loc) || "Sem local").map(([k, p]) => [k, uniq(p)]), { groupTitle: "Local" }));
  if (loans.length) add(statCard("Com quem estão os emprestados", groupBy(loans, ([, c]) => c.loan.to).map(([k, p]) => [k, uniq(p)]), { groupTitle: "Emprestado para" }));
  add(statCard("Legenda em português", [["Tem legenda", uniq(pairs.filter(([, c]) => c.leg === 1))], ["Não tem", uniq(pairs.filter(([, c]) => c.leg === 0))], ["Não informado", uniq(pairs.filter(([, c]) => c.leg == null))]].filter(g => g[1].length), { groupTitle: "Legenda PT" }));
  const bx = groupBy(pairs.filter(([, c]) => c.box), ([, c]) => c.box).map(([k, p]) => [k, uniq(p)]);
  if (bx.length) add(statCard("Boxes", bx, { groupTitle: "Box" }));
  const ser = all.filter(m => m.kind === "serie"); if (ser.length) add(statCard("Séries", ser.map(m => [displayTitle(m), [m]]), { groupTitle: "Série" }));
  if (S.past.length) {
    const sold = S.past.filter(p => p.how === "vendido"); const got = sold.reduce((s, p) => s + (p.price || 0), 0);
    add(el("div", { class: "card" }, el("h3", { text: "Já tive" }), el("p", { class: "small muted", text: `${S.past.length} ${S.past.length === 1 ? "disco saiu" : "discos saíram"} da coleção: ${groupBy(S.past, p => p.how).map(([k, v]) => `${v.length} ${k}${v.length === 1 ? "" : "s"}`).join(", ")}. As vendas renderam ${money(got)}.` }), el("button", { class: "btn ghost small", text: "Ver a lista em Dados", onclick: () => { location.hash = "#dados"; setTimeout(() => $("#past-card")?.scrollIntoView({ behavior: "smooth" }), 450); } })));
  }
};

/* ideia 6: retrospectiva do ano, com imagem para o grupo */
function retroData(y) {
  const Y = String(y); const all = [...S.movies.values()]; const pairs = all.flatMap(m => copiesOf(m).map(c => [m, c]));
  const inY = pairs.filter(([, c]) => (c.buy || isoLocal(c.at) || "").startsWith(Y));
  const spent = inY.reduce((s, [, c]) => s + (c.price || 0), 0);
  const fm = groupBy(inY, ([, c]) => c.f).map(([k, v]) => [k, v.length]);
  const seen = all.filter(m => (m.watchedDate || "").startsWith(Y));
  const mins = seen.reduce((s, m) => s + (m.runtime || 0), 0);
  const gen = groupBy(seen, m => (m.genres || [])[0]).map(([k, v]) => [k, v.length]);
  const best = [...seen].filter(m => m.rating).sort((a, b) => b.rating - a.rating || byTitle(a, b))[0];
  const big = [...inY].sort((a, b) => (b[1].price || 0) - (a[1].price || 0))[0];
  const unseen = all.filter(m => !m.watched).length;
  return { y, n: inY.length, spent, fm, seen: seen.length, mins, gen, best, big, unseen, total: all.length, steel: inY.filter(([, c]) => isSteel(c)).length };
}
async function retroCanvas(d) {
  try { await document.fonts.load('700 60px "Barlow Condensed"'); await document.fonts.load('500 30px "Barlow"'); } catch (e) {}
  const W = 1080, H = 1350, c = el("canvas", { width: W, height: H }); const x = c.getContext("2d");
  const BC = '"Barlow Condensed","Arial Narrow",sans-serif', B = '"Barlow","Segoe UI",sans-serif';
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#241C14"); g.addColorStop(1, "#0E0B08"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "#E39B2D"; x.font = `600 34px ${BC}`; x.fillText("MINHA ESTANTE VIRTUAL", 80, 120);
  x.fillStyle = "#F1E8D8"; x.font = `700 120px ${BC}`; x.fillText(`Minha estante`, 80, 250); x.fillText(`em ${d.y}`, 80, 370);
  const big = (n, l, yy) => { x.fillStyle = "#F1E8D8"; x.font = `700 110px ${BC}`; x.fillText(n, 80, yy); const w = x.measureText(n).width; x.fillStyle = "#B3A48F"; x.font = `500 36px ${B}`; x.fillText(l, 100 + w, yy - 14); };
  big(fmtN(d.n), d.n === 1 ? "disco entrou" : "discos entraram", 540);
  big(money(d.spent).replace(",00", ""), "investidos", 680);
  big(fmtN(d.seen), `filmes vistos, ${fmtN(Math.round(d.mins / 60))} horas`, 820);
  const tot = d.fm.reduce((s, r) => s + r[1], 0) || 1; let xx = 80; const COL = { "4K UHD": "#E39B2D", "Blu-ray": "#4A7DB0", "DVD": "#A8987F", "VHS": "#C0614F" };
  for (const [f, n] of d.fm) { const w = Math.max(6, n / tot * 920); x.fillStyle = COL[f] || "#777"; x.fillRect(xx, 880, w - 4, 46); xx += w; }
  x.font = `500 30px ${B}`; x.fillStyle = "#B3A48F"; x.fillText(d.fm.map(([f, n]) => `${f} ${n}`).join("   "), 80, 975);
  x.fillStyle = "#F1E8D8"; x.font = `600 40px ${B}`;
  const line = (t, yy) => { let s = t; while (x.measureText(s).width > 920 && s.length > 4) s = s.slice(0, -2); x.fillText(s === t ? s : s + "…", 80, yy); };
  if (d.gen[0]) line(`Gênero do ano: ${d.gen[0][0]}`, 1060);
  if (d.best) line(`Maior nota: ${displayTitle(d.best)}`, 1120);
  if (d.big && d.big[1].price) line(`Maior compra: ${displayTitle(d.big[0])}, ${money(d.big[1].price)}`, 1180);
  x.fillStyle = "#B3A48F"; x.font = `400 28px ${B}`; x.fillText(`${fmtN(d.unseen)} dos ${fmtN(d.total)} títulos da estante ainda esperam uma sessão.`, 80, 1270);
  return c;
}
async function openRetro(y) {
  const years = [...new Set([...S.movies.values()].flatMap(m => copiesOf(m).map(c => (c.buy || "").slice(0, 4))).filter(Boolean))].sort().reverse().slice(0, 6);
  const d = retroData(y); const cv = await retroCanvas(d); const url = cv.toDataURL("image/png");
  const fact = (a, b) => el("div", {}, el("span", { class: "muted", text: a }), el("span", { text: b }));
  openSmallSheet(`Retrospectiva de ${y}`,
    el("div", { class: "chips", style: "margin-bottom:.8rem" }, years.map(v => el("button", { class: "chip", "aria-pressed": String(+v === +y), text: v, onclick: () => openRetro(+v) }))),
    el("div", { class: "facts" }, fact("Discos que entraram", fmtN(d.n)), fact("Investido", money(d.spent)), fact("Formato do ano", d.fm[0] ? `${d.fm[0][0]} (${d.fm[0][1]})` : "–"), fact("Steelbooks", fmtN(d.steel)), fact("Filmes vistos", `${fmtN(d.seen)} (${fmtN(Math.round(d.mins / 60))} horas)`), fact("Gênero mais visto", d.gen[0] ? d.gen[0][0] : "–"), fact("Maior nota", d.best ? displayTitle(d.best) : "–"), fact("Ainda não vistos na estante", `${fmtN(d.unseen)} de ${fmtN(d.total)}`)),
    el("img", { src: url, alt: `Imagem da retrospectiva de ${y}`, style: "width:100%;border-radius:12px;margin:1rem 0 .6rem" }),
    el("div", { class: "row" }, el("button", { class: "btn", text: "Baixar imagem", onclick: () => cv.toBlob(b => simDownload(`minha-estante-${y}.png`, b, "image/png", "Imagem salva")) }),
      null));
}

/* ================= página para compartilhar (arquivo .html) ================= */
const escH = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function sharePage(mode) {
  const title = mode === "swap" ? "Para troca ou venda" : mode === "wish" ? "Lista de desejos" : "Minha coleção";
  let rows;
  if (mode === "wish") rows = wishSorted().map(w => [displayTitle(w), w.year || "", w.f || "qualquer formato", w.prio === "Alta" ? "prioridade alta" : "", w.price ? money(w.price) : ""]);
  else if (mode === "swap") rows = myOffers().map(({ m, c }) => [displayTitle(m), m.year || "", [c.f, c.ed, c.dist].filter(Boolean).join(" · "), c.cond || "", c.swap]);
  else rows = [...S.movies.values()].sort(byTitle).map(m => [displayTitle(m), m.year || "", copiesOf(m).map(c => c.f + (isSpecial(c) ? " " + c.ed : "")).join(" + "), m.director || "", m.watched ? "visto" : ""]);
  if (!rows.length) return null;
  const tr = rows.map(r => `<tr>${r.map((v, i) => `<td${i === 1 ? ' class="y"' : ""}>${escH(v)}</td>`).join("")}</tr>`).join("");
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Minha Estante Virtual</title>
<style>body{margin:0;font:15px/1.4 system-ui,"Segoe UI",sans-serif;background:#F3EEE4;color:#2B2118}main{max-width:820px;margin:0 auto;padding:1.2rem}h1{font-size:2rem;margin:.2rem 0}p{color:#6B5A48}input{width:100%;box-sizing:border-box;padding:.7rem;border:1px solid #D9CDB8;border-radius:10px;font:inherit;margin:.6rem 0}table{width:100%;border-collapse:collapse}td{border-bottom:1px solid #D9CDB8;padding:.45rem .3rem;vertical-align:top}td:first-child{font-weight:600}.y{color:#6B5A48;white-space:nowrap}@media(max-width:560px){td:nth-child(4),td:nth-child(5){display:none}}</style></head>
<body><main><h1>${title}</h1><p>${fmtN(rows.length)} itens · atualizado em ${fmtDate(hojeISO())} · feito na Minha Estante Virtual</p><input id="q" type="search" placeholder="Procurar" aria-label="Procurar"><table><tbody id="t">${tr}</tbody></table></main>
<script>const n=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();const rs=[...document.querySelectorAll("#t tr")];document.getElementById("q").addEventListener("input",e=>{const q=n(e.target.value);for(const r of rs)r.style.display=!q||n(r.textContent).includes(q)?"":"none"})<\/script></body></html>`;
}
async function saveSharePage(mode, ev) {
  const empty = { all: "A coleção está vazia.", swap: "Nenhuma cópia marcada para troca ou venda. Marque na ficha do filme, em cada cópia.", wish: "A lista de desejos está vazia." };
  let html;
  try { html = sharePage(mode); } catch (e) { toast("Não consegui montar a página. Tente de novo."); return; }
  if (!html) { toast(empty[mode]); return; }
  const b = ev && ev.currentTarget; if (b) b.disabled = true;
  try { await simDownload(mode === "swap" ? "para-troca.html" : mode === "wish" ? "lista-de-desejos.html" : "minha-colecao.html", html, "text/html", mode === "swap" ? "Página de trocas salva" : mode === "wish" ? "Página de desejos salva" : "Página da coleção salva"); }
  finally { if (b) b.disabled = false; }
}

/* ================= DADOS: compartilhar e Já tive ================= */
(() => {
  const conta = [...document.querySelectorAll("#v-dados .dgroup")].pop(); if (!conta) return;
  const grp = (t, s, ...cards) => el("div", { class: "dgroup" }, el("div", { class: "dhead" }, el("span", { text: t }), el("small", { text: s })), ...cards);
  conta.before(
    grp("Compartilhar", "Páginas para mandar no grupo ou para um vendedor",
      el("div", { class: "card stack" }, el("h2", { text: "Página para compartilhar" }), el("p", { class: "muted small", text: "Um arquivo .html que abre em qualquer navegador, com busca. Mande no grupo, para um vendedor ou para a família." }),
        el("div", { class: "row" }, el("button", { class: "btn small", text: "Coleção inteira", onclick: ev => saveSharePage("all", ev) }), el("button", { class: "btn ghost small", text: "Só o que está para troca", onclick: ev => saveSharePage("swap", ev) }), el("button", { class: "btn ghost small", text: "Lista de desejos", onclick: ev => saveSharePage("wish", ev) })))),
    grp("Já tive", "Discos vendidos, trocados ou doados", el("div", { class: "card stack", id: "past-card" })));
})();
const renderDados0 = renderDados;
renderDados = function () {
  renderDados0();
  const pc = $("#past-card"); if (pc) {
    const P = S.past; const sold = P.filter(p => p.how === "vendido");
    pc.replaceChildren(...[el("h2", { text: "Já tive" }),
      el("p", { class: "muted small", text: P.length ? `${P.length} ${P.length === 1 ? "disco saiu" : "discos saíram"}. Vendas: ${money(sold.reduce((s, p) => s + (p.price || 0), 0))}. Use "Vendi ou troquei" na cópia para registrar mais.` : "Quando vender, trocar ou doar um disco, use \"Vendi ou troquei\" na cópia. Ele aparece aqui." }),
      P.length ? el("ul", { class: "list" }, P.slice(0, 30).map(p => el("li", {}, el("div", { class: "item", style: "cursor:default" }, el("span", { class: "badge " + fcls(p.f), text: p.f === "4K UHD" ? "4K" : p.f }), el("div", { class: "grow" }, el("div", { class: "t", text: displayTitle(p) }), el("div", { class: "s", text: [p.how, p.to ? `para ${p.to}` : null, p.price ? money(p.price) : null, fmtDate(p.when)].filter(Boolean).join(" · ") })))))) : null].filter(x => x != null && x !== false));
  }
};

/* ================= CONFIGURAÇÕES: campos personalizados ================= */
const renderPrefs1 = renderPrefs;
renderPrefs = function () {
  renderPrefs1();
  const box = $("#prefs"); const CF = S.prefs.custom || [];
  const name = el("input", { type: "text", placeholder: "Ex.: Número da tiragem", maxlength: "40" });
  const type = el("select", {}, [["text", "Texto"], ["num", "Número"], ["bool", "Sim ou não"]].map(([v, l]) => el("option", { value: v, text: l })));
  const TL = { text: "texto", num: "número", bool: "sim ou não" };
  const sobre = [...box.querySelectorAll(".dgroup")].pop();
  const g = el("div", { class: "dgroup" }, el("div", { class: "dhead" }, el("span", { text: "Campos personalizados" }), el("small", { text: "Informações suas em cada filme, como tiragem ou autógrafo" })),
    el("div", { class: "card stack" },
      CF.length ? el("ul", { class: "list" }, CF.map(f => el("li", {}, el("div", { class: "item", style: "cursor:default" }, el("div", { class: "grow" }, el("div", { class: "t", text: f.name }), el("div", { class: "s", text: `${TL[f.type]} · em ${fmtN([...S.movies.values()].filter(m => m.custom && m.custom[f.id] !== undefined).length)} filmes` })),
        el("button", { class: "btn danger small", text: "Tirar", onclick: () => { S.prefs.custom = CF.filter(x => x !== f); savePrefs(); renderPrefs(); toast(`Campo ${f.name} tirado. Os valores ficam guardados.`); } }))))) : el("p", { class: "small muted", text: "Nenhum campo ainda." }),
      el("div", { class: "cp-grid" }, el("label", { class: "f small" }, "Nome do campo", name), el("label", { class: "f small" }, "Tipo", type)),
      el("button", { class: "btn small", text: "Criar campo", onclick: () => { const n = name.value.trim(); if (!n) { toast("Dê um nome ao campo."); return; } const id = (norm(n).replace(/ /g, "_").slice(0, 18) || "campo") + "_" + Math.random().toString(36).slice(2, 5); S.prefs.custom = [...CF, { id, name: n, type: type.value }]; savePrefs(); renderPrefs(); toast(`Campo ${n} criado. Preencha na ficha de cada filme`); } })));
  sobre ? sobre.before(g) : box.append(g);
};

