/* Minha Estante Virtual
   Núcleo: índices, armazenamento e correções de bugs. Os trechos de base de dados ficam prontos, vazios, para quando houver uma base de verdade.
   Carregado depois do script principal; troca funções dele por versões corrigidas. */

/* ---------- base de dados simulada ---------- */
const CAT = { films: new Map(), byNorm: new Map(), eds: new Map(), edsBy: new Map(), boxes: new Map(), list: [] };
const SIM_TODAY = () => hojeISO();
function addEdLocal(e) {
  const k = eanKey(e.e); if (!k) return;
  CAT.eds.set(k, e);
  const a = CAT.edsBy.get(e.id) || []; if (!a.includes(e)) a.push(e); CAT.edsBy.set(e.id, a);
}
function catInit() {
  for (const f of SIM.films) {
    CAT.films.set(f.id, f); CAT.list.push(f);
    f._n = norm(f.t); f._np = f.tp ? norm(f.tp) : "";
    for (const k of new Set([f._n, f._np].filter(Boolean))) { const a = CAT.byNorm.get(k) || []; a.push(f); CAT.byNorm.set(k, a); }
  }
  for (const e of SIM.eds) addEdLocal(e);
  for (const b of SIM.boxes) CAT.boxes.set(eanKey(b.e), b);
}
const filmToMovie = f => ({ title: f.t, titlePt: f.tp || null, year: f.y || null, director: f.d || null, genres: f.g || [], saga: f.s || null, runtime: f.r || null, country: f.c || null, language: f.l || null, pal: f.p || null, cid: f.id, kind: f.k || null, enriched: true, enrichV: ENRICH_V });
const catItem = (f, e) => ({ title: f.t, titlePt: f.tp || null, year: f.y || null, director: f.d || null, genres: f.g || [], saga: f.s || null, runtime: f.r || null, country: f.c || null, language: f.l || null, palette: f.p || null, pal: f.p || null, cid: f.id, kind: f.k || null, edition: e || null, ean: e ? e.e : null, format: e ? e.f : null, confidence: "alta" });
const itemFromMovie = m => ({ title: m.title, titlePt: m.titlePt, year: m.year, director: m.director, genres: m.genres, saga: m.saga, runtime: m.runtime, country: m.country, language: m.language, palette: m.pal, pal: m.pal, cid: m.cid || null, kind: m.kind || null });
const edCopy = e => ({ f: e.f, ed: e.ed || null, dist: e.di || null, reg: e.rg || null, ean: e.e || null, leg: e.lg ?? null, dub: e.db ?? null, seasons: e.tp2 || null });
const edLabel = e => [e.f, e.tp2, e.di, e.ed && e.ed !== "Padrão" ? e.ed : null].filter(Boolean).join(" · ");
const langLabel = (lg, db) => [lg === 1 ? "legenda PT" : lg === 0 ? "sem legenda PT" : null, db === 1 ? "dublado" : db === 0 ? "sem dublagem" : null].filter(Boolean).join(", ");
const RANKF = { "VHS": 0, "DVD": 1, "Blu-ray": 2, "4K UHD": 3 };
const BR_DISTS = new Set(["Warner", "Universal", "Sony", "Paramount", "Disney", "Paris Filmes", "Imagem Filmes", "Versátil", "Obras-Primas do Cinema", "Classicline", "Colecione Clássicos"]);
const isBR = e => BR_DISTS.has(e.di);
const edsOf = cid => (CAT.edsBy.get(cid) || []);
const relDate = e => e && e.dt ? e.dt : null;
const isFuture = e => !!(e && e.dt && e.dt > SIM_TODAY());

/* busca na base: título exato primeiro, depois começo e trecho */
function searchCat(q, year, limit = 8) {
  const n = norm(q); if (!n) return [];
  const words = n.split(" ").filter(w => w.length > 1);
  const out = [];
  for (const f of CAT.list) {
    let s = 0;
    for (const t of [f._n, f._np]) {
      if (!t) continue;
      if (t === n) s = Math.max(s, 10); else if (t.startsWith(n)) s = Math.max(s, 6); else if (t.includes(n)) s = Math.max(s, 4); else if (words.length > 1 && words.every(w => t.includes(w))) s = Math.max(s, 3);
    }
    if (!s && words.length) for (const t of [f._n, f._np]) { if (!t) continue; const tw = t.split(" "); if (words.every(w => w.length < 3 ? tw.includes(w) : tw.some(x => x.startsWith(w.slice(0, Math.max(3, w.length - 2)))))) s = Math.max(s, 2.5); }
    if (!s && f.d && norm(f.d).includes(n) && n.length > 3) s = 1.5;
    if (!s) continue;
    if (year) s += f.y === year ? 3 : Math.abs((f.y || 0) - year) <= 1 ? 2 : -2;
    out.push([s, f]);
  }
  return out.sort((a, b) => b[0] - a[0] || (b[1].y || 0) - (a[1].y || 0)).slice(0, limit).map(x => x[1]);
}
function splitTitleYear(raw) {
  let t = String(raw || "").trim(), y = null, m;
  if ((m = t.match(/^(.*?)[\s,–-]*\((\d{4})\)\s*$/))) { t = m[1]; y = +m[2]; }
  else if ((m = t.match(/^(.*\S)\s+(18|19|20)(\d{2})\s*$/)) && m[1].length > 1) { t = m[1]; y = +(m[2] + m[3]); }
  return { title: t.trim(), year: y };
}
/* uma linha digitada vira filme da base; vários candidatos viram uma escolha (bug 4) */
function resolveLine(line) {
  const { title, year } = splitTitleYear(line);
  const n = norm(title);
  let exact = (CAT.byNorm.get(n) || []).slice();
  if (year && exact.length) { const y = exact.filter(f => Math.abs((f.y || 0) - year) <= 1); if (y.length) exact = y; }
  exact.sort((a, b) => (year ? Math.abs(a.y - year) - Math.abs(b.y - year) : 0) || (b.y || 0) - (a.y || 0));
  if (exact.length === 1) return { ...catItem(exact[0]), typed: line };
  if (exact.length > 1) return { ...catItem(exact[0]), typed: line, choices: exact.slice(0, 8), ambig: !year };
  const near = searchCat(title, year, 6);
  if (near.length) return { ...catItem(near[0]), typed: line, choices: near, near: true };
  return { title, year, typed: line, unmatched: true, confidence: "baixa" };
}

/* ---------- índice da coleção (evita varrer 3.000 filmes a cada busca) ---------- */
const IDX = { dirty: true, byN: new Map(), byCid: new Map() };
function idx() {
  if (!IDX.dirty && IDX.src === S.movies && IDX.n === S.movies.size) return IDX;
  IDX.src = S.movies; IDX.n = S.movies.size;
  IDX.byN = new Map(); IDX.byCid = new Map();
  for (const m of S.movies.values()) {
    for (const k of new Set([norm(m.title), norm(m.titlePt)].filter(Boolean))) { const a = IDX.byN.get(k) || []; a.push(m); IDX.byN.set(k, a); }
    if (m.cid) IDX.byCid.set(m.cid, m);
  }
  IDX.dirty = false; return IDX;
}
const movieByCid = cid => cid ? idx().byCid.get(cid) || null : null;
const put0 = put; put = async function (m) { IDX.dirty = true; return put0(m); };
const del0 = del; del = async function (id) { IDX.dirty = true; return del0(id); };

/* Bug 4: sem ano, só casa quando não há dúvida */
findExisting = function (title, year, cid) {
  if (cid) { const m = movieByCid(cid); if (m) return m; }
  const id = slug(title, year); if (S.movies.has(id)) return S.movies.get(id);
  const n = norm(title); if (!n) return null;
  const hits = idx().byN.get(n) || []; if (!hits.length) return null;
  if (year) return hits.find(m => !m.year || Math.abs(m.year - year) <= 1) || null;
  if (hits.length > 1) return null;
  const inCat = (CAT.byNorm.get(n) || []).length;
  return inCat > 1 && hits[0].cid ? null : hits[0];
};
findWish = function (title, year, cid) {
  if (!title && !cid) return null;
  if (cid) for (const w of S.wish.values()) if (w.cid === cid) return w;
  if (!title) return null;
  const id = slug(title, year); if (S.wish.has(id)) return S.wish.get(id);
  const n = norm(title); if (!n) return null;
  const hits = [...S.wish.values()].filter(w => norm(w.title) === n || norm(w.titlePt) === n);
  if (year) return hits.find(w => !w.year || Math.abs(w.year - year) <= 1) || null;
  return hits.length === 1 ? hits[0] : null;
};

/* ---------- armazenamento (bug 2) ---------- */
let saveT = null;
saveLocal = function () { if (S.mode !== "local") return; clearTimeout(saveT); saveT = setTimeout(flushLocal, 450); };
const coverSent = new Map();
function flushLocal() {
  saveT = null;
  const arr = [];
  for (const m of S.movies.values()) {
    if (m.cover) { arr.push({ ...m, cover: null, hasCover: 1 }); if (coverSent.get(m.id) !== m.cover) { coverSent.set(m.id, m.cover); IDB.put("covers", m.id, m.cover); } }
    else { arr.push(m); if (coverSent.has(m.id)) { coverSent.delete(m.id); IDB.del("covers", m.id); } }
  }
  try { SIMLS.setItem(LKEY, JSON.stringify(arr)); banner(null); }
  catch (e) { banner("O espaço deste navegador acabou. As fotos estão a salvo; faça um backup em Dados."); }
}
addEventListener("pagehide", () => { if (saveT) flushLocal(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && saveT) flushLocal(); });
async function attachCovers() {
  const ent = await IDB.entries("covers"); let n = 0;
  for (const [id, c] of ent) { const m = S.movies.get(id); if (m && !m.cover) { m.cover = c; coverSent.set(id, c); n++; } }
  if (n) render();
}
const simGet = (k, d) => { try { const v = SIMLS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const simSet = (k, v) => { try { SIMLS.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* ---------- Bug 3: apagar coleção com backup e desfazer ---------- */
(() => {
  const old = $("#btn-wipe"); if (!old) return;
  const b = old.cloneNode(true); old.replaceWith(b);
  b.addEventListener("click", () => {
    const n = S.movies.size; if (!n) { toast("A coleção já está vazia."); return; }
    const inp = el("input", { type: "text", inputmode: "numeric", placeholder: String(n), "aria-label": "Digite o número de filmes para confirmar" });
    const go = el("button", { class: "btn danger wide", text: `Apagar ${fmtN(n)} filmes`, disabled: true });
    inp.addEventListener("input", () => { go.disabled = inp.value.replace(/\D/g, "") !== String(n); });
    go.addEventListener("click", async () => {
      go.disabled = true; go.textContent = "Apagando…";
      const snap = { movies: [...S.movies.values()].map(m => ({ ...m })), wish: [...S.wish.values()].map(w => ({ ...w })), gaps: S.gaps };
      await pool(snap.movies.map(m => m.id), del); await pool(snap.wish.map(w => w.id), delWish);
      S.gaps = null; try { if (S.mode === "db" && S.lib) await S.lib.set({ gaps: null }); else SIMLS.removeItem(LKEY + ".gaps"); } catch (e) {}
      IDX.dirty = true; closeSheet(); render();
      toast("Coleção, desejos e lacunas apagados", { label: "Desfazer", fn: async () => { await putMany(snap.movies); await pool(snap.wish, putWish); S.gaps = snap.gaps; IDX.dirty = true; render(); toast("Tudo de volta"); } });
    });
    openSmallSheet("Apagar a coleção inteira?",
      el("p", { text: "Some tudo: filmes, cópias, notas, lista de desejos e lacunas. Antes, guarde um backup." }),
      el("button", { class: "btn ghost wide", text: "Baixar backup completo (.json)", onclick: exportBackup }),
      el("label", { class: "f small", style: "margin-top:1rem" }, `Para confirmar, digite ${String(n)}`, inp),
      el("div", { style: "margin-top:.8rem" }, go));
    setTimeout(() => inp.focus(), 350);
  });
})();

/* ---------- Bug 6: "só os novos" usa a lista do que já foi exportado ---------- */
S.exported = null;
(() => { const v = simGet("mev.exported", null); if (Array.isArray(v)) S.exported = new Set(v); })();
newSinceExport = function () {
  if (!S.exported) return [...S.movies.values()].filter(m => (m.addedAt || 0) > (S.lastExport || 0));
  return [...S.movies.values()].filter(m => !S.exported.has(m.id));
};
markExported = async function () {
  S.lastExport = Date.now(); S.exported = new Set(S.movies.keys());
  try {
    if (S.mode === "db" && S.meta) { await S.meta.doc("export").set({ at: S.lastExport }); await S.meta.doc("exported").set({ ids: [...S.exported] }); }
    else { SIMLS.setItem("sf.lastExport", String(S.lastExport)); simSet("mev.exported", [...S.exported]); }
  } catch (e) {}
  renderDados();
};

/* ---------- Bug 9 e títulos com ano: importação ---------- */
const buildItems0 = buildItems;
buildItems = function (t, map) {
  return buildItems0(t, map).map(it => {
    if (it.year) return it;
    const s = splitTitleYear(it.title); return s.year ? { ...it, title: s.title, year: s.year } : it;
  });
};
const previewImport0 = previewImport;
previewImport = function (items) {
  previewImport0(items);
  const box = $("#imp-prev"); if (!items || !items.length) return;
  const anyDate = items.some(i => i.watchedDate || i.lbDate);
  if (anyDate) box.querySelector("p.small.muted")?.after(el("p", { class: "small muted", text: `Datas lidas como ${S.dateOrder === "mdy" ? "mês/dia/ano (padrão americano)" : "dia/mês/ano"}.` }));
};
/* tudo o que entra em lote (importação, backup) e estiver na base ganha a ficha completa */
function linkOne(m) {
  if (!m || m.cid || !m.title) return m;
  const n = norm(m.title); let c = (CAT.byNorm.get(n) || []);
  c = m.year ? c.filter(f => Math.abs((f.y || 0) - m.year) <= 1) : c.length === 1 ? c : [];
  if (!c.length) return m;
  const f = c.sort((a, b) => Math.abs((a.y || 0) - (m.year || 0)) - Math.abs((b.y || 0) - (m.year || 0)))[0];
  const keep = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)));
  return { ...filmToMovie(f), ...keep, cid: f.id, enriched: true, enrichV: ENRICH_V };
}
const putMany0 = putMany;
putMany = async function (list, onProgress) { IDX.dirty = true; return putMany0((list || []).map(linkOne), onProgress); };
/* .xlsx: o JSZip já está no app, e um .xlsx é um .zip com XML dentro */
async function xlsxToCsv(file) {
  const z = await JSZip.loadAsync(file);
  const xml = async p => { const f = z.file(p); return f ? new DOMParser().parseFromString(await f.async("string"), "application/xml") : null; };
  const ss = await xml("xl/sharedStrings.xml");
  const strs = ss ? [...ss.getElementsByTagName("si")].map(si => [...si.getElementsByTagName("t")].map(t => t.textContent).join("")) : [];
  const wb = await xml("xl/workbook.xml"), rels = await xml("xl/_rels/workbook.xml.rels");
  let path = "xl/worksheets/sheet1.xml";
  try {
    const first = wb.getElementsByTagName("sheet")[0]; const rid = first.getAttribute("r:id") || first.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const rel = [...rels.getElementsByTagName("Relationship")].find(r => r.getAttribute("Id") === rid);
    if (rel) { const tgt = rel.getAttribute("Target"); path = tgt.startsWith("/") ? tgt.slice(1) : "xl/" + tgt.replace(/^\.\//, ""); }
  } catch (e) {}
  const sh = await xml(path); if (!sh) throw new Error("sem aba");
  const col = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const rows = [];
  for (const r of sh.getElementsByTagName("row")) {
    const row = [];
    for (const c of r.getElementsByTagName("c")) {
      const t = c.getAttribute("t"), ref = c.getAttribute("r") || "A1"; const v = c.getElementsByTagName("v")[0];
      let val = t === "s" ? strs[+(v ? v.textContent : 0)] || "" : t === "inlineStr" ? [...c.getElementsByTagName("t")].map(x => x.textContent).join("") : v ? v.textContent : "";
      row[col(ref)] = val;
    }
    rows.push(Array.from(row, x => x ?? ""));
  }
  const hi = rows.findIndex(r => r.some(x => COLS.title.test(String(x).trim().toLowerCase())));
  if (hi >= 0) rows[hi].forEach((h, i) => {
    const hl = String(h).trim().toLowerCase();
    if (COLS.date.test(hl) || COLS.watched.test(hl)) for (const r of rows.slice(hi + 1)) { const n = +r[i]; if (r[i] !== "" && n > 20000 && n < 80000) r[i] = isoLocal(new Date(Math.round((n - 25569) * 86400000) + new Date().getTimezoneOffset() * 60000)); }
  });
  return rows.map(r => r.map(csvCell).join(",")).join("\n");
}
const handleImportFile0 = handleImportFile;
handleImportFile = async function (file) {
  if (file && /\.xlsx$/i.test(file.name)) {
    ["#imp-prev", "#imp-pick", "#imp-map"].forEach(x => $(x).classList.add("hidden"));
    try { S.zip = null; showMapping(await xlsxToCsv(file)); toast("Primeira aba da planilha lida"); }
    catch (e) { toast("Não consegui ler essa planilha. Salve como .csv e tente de novo."); }
    return;
  }
  return handleImportFile0(file);
};

/* ---------- Bug 12: a ficha prende o foco enquanto está aberta ---------- */
(() => {
  const sh = $("#sheet"); let back = null;
  sh.setAttribute("tabindex", "-1");
  new MutationObserver(() => {
    const on = sh.classList.contains("on");
    if (on && !sh._open) { sh._open = true; back = document.activeElement; if (matchMedia("(min-width: 1100px)").matches) return; setTimeout(() => { if (!sh.contains(document.activeElement)) (sh.querySelector("h2") ? sh : sh).focus({ preventScroll: true }); }, 60); }
    else if (!on && sh._open) { sh._open = false; const touch = matchMedia("(pointer: coarse)").matches; if (touch) document.activeElement?.blur?.(); else if (back && document.contains(back)) back.focus({ preventScroll: true }); back = null; }
  }).observe(sh, { attributes: true, attributeFilter: ["class"] });
  sh.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const f = [...sh.querySelectorAll("button, [href], input, select, textarea, summary, [tabindex]:not([tabindex='-1'])")].filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return; const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === sh)) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
})();

/* ---------- Bug 10: nada é cortado em silêncio ---------- */
const snapMany0 = snapMany;
snapMany = async function (files) { const n = [...(files || [])].length; if (n > 20) toast(`Vou ler as primeiras 20 de ${n} fotos. Mande o resto em seguida.`); return snapMany0(files); };
/* ---------- planilha completa com os campos novos ---------- */
exportSheet = async function () {
  const all = [...S.movies.values()].sort(byTitle);
  if (!all.length) { toast("A coleção está vazia."); return; }
  const CF = S.prefs.custom || [];
  const H = ["Título", "Título no Brasil", "Ano", "Tipo", "Formatos", "Cópias", "Direção", "Gêneros", "Saga", "Duração (min)", "País", "Idioma", "Etiquetas", "Assistido", "Assistido em", "Nota (1-10)", "Observação", "Códigos de barras", "Onde está", "Legenda PT", "Valor pago (R$)", "Emprestado para", "Entrou no app", ...CF.map(c => c.name)];
  const rows = all.map(m => { const cps = copiesOf(m); return [m.title, m.titlePt || "", m.year || "", m.kind === "serie" ? "Série" : "Filme", (m.formats || []).join(" + "), cps.map(c => [c.f, c.seasons, c.ed, c.dist, c.reg ? "Região " + c.reg : null, c.cond, c.status === "pre" ? "pré-venda" : null].filter(Boolean).join(" / ")).join(" | "), m.director || "", (m.genres || []).join(", "), m.saga || "", m.runtime || "", m.country || "", m.language || "", (m.tags || []).join(", "), m.watched ? "sim" : "não", m.watchedDate || "", m.rating || "", m.note || "", cps.map(c => c.ean).filter(Boolean).join(" "), [...new Set(cps.map(c => c.loc).filter(Boolean))].join(" | "), cps.some(c => c.leg === 1) ? "sim" : cps.some(c => c.leg === 0) ? "não" : "", cps.reduce((s, c) => s + (c.price || 0), 0).toFixed(2).replace(".", ","), cps.filter(c => c.loan).map(c => c.loan.to).join(", "), isoLocal(m.addedAt) || "", ...CF.map(c => { const v = (m.custom || {})[c.id]; return v === true ? "sim" : v ?? ""; })]; });
  const csv = "﻿" + [H, ...rows].map(r => r.map(csvCell).join(",")).join("\n");
  await saveFile(`minha-estante-virtual-planilha-${hojeISO()}.csv`, csv, "Planilha exportada");
};

/* ---------- filtros novos (tipo, situação, legenda, local) ---------- */
S.fx = { kind: "", loan: false, pre: false, swap: false, box: false, leg: "", loc: "" };
const shelfOf = loc => String(loc || "").split(" · ")[0] || "";
const fxCount = () => (S.fx.kind ? 1 : 0) + ["loan", "pre", "swap", "box"].filter(k => S.fx[k]).length + (S.fx.leg ? 1 : 0) + (S.fx.loc ? 1 : 0);
const FXL = { loan: "Emprestados", pre: "Pré-venda", swap: "Para troca ou venda", box: "Em box" };
const filtered0 = filtered;
filtered = function () {
  const a = filtered0(); const F = S.fx; if (!fxCount()) return a;
  return a.filter(m => {
    const cps = copiesOf(m);
    if (F.kind === "serie" && m.kind !== "serie") return false;
    if (F.kind === "filme" && m.kind === "serie") return false;
    if (F.loan && !cps.some(c => c.loan)) return false;
    if (F.pre && !cps.some(c => c.status === "pre")) return false;
    if (F.swap && !cps.some(c => c.swap)) return false;
    if (F.box && !cps.some(c => c.box)) return false;
    if (F.leg === "sim" && !cps.some(c => c.leg === 1)) return false;
    if (F.leg === "nao" && !(cps.length && cps.every(c => c.leg === 0))) return false;
    if (F.loc && !cps.some(c => shelfOf(c.loc) === F.loc || (F.loc === "_" && !c.loc))) return false;
    return true;
  });
};
const clearFilters0 = clearFilters;
clearFilters = function () { clearFilters0(); S.fx = { kind: "", loan: false, pre: false, swap: false, box: false, leg: "", loc: "" }; };
const shelfFilter0 = shelfFilter;
shelfFilter = function () { return fxCount() ? new Set(filtered().map(m => m.id)) : shelfFilter0(); };
const renderFilters0 = renderFilters;
renderFilters = function () {
  renderFilters0();
  const F = S.fx; const n = fxCount(); const b = $("#btn-filters");
  if (n) { const base = b.textContent.match(/\((\d+)\)/); const tot = (base ? +base[1] : 0) + n; b.textContent = b.textContent.replace(/ \(\d+\)/, "").replace("Filtrar e ordenar", `Filtrar e ordenar (${tot})`); b.setAttribute("aria-pressed", "true"); }
  const act = $("#factive"); const rer = () => { S.shown = 120; renderFilters(); renderList(); renderShelf(); };
  const pill = (txt, rm) => act.insertBefore(el("button", { class: "chip on-x", text: txt + "  ×", "aria-label": `Tirar filtro ${txt}`, onclick: () => { rm(); rer(); } }), act.querySelector(".linkish"));
  if (F.kind) pill(F.kind === "serie" ? "Séries" : "Filmes", () => F.kind = "");
  for (const k of ["loan", "pre", "swap", "box"]) if (F[k]) pill(FXL[k], () => F[k] = false);
  if (F.leg) pill(F.leg === "sim" ? "Com legenda PT" : "Sem legenda PT", () => F.leg = "");
  if (F.loc) pill(F.loc === "_" ? "Sem local" : F.loc, () => F.loc = "");
  const pn = $("#fpanel"); if (pn.classList.contains("hidden")) return;
  const all = [...S.movies.values()]; const cps = all.flatMap(m => copiesOf(m));
  const grp = (title, opts) => { if (opts.length) pn.append(el("div", { class: "fgroup" }, el("div", { class: "f small", text: title }), el("div", { class: "chips" }, opts.map(([lab, on, fn]) => el("button", { class: "chip", "aria-pressed": String(on), text: lab, onclick: () => { fn(); rer(); } }))))); };
  if (all.some(m => m.kind === "serie")) grp("Tipo", [["Filmes", F.kind === "filme", () => F.kind = F.kind === "filme" ? "" : "filme"], ["Séries", F.kind === "serie", () => F.kind = F.kind === "serie" ? "" : "serie"]]);
  grp("Situação", ["loan", "pre", "swap", "box"].filter(k => cps.some(c => k === "loan" ? c.loan : k === "pre" ? c.status === "pre" : c[k])).map(k => [`${FXL[k]} ${fmtN(cps.filter(c => k === "loan" ? c.loan : k === "pre" ? c.status === "pre" : c[k]).length)}`, F[k], () => F[k] = !F[k]]));
  grp("Legenda em português", [["Tem legenda", F.leg === "sim", () => F.leg = F.leg === "sim" ? "" : "sim"], ["Não tem", F.leg === "nao", () => F.leg = F.leg === "nao" ? "" : "nao"]]);
  const locs = groupBy(cps, c => shelfOf(c.loc) || "_").map(g => g[0]);
  grp("Onde está", locs.map(l => [l === "_" ? "Sem local" : l, F.loc === l, () => F.loc = F.loc === l ? "" : l]));
};

/* ---------- selos novos na lista e na lombada ---------- */
const badges0 = badges;
badges = function (m) {
  const out = badges0(m); const cps = copiesOf(m);
  if (cps.some(c => c.loan)) out.unshift(el("span", { class: "badge loanb", title: "Emprestado", text: "Emprestado" }));
  if (cps.some(c => c.status === "pre")) out.unshift(el("span", { class: "badge preb", text: "Pré-venda" }));
  if (m.kind === "serie") out.unshift(el("span", { class: "badge f-none", text: "Série" }));
  return out;
};
const spineEl0 = spineEl;
spineEl = function (m, c, k) {
  const sp = spineEl0(m, c, k);
  if (c && c.loan) { sp.classList.add("out"); sp.setAttribute("aria-label", sp.getAttribute("aria-label") + `, emprestado para ${c.loan.to}`); }
  if (c && c.status === "pre") { sp.classList.add("pre"); sp.setAttribute("aria-label", sp.getAttribute("aria-label") + ", pré-venda"); }
  if (c && c.loc) sp.dataset.loc = c.loc;
  return sp;
};
document.head.append(el("style", { text: `
.badge.loanb{background:var(--warn);color:#fff}.badge.preb{background:var(--uhd-gold);color:#241C14}
.spine.out{opacity:.28;outline:1px dashed var(--ink-2);outline-offset:-1px}
.spine.pre{background-image:repeating-linear-gradient(45deg,transparent 0 3px,rgba(255,255,255,.55) 3px 5px)!important}
.spine.hit{outline:3px solid var(--uhd-gold);outline-offset:1px;transform:translateY(-8px);filter:brightness(1.25);z-index:2;position:relative}
.cat-res .item{padding:.45rem .25rem}
` }));



const renderList0 = renderList;
renderList = function () { renderList0(); if (fxCount() && S.movies.size) $("#rescount").textContent = `${fmtN(filtered().length)} de ${fmtN(S.movies.size)} filmes`; };

/* ---------- Bug 10: nada é cortado em silêncio ---------- */
const identifyTitlesR = identifyTitles;
identifyTitles = async function () {
  const full = $("#titles").value; const lines = full.split("\n").map(s => s.trim()).filter(Boolean);
  S._allTitles = full; S._restTitles = lines.length > 60 ? lines.slice(60) : null;
  if (S._restTitles) { $("#titles").value = lines.slice(0, 60).join("\n"); toast(`Vou identificar 60 agora. Os outros ${S._restTitles.length} ficam esperando na caixa.`); }
  return identifyTitlesR();
};
const commitReviewR = commitReview;
commitReview = async function () {
  await commitReviewR();
  if (S._restTitles) { $("#titles").value = S._restTitles.join("\n"); toast(`Faltam ${S._restTitles.length} títulos: toque em Identificar e revisar de novo.`); }
  S._restTitles = null; S._allTitles = null;
};
document.addEventListener("click", e => { if (e.target.closest("#rev-cancel, .back-add") && S._allTitles != null) { $("#titles").value = S._allTitles; S._allTitles = null; S._restTitles = null; } }, true);
const addWishTitlesR = addWishTitles;
addWishTitles = async function () {
  const lines = $("#wish-titles").value.split("\n").map(s => s.trim()).filter(Boolean);
  const rest = lines.length > 40 ? lines.slice(40) : null;
  await addWishTitlesR();
  if (rest) { $("#wish-titles").value = rest.join("\n"); setTimeout(() => toast(`Guardei os primeiros 40. Faltam ${rest.length}: toque em Guardar de novo.`), 2800); }
};

/* ---------- Bug 8: código lido sem o Claude não se perde ---------- */
const snapR = snap;
snap = async function (file) {
  if (!file) return;
  if (S.sample && S.imgOK) return snapR(file);
  const code = await detectBarcode(file);
  if (code && !findByEan(code)) { askTitleForCode(code); return; }
  return snapR(file);
};
function askTitleForCode(code) {
  const inp = el("input", { type: "text", placeholder: "Título e ano. Ex.: Matrix 1999", autocomplete: "off" });
  const go = () => { const { title, year } = splitTitleYear(inp.value); if (!title) { inp.focus(); return; } closeSheet(); if (location.hash !== "#adicionar") location.hash = "#adicionar"; showReview([{ title, year, formats: [S.addFmt], ean: code }], "texto"); };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  openSmallSheet("Código lido", el("p", { text: `O código ${code} ainda não está na sua coleção. Digite o título: o código fica guardado na cópia, e da próxima vez a leitura é instantânea.` }), inp, el("button", { class: "btn wide", style: "margin-top:.8rem", text: "Continuar", onclick: go }));
  setTimeout(() => inp.focus(), 350);
}

/* ---------- Bug 11: o que vem do Claude aparece como sugestão ---------- */
const renderGapsR = renderGaps;
renderGaps = function () { renderGapsR(); if (S.gaps && $("#gaps").childNodes.length) $("#gaps").prepend(el("p", { class: "small flag", text: "Sugestões do Claude, sem conferência numa base de filmes. Confira o ano e se o filme existe antes de comprar." })); };

/* botões ligados direto às funções antigas passam a chamar as novas */
const rebind = (sel, fn) => { const o = $(sel); if (!o) return; const n = o.cloneNode(true); o.replaceWith(n); n.addEventListener("click", () => fn()); };
rebind("#btn-titles", () => identifyTitles()); rebind("#rev-add", () => commitReview());
rebind("#btn-exp-csv", () => exportSheet()); rebind("#btn-wish", () => addWishTitles());
