/* Minha Estante Virtual: cópias, notas, desejos, primeira abertura e configurações.
   Carregado antes do script principal; tudo aqui só roda quando chamado por ele. */
const PKEY = "sf.prefs";
const PDEF = () => ({ formats: [...FORMATS], addFmt: "Blu-ray", sort: "title", orig: false, stars: false });
function normPrefs(p) {
  const o = { ...PDEF(), ...(p || {}) };
  o.formats = Array.isArray(o.formats) ? FORMATS.filter(f => o.formats.includes(f)) : [...FORMATS];
  if (!o.formats.length) o.formats = [...FORMATS];
  if (!["title", "year", "added", "rating"].includes(o.sort)) o.sort = "title";
  o.orig = !!o.orig; o.stars = !!o.stars; return o;
}
function loadPrefs() { let p = {}; try { p = JSON.parse(localStorage.getItem(PKEY) || "{}"); } catch (e) {} return normPrefs(p); }
const myFormats = (extra = []) => FORMATS.filter(f => S.prefs.formats.includes(f) || extra.includes(f));

/* ---------- cópias ---------- */
const CONDS = ["Lacrado", "Excelente", "Muito bom", "Bom", "Regular", "Danificado"];
const EDITIONS = ["Padrão", "Steelbook", "Edição de colecionador", "Edição limitada", "Edição especial", "Edição estendida", "Mediabook", "Box / coleção", "Com luva (slipcover)"];
const REGIONS = ["Livre", "A", "B", "C", "1", "2", "3", "4", "5", "6"];
const DISTS = ["Versátil", "Obras-Primas do Cinema", "Classicline", "Imagem Filmes", "Paris Filmes", "Warner", "Universal", "Sony", "Paramount", "Disney", "Criterion", "Arrow", "Kino Lorber", "Vinegar Syndrome", "88 Films", "Eureka", "BFI", "Shout! Factory"];
const cid = () => Math.random().toString(36).slice(2, 9);
const isSteel = c => /steel/i.test((c && c.ed) || "");
const isSpecial = c => !!(c && c.ed && !/^padr/i.test(c.ed));
function normCopies(m) {
  const s = (v, n) => v ? String(v).trim().slice(0, n) || null : null;
  const mk = (c, id) => ({ id: String(id || c.id || cid()).slice(0, 24), f: c.f, ed: s(c.ed, 60), dist: s(c.dist, 60), reg: s(c.reg, 20), cond: CONDS.includes(c.cond) ? c.cond : null, ean: /^\d{8,14}$/.test(String(c.ean || "")) ? String(c.ean) : null, note: s(c.note, 300), loc: s(c.loc, 80), price: c.price !== null && c.price !== undefined && c.price !== "" && Number.isFinite(+c.price) && +c.price >= 0 ? Math.round(+c.price * 100) / 100 : null, store: s(c.store, 60), buy: /^\d{4}-\d{2}-\d{2}$/.test(c.buy || "") ? c.buy : null, leg: c.leg === 1 || c.leg === true ? 1 : c.leg === 0 || c.leg === false ? 0 : null, dub: c.dub === 1 || c.dub === true ? 1 : c.dub === 0 || c.dub === false ? 0 : null, loan: c.loan && c.loan.to ? { to: String(c.loan.to).slice(0, 60), since: /^\d{4}-\d{2}-\d{2}$/.test(c.loan.since || "") ? c.loan.since : null } : null, status: c.status === "pre" ? "pre" : null, swap: ["troca", "venda", "troca ou venda"].includes(c.swap) ? c.swap : null, box: s(c.box, 120), seasons: s(c.seasons, 60), at: Number.isFinite(+c.at) && +c.at > 0 ? +c.at : null });
  if (Array.isArray(m.copies)) {
    let cps = m.copies.filter(c => c && FORMATS.includes(c.f)).slice(0, 30).map(c => mk(c));
    if (Array.isArray(m.formats)) {
      const want = FORMATS.filter(f => m.formats.includes(f)), have = new Set(cps.map(c => c.f));
      if (want.length !== have.size || want.some(f => !have.has(f))) { cps = cps.filter(c => want.includes(c.f)); for (const f of want) if (!have.has(f)) cps.push(mk({ f, at: Date.now() })); }
    }
    return cps;
  }
  const fs = Array.isArray(m.formats) ? FORMATS.filter(f => m.formats.includes(f)) : [];
  const eans = Array.isArray(m.eans) ? m.eans.filter(e => e && /^\d{8,14}$/.test(String(e.c))) : [];
  const used = new Set();
  const cps = fs.map(f => { const k = eans.findIndex((e, i) => !used.has(i) && e.f === f); if (k >= 0) used.add(k); return mk({ f, ean: k >= 0 ? eans[k].c : null, at: m.addedAt }, "l-" + f.replace(/\W/g, "")); });
  eans.forEach((e, i) => { if (used.has(i)) return; const c = cps.find(x => !x.ean); if (c) c.ean = String(e.c); });
  return cps;
}
const copiesOf = m => normCopies(m || {});
const withCopies = (m, cps) => ({ ...m, copies: cps, formats: FORMATS.filter(f => cps.some(c => c.f === f)) });
const copiesTxt = m => copiesOf(m).map(c => [c.f, isSpecial(c) ? c.ed : null].filter(Boolean).join(" ")).join(", ") || "formato não informado";
const distList = () => [...new Set([...[...S.movies.values()].flatMap(m => copiesOf(m).map(c => c.dist)).filter(Boolean), ...DISTS])];
function copiesBlock(id) {
  const box = el("div", { class: "copies" });
  const draw = editId => {
    const m = S.movies.get(id); if (!m) return; const cps = copiesOf(m);
    box.replaceChildren(el("div", { class: "cp-head" }, el("h3", { text: cps.length === 1 ? "Sua cópia" : cps.length ? `Suas ${cps.length} cópias` : "Nenhuma cópia registrada" }),
      editId === "new" ? null : el("button", { class: "btn ghost small", text: "+ Outra cópia", onclick: () => draw("new") })));
    for (const c of cps) box.append(c.id === editId ? copyForm(id, c, draw) : copyCard(c, () => draw(c.id)));
    if (editId === "new") box.append(copyForm(id, null, draw));
    refreshTicket(id);
  };
  draw(null); return box;
}
function copyCard(c, onEdit) {
  return el("button", { class: "cp " + fcls(c.f) + (isSteel(c) ? " steel" : ""), onclick: onEdit, "aria-label": `Editar cópia em ${c.f}` },
    el("span", { class: "cp-spine", "aria-hidden": "true" }),
    el("span", { class: "cp-main" },
      el("span", { class: "cp-t" }, el("span", { class: "badge " + fcls(c.f), text: c.f === "4K UHD" ? "4K" : c.f }), " ", c.ed || "Edição padrão"),
      el("span", { class: "cp-s", text: [c.dist, c.reg ? `Região ${c.reg}` : null, c.cond].filter(Boolean).join(" · ") || "Toque para anotar distribuidora, região e estado" }),
      c.ean ? el("span", { class: "cp-s mono", text: "Código " + c.ean }) : null,
      c.note ? el("span", { class: "cp-s", text: c.note }) : null),
    el("span", { class: "cp-edit", text: "Editar" }));
}
function copyForm(id, c, draw) {
  const isNew = !c; const c0 = c || { f: S.addFmt };
  const fsel = el("select", {}, myFormats([c0.f]).map(f => el("option", { value: f, text: f }))); fsel.value = c0.f;
  const dl = (lid, arr) => el("datalist", { id: lid }, arr.map(v => el("option", { value: v })));
  const field = (lab, input, wide) => el("label", { class: "f small" + (wide ? " wide" : "") }, lab, input);
  const ed = el("input", { type: "text", list: "cp-ed", value: c0.ed || "", placeholder: "Padrão, Steelbook…", maxlength: "60" });
  const dist = el("input", { type: "text", list: "cp-dist", value: c0.dist || "", placeholder: "Ex.: Versátil", maxlength: "60" });
  const reg = el("input", { type: "text", list: "cp-reg", value: c0.reg || "", placeholder: "A, B, 1, 4, Livre", maxlength: "20" });
  const cond = el("select", {}, el("option", { value: "", text: "Não informado" }), CONDS.map(v => el("option", { value: v, text: v }))); cond.value = c0.cond || "";
  const ean = el("input", { type: "text", inputmode: "numeric", value: c0.ean || "", placeholder: "Só números", maxlength: "14" });
  const note = el("input", { type: "text", value: c0.note || "", placeholder: "Ex.: com luva, encarte, autografado", maxlength: "300" });
  const quick = el("div", { class: "chips" }, ["Steelbook", "Edição de colecionador", "Edição limitada", "Mediabook"].map(v => el("button", { type: "button", class: "chip", text: v, onclick: () => { ed.value = v; } })));
  const save = async () => {
    const cur0 = S.movies.get(id); if (!cur0) return; const cps = copiesOf(cur0);
    const code = ean.value.replace(/\D/g, "");
    if (code && !/^\d{8,14}$/.test(code)) { toast("O código de barras tem de 8 a 14 dígitos."); return; }
    const nc = { id: isNew ? cid() : c.id, f: fsel.value, ed: ed.value.trim() || null, dist: dist.value.trim() || null, reg: reg.value.trim() || null, cond: cond.value || null, ean: code || null, note: note.value.trim() || null, at: isNew ? Date.now() : c.at };
    try { await put(withCopies(cur0, isNew ? [...cps, nc] : cps.map(x => x.id === c.id ? nc : x))); render(); draw(null); toast(isNew ? "Cópia adicionada" : "Cópia salva"); }
    catch (e) { toast("Não consegui salvar a cópia."); }
  };
  let formEl = null;
  const remove = async () => {
    const cur0 = S.movies.get(id); if (!cur0) return;
    if (copiesOf(cur0).length === 1 && formEl && !formEl.querySelector(".cp-confirm")) {
      formEl.append(el("div", { class: "cp-confirm" }, el("p", { text: "É a única cópia deste filme. Quer tirar o filme da coleção também?" }),
        el("div", { class: "row" }, el("button", { class: "btn danger small", text: "Tirar o filme da coleção", onclick: () => removeWithUndo(S.movies.get(id)) }),
          el("button", { class: "btn ghost small", text: "Só apagar a cópia", onclick: doRemove }))));
      return;
    }
    doRemove();
  };
  const doRemove = async () => {
    const cur0 = S.movies.get(id); if (!cur0) return;
    try {
      await put(withCopies(cur0, copiesOf(cur0).filter(x => x.id !== c.id))); render(); draw(null);
      toast("Cópia removida", { label: "Desfazer", fn: async () => { const m2 = S.movies.get(id); if (m2) { await put(withCopies(m2, [...copiesOf(m2), c])); render(); draw(null); } } });
    } catch (e) { toast("Não consegui remover a cópia."); }
  };
  return formEl = el("div", { class: "cp-form" },
    el("div", { class: "cp-grid" }, field("Formato", fsel), field("Estado", cond),
      el("div", { class: "wide" }, field("Edição", ed), quick),
      field("Distribuidora", dist), field("Região", reg), field("Código de barras", ean), field("Observação", note)),
    dl("cp-ed", EDITIONS), dl("cp-dist", distList()), dl("cp-reg", REGIONS),
    el("div", { class: "row" },
      el("button", { class: "btn small", text: isNew ? "Adicionar cópia" : "Salvar cópia", onclick: save }),
      el("button", { class: "btn ghost small", text: "Cancelar", onclick: () => draw(null) }),
      isNew ? null : el("button", { class: "btn danger small", text: "Remover cópia", onclick: remove })));
}

/* ---------- notas ---------- */
const normRating = v => { const n = Math.round(+v); return Number.isFinite(n) && n >= 1 && n <= 10 ? n : null; };
const fmtRating = r => !r ? "" : S.prefs.stars ? "★".repeat(Math.floor(r / 2)) + (r % 2 ? "½" : "") : `${r}/10`;
const fmtRatingShort = r => S.prefs.stars ? `★ ${(r / 2).toLocaleString("pt-BR")}` : `★ ${r}/10`;
const rateLabel = n => S.prefs.stars ? (n % 2 ? (n > 1 ? Math.floor(n / 2) + "½" : "½") : String(n / 2)) : String(n);
const rbucket = r => !r ? "0" : r >= 9 ? "9" : r >= 7 ? "7" : r >= 5 ? "5" : "1";
const RBL = () => S.prefs.stars ? { "9": "★ 4½ a 5", "7": "★ 3½ a 4", "5": "★ 2½ a 3", "1": "★ até 2", "0": "Sem nota" } : { "9": "Nota 9 ou 10", "7": "Nota 7 ou 8", "5": "Nota 5 ou 6", "1": "Nota até 4", "0": "Sem nota" };
const fmtAvg = arr => { const a = arr.reduce((s, m) => s + m.rating, 0) / arr.length; return (S.prefs.stars ? a / 2 : a).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
const parseNum = v => parseFloat(String(v ?? "").replace(",", "."));
function guessScale(vals) { const n = vals.map(parseNum).filter(x => Number.isFinite(x) && x > 0); if (!n.length) return "10"; const mx = Math.max(...n); return mx <= 5 ? "5" : mx <= 10 ? "10" : "100"; }
const toRating = (v, scale) => { const n = parseNum(v); if (!(n > 0)) return null; return normRating(scale === "5" ? n * 2 : scale === "100" ? n / 10 : n); };
function ratingBlock(id) {
  const RW = r => !r ? "Toque ou deslize para dar a nota" : r <= 2 ? "Não gostei" : r <= 4 ? "Fraco" : r <= 6 ? "Ok" : r === 7 ? "Bom" : r === 8 ? "Muito bom" : r === 9 ? "Ótimo" : "Obra-prima";
  const RC = r => r <= 4 ? "#C0614F" : r <= 6 ? "#D08A3A" : r <= 8 ? "#E39B2D" : "#F2B934";
  let val = (S.movies.get(id) || {}).rating || null, shown;
  const num = el("b", { class: "rate-num" }), word = el("span", { class: "rate-word" });
  const btns = Array.from({ length: 10 }, (_, i) => el("button", { class: "rate-b", type: "button", role: "radio", "aria-label": `Nota ${i + 1} de 10`, text: rateLabel(i + 1) }));
  const row = el("div", { class: "rate-row", role: "radiogroup", "aria-label": "Nota de 1 a 10" }, btns);
  const wrap = el("div", { class: "rate" }, el("div", { class: "rate-h" }, el("div", {}, el("span", { class: "f", text: "Sua nota" }), word), num), row);
  const paint = (r, from) => {
    const c = r ? RC(r) : "";
    btns.forEach((b, i) => {
      const n = i + 1;
      b.style.setProperty("--rc", c);
      b.style.transitionDelay = from !== undefined ? `${Math.abs(n - (from || 0)) * 18}ms` : "0ms";
      b.classList.toggle("on", !!r && n <= r); b.setAttribute("aria-checked", String(r === n));
    });
    num.textContent = r ? fmtRating(r) : "–"; num.style.color = c; word.textContent = RW(r);
    if (r !== shown && shown !== undefined) {
      num.classList.remove("bump"); void num.offsetWidth; num.classList.add("bump");
      const bt = r && btns[r - 1]; if (bt) { bt.classList.remove("pop"); void bt.offsetWidth; bt.classList.add("pop"); }
    }
    shown = r;
  };
  const burst = () => { for (let k = 0; k < 10; k++) { const sp = el("i", { class: "rate-spark", style: `--a:${k * 36}deg` }); num.append(sp); setTimeout(() => sp.remove(), 750); } };
  const commit = async r => {
    const prev = val; if (r === prev) { paint(r); return; }
    val = r; if (shown !== r) paint(r, prev);
    navigator.vibrate && navigator.vibrate(r ? 18 : 8);
    if (r >= 9) burst();
    const m = S.movies.get(id); if (!m) return;
    try { await put({ ...m, rating: r }); refreshTicket(id); render(); }
    catch (e) { val = prev; paint(prev); toast("Não consegui salvar a nota."); }
  };
  // tocar, deslizar o dedo pela régua ou passar o mouse
  let drag = null;
  const at = x => { const b = row.getBoundingClientRect(); return Math.max(1, Math.min(10, Math.ceil((x - b.left) / b.width * 10))); };
  row.addEventListener("pointerdown", e => { const n = at(e.clientX); drag = { moved: false, last: n }; try { row.setPointerCapture(e.pointerId); } catch (x) {} paint(n, shown); e.preventDefault(); });
  row.addEventListener("pointermove", e => {
    const n = at(e.clientX);
    if (drag) { if (n !== drag.last) { drag.moved = true; drag.last = n; paint(n); navigator.vibrate && navigator.vibrate(4); } }
    else if (e.pointerType === "mouse" && n !== shown) paint(n);
  });
  row.addEventListener("pointerup", () => { if (!drag) return; const d = drag; drag = null; commit(!d.moved && d.last === val ? null : d.last); });
  row.addEventListener("pointercancel", () => { drag = null; paint(val); });
  row.addEventListener("pointerleave", () => { if (!drag) paint(val); });
  row.addEventListener("click", e => { if (e.detail !== 0) return; const i = btns.indexOf(e.target.closest(".rate-b")); if (i >= 0) commit(i + 1 === val ? null : i + 1); });
  paint(val);
  return wrap;
}
(() => {
  const st = document.createElement("style");
  st.textContent = `.rate{border-radius:14px;padding:.8rem .9rem}
.rate-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:.6rem}
.rate-h .f{display:block;margin:0}.rate-word{display:block;font-size:.88rem;color:var(--ink-2);min-height:1.2em}
.rate-num{font-family:"Barlow Condensed",sans-serif;font-size:2.1rem;line-height:1;position:relative;transition:color .25s;min-width:2.5ch;text-align:right}
.rate-num.bump{animation:rbump .38s cubic-bezier(.3,1.7,.5,1)}
@keyframes rbump{0%{transform:scale(.8)}55%{transform:scale(1.2)}100%{transform:none}}
.toast{pointer-events:none}.toast .toast-act{pointer-events:auto}
.rate-row{touch-action:none;gap:4px;-webkit-user-select:none;user-select:none;cursor:pointer}
.rate-b{min-height:44px;transition:background-color .22s ease,color .22s ease,transform .25s cubic-bezier(.3,1.6,.5,1)}
.rate-b.on{background:var(--rc,var(--uhd-gold));color:#1d1610}
.rate-b.pop{animation:rpop .38s cubic-bezier(.3,1.8,.5,1)}
@keyframes rpop{0%{transform:none}45%{transform:scale(1.3) translateY(-4px)}100%{transform:none}}
.rate-spark{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#F2B934;pointer-events:none;animation:rspark .75s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes rspark{0%{transform:rotate(var(--a)) translateX(4px) scale(1);opacity:1}100%{transform:rotate(var(--a)) translateX(38px) scale(.2);opacity:0}}`;
  document.head.append(st);
})();
async function applyRatings(list, quiet) {
  const best = new Map();
  for (const w of list) { if (!w.rating) continue; const ex = findExisting(w.title, w.year); if (ex) best.set(ex.id, w.rating); }
  const upd = []; for (const [id, r] of best) { const ex = S.movies.get(id); if (ex && ex.rating !== r) upd.push({ ...ex, rating: r }); }
  if (upd.length) { await putMany(upd); render(); }
  if (!quiet || upd.length) toast(upd.length ? `${upd.length} ${upd.length === 1 ? "nota importada" : "notas importadas"}` : "Nenhuma nota nova para os filmes da coleção");
  return upd.length;
}

/* ---------- lista de desejos ---------- */
const WKEY = "estante.wish.v1";
const PRIOS = ["Alta", "Média", "Baixa"];
const money = v => (+v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
async function pool(list, fn, n) { n = n || (S.mode === "db" ? 4 : 1); let i = 0; const out = []; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; try { out[k] = await fn(list[k]); } catch (e) {} } })); return out; }
function cleanWish(w) {
  return { cid: w.cid ? String(w.cid).slice(0, 24) : null, title: String(w.title || "").slice(0, 300), titlePt: w.titlePt ? String(w.titlePt).slice(0, 300) : null, year: Number.isFinite(+w.year) && +w.year > 1870 ? +w.year : null,
    director: w.director ? String(w.director).slice(0, 200) : null, genres: Array.isArray(w.genres) ? w.genres.map(String).slice(0, 4) : [], pal: validPal(w.pal || w.palette),
    f: FORMATS.includes(w.f) ? w.f : null, prio: PRIOS.includes(w.prio) ? w.prio : "Média", price: Number.isFinite(+w.price) && +w.price > 0 ? Math.round(+w.price * 100) / 100 : null,
    note: w.note ? String(w.note).slice(0, 300) : null, src: String(w.src || "manual").slice(0, 20), addedAt: +w.addedAt || Date.now(), demo: !!w.demo, enriched: !!(w.enriched || w.director) };
}
function saveWishLocal() { if (S.mode !== "local") return; try { localStorage.setItem(WKEY, JSON.stringify([...S.wish.values()])); } catch (e) {} }
function loadWishLocal() { try { const a = JSON.parse(localStorage.getItem(WKEY) || "[]"); for (const w of a) if (w && w.id) S.wish.set(w.id, w); } catch (e) {} }
async function putWish(w) { const id = w.id || slug(w.title, w.year); const d = cleanWish(w); S.wish.set(id, { id, ...d }); if (S.mode === "db") await S.wcol.doc(id).set(d); else saveWishLocal(); return id; }
async function delWish(id) { S.wish.delete(id); if (S.mode === "db") await S.wcol.doc(id).delete(); else saveWishLocal(); }
function findWish(title, year) {
  if (!title) return null;
  const id = slug(title, year); if (S.wish.has(id)) return S.wish.get(id);
  const n = norm(title); if (!n) return null;
  for (const w of S.wish.values()) if ((norm(w.title) === n || norm(w.titlePt) === n) && (!year || !w.year || Math.abs(w.year - year) <= 1)) return w;
  return null;
}
async function addWish(x) {
  if (findWish(x.title, x.year) || (x.titlePt && findWish(x.titlePt, x.year))) { toast("Já está na lista de desejos"); return null; }
  try { const id = await putWish({ ...x, addedAt: Date.now() }); render(); toast("Guardado na lista de desejos", { label: "Ver", fn: () => { S.wtab = "wish"; location.hash = "#lacunas"; renderDesejos(); } }); return id; }
  catch (e) { toast("Não consegui guardar. Tente de novo."); return null; }
}
async function fulfillWish(title, year, fmts) {
  const w = findWish(title, year); if (!w) return false;
  if (w.f && fmts && fmts.length && !fmts.includes(w.f)) return false;
  try { await delWish(w.id); return true; } catch (e) { return false; }
}
function wishSorted() { const P = { "Alta": 0, "Média": 1, "Baixa": 2 }; return [...S.wish.values()].sort((a, b) => (P[a.prio] ?? 1) - (P[b.prio] ?? 1) || (b.addedAt || 0) - (a.addedAt || 0)); }
function renderDesejos() {
  const g = S.wtab === "gaps";
  $("#wt-wish").setAttribute("aria-selected", String(!g)); $("#wt-gaps").setAttribute("aria-selected", String(g));
  $("#w-pane").classList.toggle("hidden", g); $("#g-pane").classList.toggle("hidden", !g);
  $("#c-wish").textContent = S.wish.size;
  if (g) renderGapsOwn(); else { renderWish(); setTimeout(enrichWish, 400); }
}
function wishFiltered() {
  const F = S.wf, q = norm(F.q);
  return wishSorted().filter(w => (!F.fmt || (F.fmt === "any" ? !w.f : w.f === F.fmt)) && (!F.prio || w.prio === F.prio) && (!F.price || w.price)
    && (!q || [w.title, w.titlePt, w.director, w.note, w.year].some(v => norm(v).includes(q))));
}
function renderWishTools() {
  let box = document.querySelector("#wish-tools");
  if (!box) {
    box = el("div", { id: "wish-tools", class: "wtools" });
    const qi = el("input", { type: "search", id: "wf-q", placeholder: "Procurar nos desejos", "aria-label": "Procurar nos desejos", autocomplete: "off" });
    qi.addEventListener("input", () => { S.wf.q = qi.value; renderWish(); });
    box.append(qi, el("div", { id: "wf-chips", class: "wf-chips" }),
      el("div", { class: "row", style: "margin:.2rem 0 .3rem" },
        el("button", { class: "btn small", id: "btn-wvend", text: "Mostrar a um vendedor", onclick: openVendor })));
    $("#wish-list").before(box);
  }
  const all = [...S.wish.values()]; box.classList.toggle("hidden", !all.length);
  const chips = box.querySelector("#wf-chips"); chips.replaceChildren();
  const grp = (opts, isOn, set) => el("div", { class: "chips" }, opts.map(([v, l]) => el("button", { class: "chip", "aria-pressed": String(isOn(v)), text: l, onclick: () => { set(v); renderWish(); } })));
  const fmts = FORMATS.filter(f => all.some(w => w.f === f));
  const fo = [["", "Todos os formatos"], ...fmts.map(f => [f, f]), ...(all.some(w => !w.f) ? [["any", "Qualquer formato"]] : [])];
  if (fo.length > 2) chips.append(grp(fo, v => S.wf.fmt === v, v => S.wf.fmt = v));
  const pr = PRIOS.filter(p => all.some(w => w.prio === p));
  const po = [["", "Todas as prioridades"], ...pr.map(p => [p, p])];
  const extra = all.some(w => w.price) ? [el("button", { class: "chip", "aria-pressed": String(S.wf.price), text: "Com preço-alvo", onclick: () => { S.wf.price = !S.wf.price; renderWish(); } })] : [];
  if (pr.length > 1 || extra.length) { const g = pr.length > 1 ? grp(po, v => S.wf.prio === v, v => S.wf.prio = v) : el("div", { class: "chips" }); g.append(...extra); chips.append(g); }
}
function renderWish() {
  if (!S.wf) S.wf = { q: "", fmt: "", prio: "", price: false };
  renderWishTools();
  const ul = $("#wish-list"); ul.replaceChildren(); const arr = wishFiltered(); const total = S.wish.size;
  const fs = $("#wish-fmt"); const keep = fs.value;
  fs.replaceChildren(el("option", { value: "", text: "Qualquer formato" }), myFormats().map(f => el("option", { value: f, text: "Quero em " + f }))); fs.value = keep || "";
  const sum = $("#wish-sum");
  if (!total) { sum.textContent = ""; ul.append(el("li", {}, emptyArt("Nenhum desejo ainda. Guarde aqui o que você quer comprar, ou mande filmes das Lacunas."))); return; }
  const np = arr.filter(w => w.price); const tot = np.reduce((n, w) => n + w.price, 0);
  const filt = arr.length !== total;
  sum.textContent = [filt ? `${arr.length} de ${total} filmes` : (total === 1 ? "1 filme" : `${total} filmes`), np.length ? `${money(tot)} em preços-alvo${np.length < arr.length ? ` (${np.length} com preço)` : ""}` : null].filter(Boolean).join(", ");
  const vb = document.querySelector("#btn-wvend"); if (vb) { vb.textContent = filt ? `Mostrar estes ${arr.length} a um vendedor` : "Mostrar a um vendedor"; vb.disabled = !arr.length; }
  if (!arr.length) { ul.append(el("li", {}, emptyArt("Nenhum desejo com esses filtros.", el("button", { class: "btn ghost small", text: "Limpar filtros", onclick: () => { S.wf = { q: "", fmt: "", prio: "", price: false }; const qi = document.querySelector("#wf-q"); if (qi) qi.value = ""; renderWish(); } })))); return; }
  for (const [k, w] of arr.entries()) {
    const ex = findExisting(w.title, w.year);
    ul.append(el("li", { class: "anim-up", style: `--i:${Math.min(k, 12)}` }, el("button", { class: "item", "data-wid": w.id, onclick: () => openWish(w.id) },
      poster({ ...w, formats: w.f ? [w.f] : [] }, "mini"),
      el("div", { class: "grow" }, el("div", { class: "t", text: displayTitle(w) }), el("div", { class: "s", text: [w.year, w.director, ex ? `você tem em ${copiesTxt(ex)}` : null, w.note].filter(Boolean).join(", ") })),
      el("div", { class: "badges" }, w.prio === "Alta" ? el("span", { class: "badge prio", text: "Alta" }) : null, w.f ? el("span", { class: "badge " + fcls(w.f), text: w.f === "4K UHD" ? "4K" : w.f }) : null, w.price ? el("span", { class: "badge f-none", text: money(w.price) }) : null))));
  }
}
function openWish(id) {
  const w = S.wish.get(id); if (!w) return;
  const ex = findExisting(w.title, w.year);
  const fsel = el("select", {}, el("option", { value: "", text: "Qualquer formato" }), myFormats(w.f ? [w.f] : []).map(f => el("option", { value: f, text: f }))); fsel.value = w.f || "";
  let prio = w.prio; const pchips = el("div", { class: "chips" });
  const drawP = () => pchips.replaceChildren(...PRIOS.map(p => el("button", { class: "chip", "aria-pressed": String(prio === p), text: p, onclick: () => { prio = p; drawP(); } }))); drawP();
  const price = el("input", { type: "number", min: "0", step: "0.01", inputmode: "decimal", value: w.price ?? "", placeholder: "Ex.: 79,90" });
  const note = el("input", { type: "text", value: w.note || "", placeholder: "Ex.: só a edição com luva", maxlength: "300" });
  const save = async () => { try { await putWish({ ...w, f: fsel.value || null, prio, price: +price.value || null, note: note.value.trim() || null }); closeSheet(); render(); toast("Salvo"); } catch (e) { toast("Não consegui salvar."); } };
  const bought = async () => {
    if (!fsel.value) { toast("Escolha acima o formato que você comprou."); fsel.focus(); return; }
    const f = fsel.value;
    const base = { title: w.title, titlePt: w.titlePt, year: w.year, director: w.director, genres: w.genres, pal: w.pal, formats: [f], copies: [{ f, at: Date.now() }], forceCopy: true, addedAt: Date.now() };
    try {
      const exNow = findExisting(w.title, w.year); await put(exNow ? mergeInto(exNow, base) : base); await delWish(w.id);
      const fly = flyPrep(document.querySelector(`#wish-list [data-wid="${CSS.escape(w.id)}"] .poster`)); closeSheet(); render(); flyToShelf(fly);
      toast(`Foi para a estante, em ${f}`, { label: "Ver ficha", fn: () => { const m = findExisting(w.title, w.year); if (m) openDetail(m.id); } });
      if (S.sample && !exNow) enrich();
    } catch (e) { toast("Não consegui mover para a estante."); }
  };
  const remove = async () => { const copy = { ...w }; try { await delWish(w.id); closeSheet(); render(); toast("Saiu da lista", { label: "Desfazer", fn: async () => { await putWish(copy); render(); } }); } catch (e) { toast("Não consegui tirar."); } };
  openSmallSheet(displayTitle(w),
    el("p", { class: "muted small", text: [w.year, w.director, ex ? `Você já tem em ${copiesTxt(ex)}` : null].filter(Boolean).join(", ") }),
    el("div", { class: "stack" },
      el("label", { class: "f small" }, "Formato que você quer", fsel),
      el("div", {}, el("div", { class: "f small", text: "Prioridade" }), pchips),
      el("label", { class: "f small" }, "Preço-alvo (R$)", price),
      el("label", { class: "f small" }, "Observação", note),
      el("div", { class: "row" }, el("button", { class: "btn", text: "Salvar", onclick: save }), el("button", { class: "btn ghost", text: "Comprei", onclick: bought }), el("button", { class: "btn danger small", text: "Tirar da lista", onclick: remove }))));
}
function wantOther(m) {
  const w = findWish(m.title, m.year); if (w) { openWish(w.id); return; }
  const have = new Set(m.formats || []); const opts = myFormats().filter(f => !have.has(f));
  openSmallSheet("Quero este filme em…",
    el("p", { class: "small muted", text: `Você tem em ${copiesTxt(m)}. Fica na lista de desejos, e o Modo loja avisa quando encontrar.` }),
    el("div", { class: "chips" }, (opts.length ? opts : myFormats()).map(f => el("button", { class: "chip", text: f, onclick: async () => { await addWish({ title: m.title, titlePt: m.titlePt, year: m.year, director: m.director, genres: m.genres, pal: m.pal, f, src: "ficha" }); closeSheet(); } }))));
}
async function addWishTitles() {
  const lines = $("#wish-titles").value.split("\n").map(s => s.trim()).filter(Boolean).slice(0, 40);
  if (!lines.length) { toast("Digite pelo menos um título."); return; }
  const f = $("#wish-fmt").value || null; const btn = $("#btn-wish"); btn.disabled = true; btn.textContent = "Guardando…";
  let items = null;
  if (S.sample) {
    try {
      const r = await S.sample.json(`Identifique cada filme desta lista digitada por um colecionador brasileiro (pode ter título em português, erros de digitação ou ano junto). Uma entrada por linha:\n${lines.map((l, i) => `${i}: ${l}`).join("\n")}\nResponda só com JSON no formato {"movies":[{"i": número da linha; ${ITEM_SCHEMA}}]}, na mesma ordem, um item por linha.`, { cache: false });
      items = (r?.movies || []).filter(x => x && x.title).map(x => ({ title: x.title, titlePt: x.titlePt || null, year: +x.year || null, director: x.director || null, genres: x.genres || [], pal: validPal(x.palette) }));
    } catch (e) { if (e?.code !== "cancelled") toast(sampleMsg(e?.code)); }
  }
  if (!items || !items.length) items = lines.map(l => { const y = (l.match(/\b(19|20)\d{2}\b/) || [])[0]; return { title: l.replace(/\b(19|20)\d{2}\b/, "").trim(), year: y ? +y : null }; });
  const todo = []; let owned = 0, dup = 0;
  for (const x of items) { if (findWish(x.title, x.year)) { dup++; continue; } const ex = findExisting(x.title, x.year); if (ex && (!f || (ex.formats || []).includes(f))) { owned++; continue; } todo.push({ ...x, f, src: "manual", addedAt: Date.now() }); }
  const added = (await pool(todo, putWish)).filter(Boolean);
  btn.disabled = false; btn.textContent = "Guardar"; $("#wish-titles").value = ""; render();
  toast([added.length === 1 ? "1 filme guardado" : `${added.length} filmes guardados`, owned ? `${owned} você já tem` : null, dup ? `${dup} já estavam na lista` : null].filter(Boolean).join(", "),
    added.length ? { label: "Desfazer", fn: async () => { await pool(added, delWish); render(); } } : null);
}
async function importWatchlist(file) {
  if (!file) return;
  try {
    let text;
    if (/\.zip$/i.test(file.name) || file.type.includes("zip")) {
      if (!window.JSZip) { toast("Não consegui abrir .zip aqui. Envie o watchlist.csv."); return; }
      const z = await JSZip.loadAsync(file); const f = z.file("watchlist.csv"); if (!f) { toast("Esse .zip não tem watchlist.csv."); return; }
      text = await f.async("string");
    } else text = await readText(file);
    const t = readTable(text); const H = t.header.map(h => h.toLowerCase());
    const iN = H.findIndex(h => COLS.title.test(h)), iY = H.findIndex(h => COLS.year.test(h));
    if (iN < 0) { toast("Não encontrei a coluna de título."); return; }
    const todo = []; let skip = 0;
    for (const r of t.rows) { const title = (r[iN] || "").trim(); if (!title) continue; const year = iY >= 0 ? (+(String(r[iY]).match(/\d{4}/) || [])[0] || null) : null; if (findWish(title, year) || findExisting(title, year)) { skip++; continue; } todo.push({ title, year, src: "letterboxd", prio: "Baixa", addedAt: Date.now() }); }
    const added = (await pool(todo, putWish)).filter(Boolean); render();
    toast(`${added.length} filmes da watchlist guardados${skip ? `, ${skip} pulados (já tem ou já estavam)` : ""}`, added.length ? { label: "Desfazer", fn: async () => { await pool(added, delWish); render(); } } : null);
  } catch (e) { toast("Não consegui ler esse arquivo."); }
}
async function exportWish() {
  if (!S.wf) S.wf = { q: "", fmt: "", prio: "", price: false };
  const arr = wishFiltered(); if (!arr.length) { toast("A lista de desejos está vazia."); return; }
  const lines = [["Title", "Year", "Directors", "Review"].join(",")];
  for (const w of arr) lines.push([w.title, w.year || "", w.director || "", [w.f ? `Quero em ${w.f}` : null, w.prio !== "Média" ? `Prioridade ${String(w.prio).toLowerCase()}` : null, w.price ? `Preço-alvo ${money(w.price)}` : null, w.note].filter(Boolean).join(". ")].map(csvCell).join(","));
  await saveFile(`minha-estante-virtual-desejos-${hojeISO()}.csv`, lines.join("\n"), `${arr.length} desejos exportados`);
}
async function exportCopies() {
  const all = [...S.movies.values()].sort(byTitle); if (!all.length) { toast("A coleção está vazia."); return; }
  const H = ["Título", "Título no Brasil", "Ano", "Formato", "Edição", "Distribuidora", "Região", "Estado", "Código de barras", "Observação da cópia", "Nota (1-10)"];
  const rows = []; for (const m of all) for (const c of copiesOf(m)) rows.push([m.title, m.titlePt || "", m.year || "", c.f, c.ed || "", c.dist || "", c.reg || "", c.cond || "", c.ean || "", c.note || "", m.rating || ""]);
  const csv = "﻿" + [H, ...rows].map(r => r.map(csvCell).join(",")).join("\n");
  await saveFile(`minha-estante-virtual-copias-${hojeISO()}.csv`, csv, `${rows.length} cópias exportadas`);
}

/* ---------- primeira abertura e exemplo ---------- */
const OB_IC = {
  imp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/></svg>',
  bar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5v14M7 5v14M10.5 5v14M13 5v14M17 5v14M20 5v14"/></svg>',
  txt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 6h14M5 11h14M5 16h9"/></svg>'
};
function togglePrefFormat(v) {
  const P = S.prefs;
  if (P.formats.includes(v)) { if (P.formats.length === 1) { toast("Deixe pelo menos um formato."); return; } P.formats = P.formats.filter(x => x !== v); }
  else P.formats = FORMATS.filter(f => P.formats.includes(f) || f === v);
  if (!P.formats.includes(S.addFmt)) { S.addFmt = P.formats.includes("Blu-ray") ? "Blu-ray" : P.formats[P.formats.length - 1]; P.addFmt = S.addFmt; }
  savePrefs(); renderAddFmt();
}
let obKey = "";
function renderOnboard() {
  const box = $("#onboard"); const show = S.loaded && !S.movies.size;
  document.body.classList.toggle("is-empty", show); box.classList.toggle("hidden", !show);
  if (!show) { box.replaceChildren(); obKey = ""; return; }
  const barOK = S.imgOK || ("BarcodeDetector" in window);
  const key = [S.imgOK, barOK, S.prefs.formats.join(), S.mode].join("|"); if (key === obKey) return; obKey = key;
  const opt = (cls, ic, title, sub, fn) => { const i = el("span", { class: "ob-ic", "aria-hidden": "true" }); i.innerHTML = OB_IC[ic]; return el("button", { class: "ob-opt anim-up " + cls, onclick: fn }, i, el("span", {}, el("b", { text: title }), el("small", { text: sub }))); };
  const art = emptyArt(""); art.querySelector("p")?.remove();
  box.replaceChildren(
    el("div", { class: "ob-hero" }, art, el("h2", { text: "Sua estante começa aqui" }), el("p", { class: "muted", text: "Escolha por onde começar. Dá para misturar os jeitos depois." })),
    el("div", { class: "ob-step", text: "1. O que você coleciona?" }),
    el("div", { class: "chips" }, FORMATS.map(f => el("button", { class: "chip", "aria-pressed": String(S.prefs.formats.includes(f)), text: f, onclick: () => { togglePrefFormat(f); obKey = ""; renderOnboard(); } }))),
    el("div", { class: "ob-step", text: "2. Traga seus filmes" }),
    el("div", { class: "ob-opts" },
      opt("main", "imp", "Importar uma coleção", "Do Letterboxd (o .zip da exportação ou uma lista), de uma planilha ou de um backup. Notas e assistidos vêm junto.", () => { location.hash = "#dados"; $("#in-imp").click(); }),
      (S.imgOK || barOK) ? opt("", "cam", "Fotografar", S.imgOK ? "Uma capa, uma prateleira inteira ou o código de barras no verso. O app diz o que já está na coleção." : "Fotografe o código de barras no verso da caixa.", () => { location.hash = "#adicionar"; $("#in-cam").click(); }) : null,
      opt("", "txt", "Digitar os títulos", "Um por linha, com o ano se quiser.", () => { location.hash = "#adicionar"; setTimeout(() => $("#titles").focus(), 450); })),
    el("div", { class: "ob-foot" },
      el("p", { class: "small muted", text: "Quer ver como fica antes?" }),
      el("button", { class: "btn ghost", text: "Explorar com uma coleção de exemplo", onclick: loadDemo }),
      el("p", { class: "small muted", style: "margin-top:.8rem", text: S.mode === "db" ? "Tudo fica salvo na sua conta." : "Tudo fica salvo neste aparelho." })));
}
const DEMO = [
  { title: "Blade Runner", year: 1982, director: "Ridley Scott", genres: ["Ficção científica", "Suspense"], saga: "Blade Runner", runtime: 117, country: "Estados Unidos", language: "Inglês", rating: 10, watched: true, pal: ["#0B1C2C", "#F2A65A", "#3FA7D6"], copies: [{ f: "4K UHD", ed: "Steelbook" }, { f: "DVD", cond: "Bom" }] },
  { title: "Blade Runner 2049", year: 2017, director: "Denis Villeneuve", genres: ["Ficção científica", "Drama"], saga: "Blade Runner", runtime: 164, country: "Estados Unidos", language: "Inglês", rating: 9, watched: true, pal: ["#E8742A", "#1A0F08", "#F6D27A"], copies: [{ f: "Blu-ray" }] },
  { title: "The Lord of the Rings: The Fellowship of the Ring", titlePt: "O Senhor dos Anéis: A Sociedade do Anel", year: 2001, director: "Peter Jackson", genres: ["Fantasia", "Aventura"], saga: "O Senhor dos Anéis", runtime: 178, country: "Nova Zelândia", language: "Inglês", rating: 9, watched: true, copies: [{ f: "4K UHD" }, { f: "DVD", ed: "Edição estendida", cond: "Muito bom" }] },
  { title: "The Lord of the Rings: The Return of the King", titlePt: "O Senhor dos Anéis: O Retorno do Rei", year: 2003, director: "Peter Jackson", genres: ["Fantasia", "Aventura"], saga: "O Senhor dos Anéis", runtime: 201, country: "Nova Zelândia", language: "Inglês", rating: 10, watched: true, copies: [{ f: "4K UHD" }] },
  { title: "Spirited Away", titlePt: "A Viagem de Chihiro", year: 2001, director: "Hayao Miyazaki", genres: ["Animação", "Fantasia"], runtime: 125, country: "Japão", language: "Japonês", rating: 9, watched: true, pal: ["#C8402F", "#FFF4E0", "#2E6B5E"], copies: [{ f: "Blu-ray", ed: "Steelbook" }] },
  { title: "Alien", year: 1979, director: "Ridley Scott", genres: ["Terror", "Ficção científica"], saga: "Alien", runtime: 117, country: "Estados Unidos", language: "Inglês", rating: 8, watched: true, pal: ["#0E1410", "#D8E8C8", "#6FA35A"], copies: [{ f: "VHS", cond: "Regular" }, { f: "Blu-ray" }] },
  { title: "Jaws", titlePt: "Tubarão", year: 1975, director: "Steven Spielberg", genres: ["Suspense", "Aventura"], runtime: 124, country: "Estados Unidos", language: "Inglês", rating: 8, watched: true, copies: [{ f: "DVD" }] },
  { title: "Central do Brasil", year: 1998, director: "Walter Salles", genres: ["Drama"], runtime: 110, country: "Brasil", language: "Português", rating: 9, watched: true, copies: [{ f: "DVD", cond: "Muito bom" }] },
  { title: "Cidade de Deus", year: 2002, director: "Fernando Meirelles, Kátia Lund", genres: ["Crime", "Drama"], runtime: 130, country: "Brasil", language: "Português", watched: false, pal: ["#E2A13B", "#1E120A", "#B23A23"], copies: [{ f: "Blu-ray", ed: "Edição de colecionador" }] },
  { title: "Mad Max: Fury Road", titlePt: "Mad Max: Estrada da Fúria", year: 2015, director: "George Miller", genres: ["Ação", "Aventura"], saga: "Mad Max", runtime: 120, country: "Austrália", language: "Inglês", rating: 9, watched: true, pal: ["#E07A2E", "#14202B", "#3BA3C4"], copies: [{ f: "4K UHD", ed: "Steelbook" }] },
  { title: "In the Mood for Love", titlePt: "Amor à Flor da Pele", year: 2000, director: "Wong Kar-wai", genres: ["Romance", "Drama"], runtime: 98, country: "Hong Kong", language: "Cantonês", watched: false, pal: ["#7A1420", "#F6E3C8", "#D9A441"], copies: [{ f: "Blu-ray", ed: "Edição de colecionador" }] },
  { title: "Parasite", titlePt: "Parasita", year: 2019, director: "Bong Joon-ho", genres: ["Suspense", "Drama"], runtime: 132, country: "Coreia do Sul", language: "Coreano", rating: 10, watched: true, copies: [{ f: "Blu-ray" }] }
];
const DEMO_WISH = [
  { title: "The Lord of the Rings: The Two Towers", titlePt: "O Senhor dos Anéis: As Duas Torres", year: 2002, director: "Peter Jackson", genres: ["Fantasia", "Aventura"], f: "4K UHD", prio: "Alta", price: 129.9, note: "Fecha a trilogia em 4K" },
  { title: "Aliens", titlePt: "Aliens, o Resgate", year: 1986, director: "James Cameron", genres: ["Ação", "Ficção científica"], f: "Blu-ray", prio: "Média" }
];
async function loadDemo() {
  const now = Date.now();
  await putMany(DEMO.map((d, k) => ({ ...d, demo: true, enriched: true, enrichV: ENRICH_V, addedAt: now - k * 86400000, copies: d.copies.map(c => ({ ...c, at: now })) })));
  await pool(DEMO_WISH, w => putWish({ ...w, demo: true, src: "manual", addedAt: now }));
  render(); riseShelf(); toast("Coleção de exemplo carregada");
}
async function clearDemo() {
  const ms = [...S.movies.values()].filter(m => m.demo).map(m => m.id), ws = [...S.wish.values()].filter(w => w.demo).map(w => w.id);
  await pool(ms, del); await pool(ws, delWish); render(); toast("Exemplo apagado. A estante é sua.");
}
function renderDemoBar() {
  const n = [...S.movies.values()].filter(m => m.demo).length; const b = $("#demo-bar"); b.classList.toggle("hidden", !n);
  if (!n) { b.replaceChildren(); return; }
  b.replaceChildren(el("span", { text: `Coleção de exemplo com ${n} filmes. Explore à vontade; quando quiser, comece a sua.` }), el("button", { class: "btn small", text: "Apagar exemplo", onclick: clearDemo }));
}

/* ---------- configurações e sobre ---------- */
const APP_V = "0.10 (prévia)";
const SORTS = [["title", "Título"], ["year", "Ano"], ["added", "Recentes no app"], ["rating", "Nota"]];
function savePrefs() { try { localStorage.setItem(PKEY, JSON.stringify(S.prefs)); } catch (e) {} if (S.mode === "db" && S.meta) S.meta.doc("prefs").set(S.prefs).catch(() => {}); }
function applyPrefs() {
  const mf = myFormats(); S.addFmt = mf.includes(S.prefs.addFmt) ? S.prefs.addFmt : (mf.includes("Blu-ray") ? "Blu-ray" : mf[0]);
  S.sort = S.prefs.sort; $("#sort").value = S.sort; renderAddFmt();
}
function renderPrefs() {
  const box = $("#prefs"); box.replaceChildren(); const P = S.prefs;
  const grp = (t, s, ...cards) => el("div", { class: "dgroup" }, el("div", { class: "dhead" }, el("span", { text: t }), s ? el("small", { text: s }) : null), ...cards);
  const chipRow = (opts, isOn, fn) => el("div", { class: "chips" }, opts.map(([v, l]) => el("button", { class: "chip", "aria-pressed": String(isOn(v)), text: l, onclick: () => { fn(v); savePrefs(); renderPrefs(); render(); } })));
  const item = (title, sub, ...kids) => el("div", { class: "pref" }, el("h3", { text: title }), sub ? el("p", { class: "small muted", text: sub }) : null, ...kids);
  box.append(
    grp("Coleção", "O que aparece quando você adiciona e edita",
      el("div", { class: "card stack" },
        item("Formatos que você coleciona", "Só eles aparecem nas escolhas de formato. O que já está na coleção continua visível.", chipRow(FORMATS.map(f => [f, f]), v => P.formats.includes(v), togglePrefFormat)),
        item("Formato padrão ao adicionar", null, chipRow(myFormats().map(f => [f, f]), v => P.addFmt === v, v => { P.addFmt = v; S.addFmt = v; renderAddFmt(); })))),
    grp("Estante", "Como a coleção aparece ao abrir",
      el("div", { class: "card stack" },
        item("Ordenação padrão", null, chipRow(SORTS, v => P.sort === v, v => { P.sort = v; S.sort = v; $("#sort").value = v; })),
        item("Exibição", null, chipRow([["list", "Lista"], ["grid", "Grade de capas"]], v => S.view === v, v => setView(v))),
        item("Títulos", null, chipRow([["pt", "Como saíram no Brasil"], ["orig", "Originais"]], v => (P.orig ? "orig" : "pt") === v, v => { P.orig = v === "orig"; })),
        item("Notas", "A nota é guardada de 1 a 10. Aqui muda só como ela aparece.", chipRow([["10", "De 1 a 10"], ["stars", "Estrelas, de ½ a 5"]], v => (P.stars ? "stars" : "10") === v, v => { P.stars = v === "stars"; })))),
    grp("Aparência", null, el("div", { class: "card" }, item("Tema", null, chipRow(THEMES.map(t => [t, THEME_LABEL[t]]), v => curTheme() === v, v => setTheme(v))))),
    grp("Sobre", null, el("a", { class: "card setlink", href: "#sobre" }, el("span", {}, el("b", { text: "Sobre a Minha Estante Virtual" }), el("small", { class: "muted", text: `Versão ${APP_V}, créditos e privacidade` })), el("span", { class: "chev", "aria-hidden": "true" }))));
}
function renderSobre() {
  const box = $("#about"); box.replaceChildren();
  const art = emptyArt(""); art.querySelector("p")?.remove();
  const credit = (h, ...kids) => el("div", { class: "credit" }, el("h4", { text: h }), ...kids);
  box.append(
    el("div", { class: "about-hero" }, art, el("h2", { text: "Minha Estante Virtual" }), el("p", { class: "muted", text: "Um catálogo para quem coleciona filmes em mídia física: VHS, DVD, Blu-ray e 4K." }), el("p", { class: "small muted", text: `Versão ${APP_V}` })),
    el("div", { class: "card stack" }, el("h3", { text: "Créditos" }),
      credit("Dados e imagens dos filmes",
        el("div", { class: "tmdb" }, el("div", { class: "tmdb-logo", role: "img", "aria-label": "Espaço do logo oficial do TMDB", text: "logo oficial do TMDB" }),
          el("div", {}, el("p", { text: "Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB." }), el("p", { class: "small muted", lang: "en", text: "This product uses the TMDB API but is not endorsed or certified by TMDB." }))),
        el("p", { class: "small flag", text: "Prévia: hoje os dados vêm do Claude. Este bloco vale quando o app passar a buscar no TMDB, com o logo oficial no lugar do tracejado." })),
      credit("Identificação por foto", el("p", { class: "small", text: "Capas, lombadas e verso das caixas são reconhecidos pelo Claude, da Anthropic." })),
      credit("Letterboxd", el("p", { class: "small", text: "Importação e exportação em formato compatível com o Letterboxd. A Minha Estante Virtual não tem vínculo com o Letterboxd." })),
      credit("Fontes e bibliotecas", el("p", { class: "small", text: "Barlow e Barlow Condensed, de Jeremy Tran (SIL Open Font License). JSZip (licença MIT), para abrir as exportações .zip." }))),
    el("div", { class: "card stack" }, el("h3", { text: "Privacidade" }),
      el("p", { class: "small", text: S.mode === "db" ? "Sua coleção fica na sua conta e só você vê." : "Sua coleção fica guardada só neste aparelho." }),
      el("p", { class: "small", text: "Fotos enviadas para identificação são lidas pelo Claude; o app guarda apenas uma miniatura da capa." })));
}

/* ---------- fotografar: um botão só ---------- */
async function snap(file) {
  if (!file) return;
  const shop = !!document.querySelector("#shop-on")?.checked;
  const verdict = (list) => showCheck(list);
  const sig = (S.busyCtl = new AbortController()).signal;
  setAddStage("busy"); $("#busy-t").textContent = "Procurando o filme na foto"; $("#busy-s").textContent = "Primeiro o código de barras, depois capas e lombadas.";
  let code = await detectBarcode(file); if (sig.aborted) return;
  let hit = code && findByEan(code);
  if (hit) { const m = hit.m; verdict([{ title: m.title, titlePt: m.titlePt, year: m.year, director: m.director, format: hit.f, ean: code }]); return; }
  if (!S.sample || !S.imgOK) { setAddStage("start"); toast(code ? `Código ${code} lido, mas não está na coleção. Digite o título abaixo.` : "Não consigo identificar fotos aqui. Digite os títulos abaixo."); return; }
  $("#busy-s").textContent = "Isso costuma levar de 10 a 40 segundos.";
  try {
    const r = await S.sample.json(
      `A foto mostra filmes em mídia física: capas, lombadas ou o verso de caixas de VHS, DVD, Blu-ray ou 4K UHD Blu-ray. Identifique todos os filmes legíveis. Se um box trouxer vários filmes, liste cada um. Não invente filmes que não estejam visíveis. ${code ? `O código de barras já foi lido: ${code}.` : "Se houver um código de barras (EAN ou UPC) legível, leia os dígitos; não invente dígitos."}\n` +
      `Pistas de formato: caixa azul ou logo Blu-ray Disc = "Blu-ray"; caixa preta com faixa "4K Ultra HD" = "4K UHD"; logo DVD Video = "DVD"; fita cassete, caixa de papelão ou estojo plástico grande de locadora = "VHS"; combos 4K + Blu-ray contam como "4K UHD". Se não der para saber, use null.\n` +
      `Responda só com JSON no formato {"barcode": dígitos ou null, "movies":[{${ITEM_SCHEMA}; "format": "VHS" | "DVD" | "Blu-ray" | "4K UHD" | null; "confidence": "alta" | "média" | "baixa"}]}`,
      { images: file, signal: sig });
    if (sig.aborted) return;
    if (!code && /^\d{8,14}$/.test(String(r?.barcode || ""))) {
      code = String(r.barcode); hit = findByEan(code);
      if (hit) { const m = hit.m; verdict([{ title: m.title, titlePt: m.titlePt, year: m.year, director: m.director, format: hit.f, ean: code }]); return; }
    }
    const list = (Array.isArray(r?.movies) ? r.movies : []).filter(x => x && x.title);
    if (!list.length) { setAddStage("start"); toast("Não reconheci nenhum filme nessa foto. Tente mais de perto e sem reflexo."); return; }
    if (list.length === 1) { if (code) list[0].ean = code; const c = await makeThumb(file); if (c) list[0].cover = c; }
    if (sig.aborted) return;
    if (list.length === 1 || shop) { verdict(list); return; }
    showReview(list.map(x => ({ ...x, formats: FORMATS.includes(x.format) ? [x.format] : [S.addFmt] })), "foto");
  } catch (e) { setAddStage("start"); if (e?.code !== "cancelled") toast(sampleMsg(e?.code)); }
}
(() => {
  const cb = document.querySelector("#shop-on"); if (!cb) return;
  let on = false; try { on = localStorage.getItem("sf.shop") === "1"; } catch (e) {}
  cb.checked = on; document.body.classList.toggle("shop", on);
  cb.addEventListener("change", () => { document.body.classList.toggle("shop", cb.checked); try { localStorage.setItem("sf.shop", cb.checked ? "1" : "0"); } catch (e) {} });
})();

/* várias fotos da galeria de uma vez */
async function snapMany(files) {
  files = [...(files || [])].filter(f => f && f.type.startsWith("image/")).slice(0, 20);
  if (!files.length) return;
  if (files.length === 1) return snap(files[0]);
  if (!S.sample || !S.imgOK) { toast("Não consigo identificar fotos aqui. Digite os títulos abaixo."); return; }
  const shop = !!document.querySelector("#shop-on")?.checked;
  setAddStage("busy"); S.busyCtl = new AbortController(); const sig = S.busyCtl.signal;
  const all = []; let fail = 0;
  for (const [i, file] of files.entries()) {
    if (sig.aborted) return;
    $("#busy-t").textContent = `Foto ${i + 1} de ${files.length}`; $("#busy-s").textContent = all.length ? `${all.length} ${all.length === 1 ? "filme encontrado" : "filmes encontrados"} até agora.` : "Procurando filmes em cada foto.";
    $("#busy-bar").style.width = Math.round(i / files.length * 100) + "%";
    try {
      const code = await detectBarcode(file); if (sig.aborted) return; const hit = code && findByEan(code);
      if (hit) { const m = hit.m; all.push({ title: m.title, titlePt: m.titlePt, year: m.year, director: m.director, format: hit.f, ean: code }); continue; }
      const r = await S.sample.json(
        `A foto mostra filmes em mídia física: capas, lombadas ou o verso de caixas de VHS, DVD, Blu-ray ou 4K UHD Blu-ray. Identifique todos os filmes legíveis. Não invente filmes que não estejam visíveis.\n` +
        `Pistas de formato: caixa azul ou logo Blu-ray Disc = "Blu-ray"; caixa preta com faixa "4K Ultra HD" = "4K UHD"; logo DVD Video = "DVD"; fita ou caixa de locadora = "VHS"; combos 4K + Blu-ray contam como "4K UHD". Se não der para saber, use null.\n` +
        `Responda só com JSON no formato {"movies":[{${ITEM_SCHEMA}; "format": "VHS" | "DVD" | "Blu-ray" | "4K UHD" | null; "confidence": "alta" | "média" | "baixa"}]}`,
        { images: file, signal: sig });
      const list = (Array.isArray(r?.movies) ? r.movies : []).filter(x => x && x.title);
      if (list.length === 1) { if (code) list[0].ean = code; const c = await makeThumb(file); if (c) list[0].cover = c; }
      if (sig.aborted) return;
      for (const x of list) if (!all.some(y => slug(y.title, +y.year || null) === slug(x.title, +x.year || null))) all.push(x);
      if (!list.length) fail++;
    } catch (e) {
      if (e?.code === "cancelled") return;
      fail++; if (["rate_limited", "not_granted", "sampling_disabled", "session_expired"].includes(e?.code)) { toast(sampleMsg(e.code)); break; }
    }
  }
  if (sig.aborted) return;
  if (!all.length) { setAddStage("start"); toast("Não reconheci filmes nessas fotos."); return; }
  if (shop) showCheck(all); else showReview(all.map(x => ({ ...x, formats: FORMATS.includes(x.format) ? [x.format] : [S.addFmt] })), "foto");
  if (fail) toast(`${fail} ${fail === 1 ? "foto ficou" : "fotos ficaram"} sem filme reconhecido`);
}

function cancelBusy() { S.busyCtl?.abort(); setAddStage("start"); toast("Cancelado. Nada foi salvo."); }
function cancelCovers() {
  const n = CV.queue.length; CV.total -= n; CV.queue = []; updCv();
  toast(n ? `${n} ${n === 1 ? "foto tirada" : "fotos tiradas"} da fila. A que está em andamento termina.` : "A foto em andamento termina e a fila para.");
}

/* a estante de lombadas segue a mesma ordem da lista */
function sortMovies(a, key) {
  key = key || S.sort;
  if (key === "year") a.sort((x, y) => (x.year || 9999) - (y.year || 9999) || byTitle(x, y));
  else if (key === "added") a.sort((x, y) => (y.addedAt || 0) - (x.addedAt || 0));
  else if (key === "rating") a.sort((x, y) => (y.rating || 0) - (x.rating || 0) || byTitle(x, y));
  else if (key === "lb") a.sort((x, y) => (x.lbDate || "9999").localeCompare(y.lbDate || "9999") || (x.lbPos || 1e9) - (y.lbPos || 1e9) || byTitle(x, y));
  else a.sort(byTitle);
  if (S.sortDesc) a.reverse();
  return a;
}

/* ---------- estante resumida + estante inteira ---------- */
const SPINE_H = { "VHS": 53, "DVD": 49 };
function spineEl(m, c, k) {
  return el("button", { class: "spine " + fcls(c ? c.f : null) + (isSteel(c) ? " steel" : ""), "data-id": m.id,
    style: `height:${SPINE_H[c && c.f] || 44}px;--i:${Math.min(k || 0, 140)}`,
    "aria-label": `${displayTitle(m)} ${m.year || ""}${c ? ", " + c.f + (c.ed ? " " + c.ed : "") : ""}` });
}
function updShelfMore(copies, total = copies) {
  requestAnimationFrame(() => {
    const sh = $("#shelf"), b = $("#btn-shelf"); if (!sh || !b) return;
    if (!sh.offsetWidth) return; // estante escondida (outra aba aberta): refaz quando ela aparecer
    const sp = [...sh.querySelectorAll(".spine")];
    const rows = [...new Set(sp.map(x => Math.round(x.offsetTop + x.offsetHeight)))].sort((a, b) => a - b);
    let cut = 0;
    if (rows.length > 2) { const lim = rows[1] + 1; for (const x of sp) if (x.offsetTop + x.offsetHeight > lim) { x.remove(); cut++; } }
    const shown = sp.length - cut;
    const over = S.movies.size > 0 && shown < copies;
    sh.classList.toggle("clip-fade", over); b.classList.toggle("hidden", !over);
    b.textContent = `Ver estante inteira · ${total.toLocaleString("pt-BR")} ${total === 1 ? "cópia" : "cópias"}`;
  });
}
// refaz a estante quando ela volta a aparecer (troca de aba) ou muda de largura
let shelfW = -1, shelfRz;
if ("ResizeObserver" in window) {
  const ro = new ResizeObserver(en => {
    const w = Math.round(en[0].contentRect.width);
    if (!w) { shelfW = 0; return; }
    if (w === shelfW) return; shelfW = w;
    clearTimeout(shelfRz); shelfRz = setTimeout(() => { if (typeof renderShelf === "function") renderShelf(); }, 60);
  });
  const sh0 = document.querySelector("#shelf"); if (sh0) ro.observe(sh0);
} else {
  window.addEventListener("resize", () => { clearTimeout(shelfRz); shelfRz = setTimeout(() => { if (typeof renderShelf === "function") renderShelf(); }, 200); });
  window.addEventListener("hashchange", () => setTimeout(() => { if (typeof renderShelf === "function") renderShelf(); }, 50));
}
function bindTip(box) {
  const tip = $("#tip"); let timer = null, shown = false;
  box.addEventListener("pointerdown", e => {
    const sp = e.target.closest(".spine"); if (!sp) return; shown = false; clearTimeout(timer);
    timer = setTimeout(() => {
      const m = S.movies.get(sp.dataset.id); if (!m) return; shown = true;
      tip.replaceChildren(el("b", { text: displayTitle(m) }), el("span", { text: [m.year, copiesOf(m).map(c => c.f + (isSpecial(c) ? " " + c.ed : "")).join(" + ")].filter(Boolean).join(", ") }));
      const r = sp.getBoundingClientRect(); tip.classList.add("on");
      const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px"; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 10) + "px";
      sp.classList.add("lift"); navigator.vibrate && navigator.vibrate(8);
    }, 380);
  });
  const end = () => { clearTimeout(timer); box.querySelectorAll(".spine.lift").forEach(x => x.classList.remove("lift")); if (shown) setTimeout(() => tip.classList.remove("on"), 1400); };
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => box.addEventListener(ev, end));
  box.addEventListener("contextmenu", e => e.preventDefault());
  box.addEventListener("click", e => { const sp = e.target.closest(".spine"); if (!sp) return; if (shown) { shown = false; return; } spineOpen(sp); });
}
const SORT_LABEL = { title: "em ordem alfabética", year: "por ano de lançamento", added: "das mais recentes no app", lb: "na ordem do Letterboxd", rating: "da maior nota para a menor" };
function openShelfFull() {
  let ov = document.querySelector("#shelf-ov");
  if (!ov) { ov = el("div", { id: "shelf-ov", class: "shelf-ov", role: "dialog", "aria-modal": "true", "aria-label": "Estante inteira" }); document.body.append(ov); }
  const draw = () => {
    const all = sortMovies([...S.movies.values()]);
    const n = all.reduce((k, m) => k + Math.max(1, copiesOf(m).length), 0);
    const sh = el("div", { class: "shelf shelf-full" }); let k = 0;
    for (const m of all) { const cps = copiesOf(m); for (const c of (cps.length ? cps : [null])) sh.append(spineEl(m, c, k++)); }
    const lg = $("#legend").cloneNode(true); lg.removeAttribute("id");
    ov.replaceChildren(el("div", { class: "ov-in" },
      el("div", { class: "ov-head" }, el("h2", { text: "Sua estante" }), el("button", { class: "btn ghost small", text: "Fechar", onclick: closeShelfFull })),
      el("p", { class: "small muted", text: `${n.toLocaleString("pt-BR")} ${n === 1 ? "cópia" : "cópias"}, ${SORT_LABEL[S.sort] || ""}. Toque numa lombada para abrir a ficha; segure para ver o título.` }),
      el("div", { class: "chips", style: "margin-bottom:.9rem" }, SORTS.map(([v, l]) => el("button", { class: "chip", "aria-pressed": String(S.sort === v), text: l, onclick: () => { S.sort = v; $("#sort").value = v; draw(); render(); } }))),
      sh, lg));
    bindTip(sh);
    if (!window.matchMedia || !matchMedia("(prefers-reduced-motion: reduce)").matches) flash(sh, "rise", 1700);
  };
  draw(); ov.scrollTop = 0; ov.classList.add("on"); document.body.classList.add("ov-open");
}
function closeShelfFull() { const ov = document.querySelector("#shelf-ov"); if (ov) ov.classList.remove("on"); document.body.classList.remove("ov-open"); }
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.querySelector("#shelf-ov.on") && !document.querySelector("#vitrine.on") && !document.querySelector("#sheet.on")) closeShelfFull(); }, true);
window.addEventListener("hashchange", closeShelfFull);

/* tocar na aba atual volta ao topo */
document.querySelectorAll("nav.tabs a").forEach(a => a.addEventListener("click", e => {
  if (a.dataset.v !== cur) return;
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}));

/* ---------- mostrar a um vendedor ---------- */
const lsGet = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const FMT_COL = { "Blu-ray": ["#2F5D8A", "#FFFFFF"], "4K UHD": ["#241C14", "#E39B2D"], "DVD": ["#A08F7A", "#FFFFFF"], "VHS": ["#8C3B2E", "#FFFFFF"] };
function vendLines(w, o) {
  const ex = findExisting(w.title, w.year);
  const orig = w.titlePt && norm(w.titlePt) !== norm(w.title) ? (S.prefs.orig ? w.titlePt : w.title) : null;
  return {
    t: displayTitle(w),
    meta: [orig, w.year, w.director].filter(Boolean).join(" · "),
    extra: [o.have && ex ? `Tenho em ${copiesTxt(ex)}` : null, o.price && w.price ? `Pago até ${money(w.price)}` : null, o.notes && w.note ? w.note : null].filter(Boolean).join(" · "),
    f: w.f
  };
}
function openVendor() {
  if (!S.wf) S.wf = { q: "", fmt: "", prio: "", price: false };
  const base = wishFiltered(); if (!base.length) { toast("Nenhum desejo para mostrar."); return; }
  const pick = new Set(base.map(w => w.id));
  const o = { title: "Lista de Desejos", who: lsGet("sf.shareWho"), price: false, have: true, notes: true };
  const wi = el("input", { type: "text", value: o.who, placeholder: "Ex.: Guilherme · WhatsApp (11) 9…", maxlength: "80" });
  const tg = (lab, key, hint) => { const c = el("input", { type: "checkbox" }); c.checked = o[key]; c.addEventListener("change", () => { o[key] = c.checked; }); return el("label", { class: "tgl" }, c, el("span", {}, lab, hint ? el("small", { class: "muted", text: " " + hint }) : null)); };
  const lst = el("div", { class: "vlist" }); const cnt = el("b");
  const imgBtn = el("button", { class: "btn ghost", text: "Salvar como imagem", onclick: async ev => { const l = chosen(); if (!l.length) return; ev.target.disabled = true; try { await saveWishImage(l, { ...o }); } finally { ev.target.disabled = false; } } });
  const upd = () => { const np = wishParts(base.filter(w => pick.has(w.id))).length; cnt.textContent = (pick.size === 1 ? "1 filme escolhido" : `${pick.size} filmes escolhidos`) + (np > 1 ? ` · vai em ${np} imagens` : ""); imgBtn.textContent = isPhone() ? (np > 1 ? `Gerar ${np} imagens` : "Gerar imagem") : (np > 1 ? `Salvar em ${np} imagens` : "Salvar como imagem"); };
  const drawL = () => { lst.replaceChildren(...base.map(w => { const c = el("input", { type: "checkbox" }); c.checked = pick.has(w.id); c.addEventListener("change", () => { c.checked ? pick.add(w.id) : pick.delete(w.id); upd(); }); return el("label", { class: "vrow" }, c, el("span", {}, el("b", { text: displayTitle(w) }), el("small", { class: "muted", text: [w.year, w.f || "qualquer formato"].filter(Boolean).join(" · ") }))); })); };
  const chosen = () => { o.who = wi.value.trim(); lsSet("sf.shareWho", o.who); const l = base.filter(w => pick.has(w.id)); if (!l.length) toast("Escolha pelo menos um filme."); return l; };
  drawL(); upd();
  openSmallSheet("Mostrar a um vendedor",
    el("p", { class: "small muted", text: "Monte a lista que o vendedor vai ver. Nada aqui muda seus desejos." }),
    el("div", { class: "stack" },
      el("label", { class: "f small" }, "Seu nome ou contato (opcional)", wi),
      tg("Mostrar o que já tenho", "have", "ex.: tenho em DVD, quero em 4K"),
      tg("Mostrar observações", "notes"),
      tg("Mostrar meu preço-alvo", "price", "o vendedor vai ver quanto você pagaria"),
      el("div", { class: "row", style: "justify-content:space-between" }, cnt, el("span", { class: "row" },
        el("button", { class: "linkish small", style: "color:var(--action)", text: "Todos", onclick: () => { base.forEach(w => pick.add(w.id)); drawL(); upd(); } }),
        el("button", { class: "linkish small", style: "color:var(--action)", text: "Nenhum", onclick: () => { pick.clear(); drawL(); upd(); } }))),
      lst,
      el("div", { class: "vacts" },
        el("button", { class: "btn", text: "Mostrar na tela", onclick: () => { const l = chosen(); if (l.length) { closeSheet(); openVitrine(l, { ...o }); } } }),
        imgBtn,
        el("button", { class: "btn ghost", text: "Copiar como texto", onclick: () => { const l = chosen(); if (l.length) copyWishText(l, { ...o }); } }))));
}
function openVitrine(list, o) {
  let ov = document.querySelector("#vitrine");
  if (!ov) { ov = el("div", { id: "vitrine", class: "shelf-ov vitrine", role: "dialog", "aria-modal": "true", "aria-label": "Lista para o vendedor" }); document.body.append(ov); }
  ov.replaceChildren(el("div", { class: "ov-in" },
    el("div", { class: "ov-head" }, el("span", { class: "small", text: "Vire a tela para o vendedor" }), el("button", { class: "btn small", text: "Fechar", onclick: closeVitrine })),
    el("h2", { class: "vt-title", text: o.title }),
    el("p", { class: "vt-sub", text: [list.length === 1 ? "1 filme" : `${list.length} filmes`, o.who].filter(Boolean).join(" · ") }),
    groupWish(list).map(([f, items]) => el("section", { class: "vt-group" },
      el("h3", { class: "vt-gh" }, el("span", { class: "vt-fmt", style: f ? `background:${FMT_COL[f][0]};color:${FMT_COL[f][1]}` : "", text: f || "Qualquer formato" }), el("span", { text: items.length === 1 ? "1 filme" : `${items.length} filmes` })),
      el("ol", { class: "vt-list" }, items.map(w => { const L = vendLines(w, o); const st = genStyle(w);
        return el("li", {}, el("span", { class: "vt-pos", style: `background:${st[0]};color:${st[1]};border-bottom:5px solid ${st[2]}`, text: (L.t.match(/[A-Za-zÀ-ú0-9]/) || ["?"])[0].toUpperCase() }),
          el("span", { class: "vt-main" }, el("b", { text: L.t }), L.meta ? el("small", { text: L.meta }) : null, L.extra ? el("em", { text: L.extra }) : null)); })))),
    el("p", { class: "vt-foot", text: "Lista feita na Minha Estante Virtual" })));
  ov.classList.toggle("dark", themeIsDark());
  ov.scrollTop = 0; ov.classList.add("on"); document.body.classList.add("ov-open");
}
function closeVitrine() { document.querySelector("#vitrine")?.classList.remove("on"); if (!document.querySelector("#shelf-ov.on")) document.body.classList.remove("ov-open"); }
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.querySelector("#vitrine.on") && !document.querySelector("#sheet.on")) closeVitrine(); }, true);
window.addEventListener("hashchange", closeVitrine);
function fitText(x, t, max) { if (x.measureText(t).width <= max) return t; while (t.length > 1 && x.measureText(t + "…").width > max) t = t.slice(0, -1); return t.trimEnd() + "…"; }
function themeIsDark() {
  const t = document.documentElement.getAttribute("data-theme");
  if (t === "dark" || t === "light") return t === "dark";
  try { return matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) { return true; }
}
async function wishCanvas(list, o) {
  try { await document.fonts.load('700 60px "Barlow Condensed"'); await document.fonts.load('600 36px "Barlow"'); } catch (e) {}
  const W = 1080, P = 60, RH = 170, HEAD = o.who ? 250 : 220, FOOT = 110;
  const c = document.createElement("canvas"); c.width = W; c.height = HEAD + list.length * RH + FOOT;
  const x = c.getContext("2d"); const BC = '"Barlow Condensed","Arial Narrow",sans-serif', B = '"Barlow","Segoe UI",sans-serif';
  const T = themeIsDark()
    ? { bg: "#1A1510", band: "#20372F", ink: "#F1E8D8", ink2: "#B3A48F", line: "#3D3328", acc: "#7FC4AE", any: "#A8987F", uhdLine: "#EBA840" }
    : { bg: "#FBF8F2", band: "#2F5D50", ink: "#2B2118", ink2: "#6B5A48", line: "#D9CDB8", acc: "#2F5D50", any: "#A08F7A", uhdLine: null };
  x.fillStyle = T.bg; x.fillRect(0, 0, W, c.height);
  x.fillStyle = T.band; x.fillRect(0, 0, W, HEAD - 40);
  x.fillStyle = "#FFFFFF"; x.font = `700 68px ${BC}`; x.textBaseline = "alphabetic"; x.fillText(fitText(x, o.title, W - P * 2), P, 110);
  x.font = `500 32px ${B}`; x.globalAlpha = .9; x.fillText(fitText(x, [o.page ? `Parte ${o.page}` : null, o.total ? `${o.total} filmes no total` : (list.length === 1 ? "1 filme" : `${list.length} filmes`), o.who].filter(Boolean).join(" · "), W - P * 2), P, 160); x.globalAlpha = 1;
  let y = HEAD;
  for (const w of list) {
    const L = vendLines(w, o); const st = genStyle(w);
    x.fillStyle = st[0]; x.fillRect(P, y + 18, 86, 129); x.fillStyle = st[2]; x.fillRect(P, y + 129, 86, 18);
    x.fillStyle = st[1]; x.font = `700 52px ${BC}`; x.textAlign = "center"; x.fillText((L.t.match(/[A-Za-zÀ-ú0-9]/) || ["?"])[0].toUpperCase(), P + 43, y + 100); x.textAlign = "left";
    const bt = L.f || "Qualquer formato"; x.font = `700 30px ${BC}`; const bw = x.measureText(bt).width + 36;
    const bx = W - P - bw, by = y + 26;
    if (L.f) { x.fillStyle = FMT_COL[L.f][0]; x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, 48, 10) : x.rect(bx, by, bw, 48); x.fill(); if (L.f === "4K UHD" && T.uhdLine) { x.strokeStyle = T.uhdLine; x.lineWidth = 2; x.stroke(); } x.fillStyle = FMT_COL[L.f][1]; }
    else { x.strokeStyle = T.any; x.lineWidth = 2; x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, 48, 10) : x.rect(bx, by, bw, 48); x.stroke(); x.fillStyle = T.ink2; }
    x.fillText(bt, bx + 18, by + 35);
    const tx = P + 116, tw = bx - tx - 20;
    x.fillStyle = T.ink; x.font = `600 40px ${B}`; x.fillText(fitText(x, L.t, tw), tx, y + 64);
    x.fillStyle = T.ink2; x.font = `400 28px ${B}`; if (L.meta) x.fillText(fitText(x, L.meta, W - P - tx), tx, y + 104);
    if (L.extra) { x.fillStyle = T.acc; x.font = `500 28px ${B}`; x.fillText(fitText(x, L.extra, W - P - tx), tx, y + 140); }
    y += RH; x.fillStyle = T.line; x.fillRect(P, y - 1, W - P * 2, 2);
  }
  x.fillStyle = T.ink2; x.font = `400 26px ${B}`; x.textAlign = "center";
  x.fillText(`Lista feita na Minha Estante Virtual · ${new Date().toLocaleDateString("pt-BR")}`, W / 2, y + 66);
  return c;
}
(() => {
  const st = document.createElement("style");
  st.textContent = `
.wtools{margin-bottom:.4rem}.wtools input[type=search]{margin-bottom:.5rem}
.wf-chips .chips{margin-bottom:.45rem}.wf-chips .chip{min-height:32px;padding:.25rem .7rem;font-size:.88rem}
.tgl{display:flex;gap:.55rem;align-items:flex-start;font-weight:500}.tgl input{width:20px;height:20px;margin-top:.1rem;accent-color:var(--action);flex:none}
.vlist{max-height:240px;overflow:auto;background:var(--surface);border-radius:12px;padding:.2rem .7rem}
.vrow{display:flex;gap:.6rem;align-items:center;padding:.45rem 0;border-bottom:1px solid var(--line)}.vrow:last-child{border-bottom:0}
.vrow input{width:20px;height:20px;accent-color:var(--action);flex:none}.vrow span{display:flex;flex-direction:column;line-height:1.25}
.vacts{display:grid;gap:.5rem;margin-top:.4rem}
.vitrine{background:#FBF8F2;color:#2B2118;z-index:26}.vitrine .ov-head{background:#FBF8F2;color:#6B5A48}
.vt-title{font-size:2.3rem;line-height:1.05;margin:.6rem 0 .2rem;color:#2B2118}.vt-sub{color:#6B5A48;font-size:1.05rem}
.vt-list{list-style:none;margin:1rem 0 0;padding:0}
.vt-list li{display:flex;gap:.9rem;align-items:center;padding:.85rem 0;border-bottom:1px solid #D9CDB8}
.vt-pos{width:46px;height:62px;border-radius:5px;display:flex;align-items:center;justify-content:center;font:700 1.6rem "Barlow Condensed",sans-serif;flex:none}
.vt-main{flex:1;min-width:0;display:flex;flex-direction:column}.vt-main b{font-size:1.35rem;line-height:1.2}
.vt-main small{color:#6B5A48;font-size:.98rem}.vt-main em{font-style:normal;color:#2F5D50;font-weight:500;font-size:.98rem}
.vt-fmt{flex:none;font:600 1.05rem "Barlow Condensed",sans-serif;padding:.25rem .6rem;border-radius:7px;border:1.5px solid #A08F7A;color:#6B5A48}
.vt-fmt[style*=background]{border-color:transparent}
.vt-foot{text-align:center;color:#6B5A48;font-size:.9rem;margin-top:1.4rem}
.vitrine.dark{background:#1A1510;color:#F1E8D8}.vitrine.dark .ov-head{background:#1A1510;color:#B3A48F}
.vitrine.dark .vt-title{color:#F1E8D8}.vitrine.dark .vt-sub,.vitrine.dark .vt-main small,.vitrine.dark .vt-foot{color:#B3A48F}
.vitrine.dark .vt-main em{color:#7FC4AE}.vitrine.dark .vt-list li{border-bottom-color:#3D3328}
.vitrine.dark .vt-fmt{border-color:#A8987F;color:#B3A48F}.vitrine.dark .vt-fmt[style*=background]{border-color:transparent}.vitrine.dark .vt-fmt[style*="#241C14"]{border-color:#EBA840}`;
  document.head.append(st);
})();

/* ---------- lista compacta agrupada por formato ---------- */
const GROUP_ORDER = ["4K UHD", "Blu-ray", "DVD", "VHS", null];
const PART_MAX = 70;
const fmtWord = f => f ? (f === "4K UHD" ? "4K" : f) : "qualquer formato";
function groupWish(list) { return GROUP_ORDER.map(f => [f, list.filter(w => (w.f || null) === f).sort(byTitle)]).filter(g => g[1].length); }
function wishParts(list) {
  const groups = groupWish(list); const total = list.length; if (!total) return [];
  const need = Math.ceil(total / PART_MAX);
  const seg = (f, items, all) => ({ f, items, total: all.length, split: items.length < all.length });
  // 1ª tentativa: grupos inteiros
  const whole = []; let cur = [], cnt = 0, ok = true;
  for (const [f, items] of groups) {
    if (items.length > PART_MAX) { ok = false; break; }
    if (cnt && cnt + items.length > PART_MAX) { whole.push(cur); cur = []; cnt = 0; }
    cur.push(seg(f, items, items)); cnt += items.length;
  }
  if (ok) { if (cur.length) whole.push(cur); if (whole.length <= need) return whole; }
  // senão: partes do mesmo tamanho, quebrando grupos onde precisar
  const per = Math.ceil(total / need); const parts = []; cur = []; cnt = 0;
  for (const [f, items] of groups) {
    let i = 0;
    while (i < items.length) { const take = Math.min(per - cnt, items.length - i); cur.push(seg(f, items.slice(i, i + take), items)); i += take; cnt += take; if (cnt >= per) { parts.push(cur); cur = []; cnt = 0; } }
  }
  if (cur.length) parts.push(cur);
  return parts;
}
function wishTheme() { return themeIsDark()
  ? { bg: "#1A1510", band: "#20372F", ink: "#F1E8D8", ink2: "#B3A48F", line: "#3D3328", acc: "#7FC4AE", any: "#A8987F", uhdLine: "#EBA840" }
  : { bg: "#FBF8F2", band: "#2F5D50", ink: "#2B2118", ink2: "#6B5A48", line: "#D9CDB8", acc: "#2F5D50", any: "#A08F7A", uhdLine: null }; }
function drawBadge(x, T, f, label, bx, by, h) {
  x.font = `700 ${Math.round(h * .62)}px "Barlow Condensed","Arial Narrow",sans-serif`;
  const bw = x.measureText(label).width + h * .75; x.beginPath(); x.roundRect ? x.roundRect(bx, by, bw, h, 9) : x.rect(bx, by, bw, h);
  if (f) { x.fillStyle = FMT_COL[f][0]; x.fill(); if (f === "4K UHD" && T.uhdLine) { x.strokeStyle = T.uhdLine; x.lineWidth = 2; x.stroke(); } x.fillStyle = FMT_COL[f][1]; }
  else { x.strokeStyle = T.any; x.lineWidth = 2; x.stroke(); x.fillStyle = T.ink2; }
  x.fillText(label, bx + h * .375, by + h * .72); return bw;
}
async function wishCanvasCompact(segs, o, info) {
  try { await document.fonts.load('700 60px "Barlow Condensed"'); await document.fonts.load('600 36px "Barlow"'); } catch (e) {}
  const T = wishTheme(), W = 1080, P = 60, G = 40, CW = (W - P * 2 - G) / 2, RH = 78, SH = 96, HEAD = 250, FOOT = 100;
  const H = HEAD + segs.reduce((n, g) => n + SH + Math.ceil(g.items.length / 2) * RH + 24, 0) + FOOT;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const BC = '"Barlow Condensed","Arial Narrow",sans-serif', B = '"Barlow","Segoe UI",sans-serif';
  x.fillStyle = T.bg; x.fillRect(0, 0, W, H); x.fillStyle = T.band; x.fillRect(0, 0, W, HEAD - 40);
  x.fillStyle = "#FFFFFF"; x.font = `700 68px ${BC}`; x.fillText(o.title, P, 96);
  x.font = `500 30px ${B}`; x.globalAlpha = .92;
  const n = info.count;
  x.fillText(fitText(x, [info.parts > 1 ? `Parte ${info.part} de ${info.parts}` : null, info.parts > 1 ? `${info.total} filmes no total` : (n === 1 ? "1 filme" : `${n} filmes`), o.who].filter(Boolean).join(" · "), W - P * 2), P, 144);
  x.globalAlpha = .75; x.font = `400 26px ${B}`;
  x.fillText(fitText(x, info.summary.map(([f, k]) => `${fmtWord(f)} ${k}`).join(" · "), W - P * 2), P, 184); x.globalAlpha = 1;
  let y = HEAD;
  for (const g of segs) {
    const bw = drawBadge(x, T, g.f, g.f || "Qualquer formato", P, y + 18, 52);
    x.fillStyle = T.ink2; x.font = `500 30px ${B}`;
    x.fillText(g.split ? `${g.items.length} de ${g.total} filmes` : (g.items.length === 1 ? "1 filme" : `${g.items.length} filmes`), P + bw + 18, y + 55);
    x.fillStyle = T.line; x.fillRect(P, y + SH - 8, W - P * 2, 2);
    y += SH;
    const rows = Math.ceil(g.items.length / 2);
    g.items.forEach((w, i) => {
      const col = i < rows ? 0 : 1, row = i < rows ? i : i - rows; const L = vendLines(w, o);
      const cx = P + col * (CW + G), cy = y + row * RH;
      x.fillStyle = T.ink; x.font = `600 31px ${B}`; x.fillText(fitText(x, L.t, CW), cx, cy + 34);
      const sub = [w.year, L.extra].filter(Boolean).join(" · ");
      x.fillStyle = L.extra ? T.acc : T.ink2; x.font = `400 23px ${B}`; if (sub) x.fillText(fitText(x, sub, CW), cx, cy + 64);
    });
    y += rows * RH + 24;
  }
  x.fillStyle = T.ink2; x.font = `400 24px ${B}`; x.textAlign = "center"; x.fillText(`Lista feita na Minha Estante Virtual · ${new Date().toLocaleDateString("pt-BR")}`, W / 2, y + 50);
  return c;
}
async function wishImages(list, o) {
  const parts = wishParts(list); const summary = groupWish(list).map(([f, it]) => [f, it.length]); const out = [];
  for (const [k, segs] of parts.entries()) out.push(await wishCanvasCompact(segs, o, { part: k + 1, parts: parts.length, total: list.length, count: segs.reduce((n, g) => n + g.items.length, 0), summary }));
  return out;
}
const isPhone = () => { try { return matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900; } catch (e) { return false; } };
function showWishImages(cvs, o, day) {
  const many = cvs.length > 1;
  const fname = k => many ? `Lista de Desejos ${k + 1} de ${cvs.length}.jpg` : "Lista de Desejos.jpg";
  // JPEG com fundo do tema: o iPhone trata como foto e oferece "Salvar Imagem" no menu
  const jpg = cv => new Promise(r => cv.toBlob(r, "image/jpeg", 0.92));
  const blobs = cvs.map(jpg);
  const imgs = cvs.map((cv, k) => el("img", { src: cv.toDataURL("image/jpeg", 0.92), alt: `${o.title}${many ? `, parte ${k + 1}` : ""}`, class: "wish-img" }));
  const status = el("p", { class: "small muted", style: "margin:.5rem 0 0;text-align:center" });
  let busy = false;
  const go = async ev => {
    if (busy) return; busy = true; const btn = ev.currentTarget; btn.disabled = true;
    try {
      const bl = (await Promise.all(blobs)).filter(Boolean);
      const files = bl.map((b, k) => new File([b], fname(k), { type: "image/jpeg" }));
      // 1) Safari e Chrome: menu de compartilhar do celular, direto
      let shareOK = false;
      try { shareOK = !!(navigator.share && navigator.canShare && navigator.canShare({ files })); } catch (e) {}
      if (shareOK) {
        try { await navigator.share({ files }); status.textContent = ""; return; }
        catch (e) { if (e?.name === "AbortError") return; }
      }
      // 2) Dentro do app do Claude: o Claude confirma e abre o menu de compartilhar do iPhone
      if (S.downloads) {
        for (const [k, b] of bl.entries()) {
          if (many) status.textContent = `Imagem ${k + 1} de ${bl.length}`;
          try { await S.downloads.save({ filename: fname(k), data: b }); }
          catch (e) { if (e?.code === "declined") { status.textContent = ""; return; } throw e; }
        }
        status.textContent = "No menu que abriu, \"Salvar Imagem\" leva para a galeria.";
        return;
      }
      toast("Este aparelho não deixou salvar daqui. Tire um print da imagem.");
    } catch (e) { toast("Não consegui abrir o menu. Tente de novo."); }
    finally { busy = false; btn.disabled = false; }
  };
  const btn = el("button", { class: "btn wide", onclick: go });
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/></svg>';
  btn.append(many ? `Salvar ou enviar as ${cvs.length} imagens` : "Salvar ou enviar");
  openSmallSheet(many ? `Sua lista em ${cvs.length} imagens` : "Sua lista em imagem",
    el("p", { class: "small muted", text: "Toque no botão e escolha no menu do celular: \"Salvar Imagem\" guarda na galeria, ou escolha o WhatsApp para enviar." }),
    btn, status, el("div", { style: "height:.9rem" }), ...imgs);
}
(() => { const st = document.createElement("style"); st.textContent = `button,.btn,.chip,.bigbtn,nav.tabs{-webkit-user-select:none;user-select:none}.wish-img{width:100%;border-radius:10px;box-shadow:0 2px 12px rgba(0,0,0,.2);margin-bottom:.8rem;-webkit-touch-callout:default;cursor:pointer;display:block}`; document.head.append(st); })();
async function saveWishImage(list, o) {
  const cvs = await wishImages(list, o); const day = hojeISO();
  if (isPhone()) { showWishImages(cvs, o, day); return; }
  if (S.downloads) {
    let saved = 0;
    try {
      for (const [k, cv] of cvs.entries()) {
        const blob = await new Promise(r => cv.toBlob(r, "image/png")); if (!blob) throw { code: "unavailable" };
        await S.downloads.save({ filename: cvs.length > 1 ? `lista-de-desejos-${day}-parte-${k + 1}-de-${cvs.length}.png` : `lista-de-desejos-${day}.png`, data: blob }); saved++;
      }
      toast(cvs.length > 1 ? `${saved} imagens salvas` : "Imagem salva"); return;
    } catch (e) {
      if (e?.code === "declined" || e?.code === "rate_limited") { if (saved) toast(`${saved} de ${cvs.length} imagens salvas`); return; }
    }
  }
  showWishImages(cvs, o, day);
}
async function copyWishText(list, o) {
  const lines = [o.title];
  for (const [f, items] of groupWish(list)) {
    lines.push("", `*${f || "Qualquer formato"}* (${items.length})`);
    for (const w of items) { const L = vendLines(w, o); lines.push(`• ${L.t}${w.year ? ` (${w.year})` : ""}${L.extra ? ` · ${L.extra}` : ""}`); }
  }
  if (o.who) lines.push("", o.who);
  const txt = lines.join("\n");
  try { await navigator.clipboard.writeText(txt); toast("Lista copiada. É só colar na conversa."); return; } catch (e) {}
  const ta = el("textarea", { readonly: true, style: "min-height:260px" }); ta.value = txt;
  openSmallSheet("Copie o texto", el("p", { class: "small muted", text: "Selecione tudo e copie para colar na conversa com o vendedor." }), ta);
  setTimeout(() => ta.select(), 300);
}
(() => {
  const st = document.createElement("style");
  st.textContent = `.vt-group{margin-top:1.2rem}.vt-gh{display:flex;align-items:center;gap:.7rem;margin:0;font-size:1.05rem;font-weight:500;color:#6B5A48}
.vitrine.dark .vt-gh{color:#B3A48F}.vt-group .vt-list{margin-top:.3rem}.vt-group .vt-list li{padding:.6rem 0}.vt-group .vt-pos{width:38px;height:52px;font-size:1.35rem}`;
  document.head.append(st);
})();

/* ---------- ficha: ingresso sempre atualizado ---------- */
function refreshTicket(id) {
  const old = document.querySelector("#sheet .ticket"); const m = S.movies.get(id);
  if (old && m && document.querySelector("#sheet.on")) old.replaceWith(ticketView(m));
}

/* ---------- desejos: completar dados ---------- */
let wishEnrBusy = false, wishEnrFail = false;
async function enrichWish() {
  if (!S.sample || wishEnrBusy || wishEnrFail) return;
  const todo = [...S.wish.values()].filter(w => !w.enriched).slice(0, 40); if (!todo.length) return;
  wishEnrBusy = true;
  try {
    const r = await S.sample.json(
      `Para cada filme abaixo (índice|título|ano), dê os dados. Lista:\n${todo.map((w, k) => `${k}|${w.title}|${w.year || ""}`).join("\n")}\n` +
      `Responda só com JSON: {"movies":[{"i": índice; "titlePt": título usado no Brasil, ou null se igual; "year": ano de lançamento; "director": nome(s) da direção; "genres": até 3 entre [${GENRES.join(", ")}]; "palette": três cores hexadecimais [fundo, texto, destaque] inspiradas na identidade visual conhecida do filme, com bom contraste entre fundo e texto}]}`);
    const byI = new Map((r?.movies || []).map(x => [+x.i, x]));
    const upd = todo.map((w, k) => { const x = byI.get(k) || {}; return { ...w, titlePt: w.titlePt || x.titlePt || null, year: w.year || +x.year || null, director: w.director || x.director || null, genres: (w.genres && w.genres.length) ? w.genres : (x.genres || []), pal: validPal(w.pal) || validPal(x.palette), enriched: true }; });
    await pool(upd, putWish); render();
  } catch (e) { wishEnrFail = true; }
  finally { wishEnrBusy = false; }
}

/* ---------- selo de nota na capa ---------- */
function withRate(p, m) {
  if (m && m.rating) p.append(el("span", { class: "p-rate", "aria-label": `Nota ${fmtRating(m.rating)}`, text: "★ " + (S.prefs.stars ? rateLabel(m.rating) : m.rating) }));
  return p;
}

/* ---------- duplicatas involuntárias ---------- */
const fmtPlural = (f, n) => n === 1 ? f : ({ "Blu-ray": "Blu-rays", "DVD": "DVDs", "VHS": "VHS", "4K UHD": "4K UHD" })[f] || f;
function findDups() {
  const out = [];
  for (const m of S.movies.values()) {
    if (m.dupOk) continue;
    const g = new Map(); for (const c of copiesOf(m)) { const k = c.f + "|" + (isSpecial(c) ? c.ed.toLowerCase() : "padrão"); g.set(k, (g.get(k) || []).concat(c)); }
    for (const [k, cs] of g) if (cs.length > 1) out.push({ m, f: cs[0].f, ed: isSpecial(cs[0]) ? cs[0].ed : null, n: cs.length });
  }
  return out.sort((a, b) => byTitle(a.m, b.m));
}
function dupCard() {
  const d = findDups(); if (!d.length) return null;
  const rows = el("div", { class: "facts" });
  for (const x of d.slice(0, 30)) rows.append(el("div", { class: "dup-row" },
    el("button", { class: "linkish", style: "flex:1;text-align:left", onclick: () => openDetail(x.m.id) },
      el("span", { text: `${x.n} ${fmtPlural(x.f, x.n)} ${x.ed ? `“${x.ed}”` : "padrão"} de ` }), el("b", { text: displayTitle(x.m) })),
    el("button", { class: "btn ghost small", text: "É de propósito", onclick: async () => { try { await put({ ...S.movies.get(x.m.id), dupOk: true }); render(); toast("Certo, não aviso mais deste filme"); } catch (e) { toast("Não consegui salvar."); } } })));
  return el("div", { class: "card verdict v-warn" }, el("h3", { text: d.length === 1 ? "Possível duplicata" : `${d.length} possíveis duplicatas` }),
    el("p", { class: "small muted", text: "Duas cópias iguais no mesmo formato e edição costumam ser engano de cadastro. Toque no filme para conferir na ficha." }), rows,
    d.length > 30 ? el("p", { class: "small muted", text: `E mais ${d.length - 30}.` }) : null);
}

/* ---------- leitura contínua de códigos ---------- */
const scanOK = () => "BarcodeDetector" in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
const SC = { stream: null, det: null, timer: null, seen: new Set(), items: [], queue: [], busy: false, warned: false };
async function openScanner() {
  if (!scanOK()) { toast("Este navegador não lê códigos pela câmera. Use o Fotografar."); return; }
  let ov = document.querySelector("#scanner");
  if (!ov) { ov = el("div", { id: "scanner", class: "scanner", role: "dialog", "aria-modal": "true", "aria-label": "Leitura contínua de códigos" }); document.body.append(ov); }
  const video = el("video", { playsinline: true, muted: true, autoplay: true });
  const status = el("p", { class: "sc-status", text: "Abrindo a câmera…" });
  const list = el("ul", { class: "sc-list" });
  ov.replaceChildren(
    el("div", { class: "sc-cam" }, video, el("div", { class: "sc-frame", "aria-hidden": "true" }), status),
    el("div", { class: "sc-panel" },
      el("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" }, el("b", { id: "sc-count", text: "Passe o verso das caixas na frente da câmera" }), el("button", { class: "btn ghost small", text: "Cancelar", onclick: closeScanner })),
      list,
      el("button", { class: "btn wide", text: "Concluir e revisar", onclick: finishScanner })));
  ov.classList.add("on"); document.body.classList.add("ov-open");
  Object.assign(SC, { items: [], seen: new Set(), queue: [], list, status, video, warned: false });
  try {
    SC.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = SC.stream; await video.play();
    const want = ["ean_13", "ean_8", "upc_a", "upc_e"]; const sup = BarcodeDetector.getSupportedFormats ? await BarcodeDetector.getSupportedFormats() : want;
    SC.det = new BarcodeDetector({ formats: want.filter(f => sup.includes(f)) });
    status.textContent = "Aponte para o código de barras";
    scanLoop();
  } catch (e) {
    status.textContent = e?.name === "NotAllowedError" ? "O app não recebeu permissão para usar a câmera. Libere a câmera para este site e tente de novo." : "Não consegui abrir a câmera aqui. Use o Fotografar.";
  }
}
async function scanLoop() {
  if (!SC.stream) return;
  try {
    if (SC.video.readyState >= 2) for (const b of await SC.det.detect(SC.video)) {
      const code = String(b.rawValue || ""); if (!/^\d{8,14}$/.test(code)) continue;
      const k = eanKey(code); if (SC.seen.has(k)) continue; SC.seen.add(k); onScan(code);
    }
  } catch (e) {}
  SC.timer = setTimeout(scanLoop, 200);
}
function grabFrame() {
  const v = SC.video; if (!v || !v.videoWidth) return Promise.resolve(null);
  const c = document.createElement("canvas"); const sc = Math.min(1, 1280 / v.videoWidth);
  c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, "image/jpeg", .85));
}
async function onScan(code) {
  navigator.vibrate && navigator.vibrate(30);
  const st = SC.status; if (st) { st.textContent = `Lido: ${code}`; st.classList.remove("flash"); void st.offsetWidth; st.classList.add("flash"); }
  const it = { code, state: "fila", row: el("li", { class: "sc-row" }) };
  SC.items.unshift(it); SC.list.prepend(it.row);
  const hit = findByEan(code);
  if (hit) { it.state = "tem"; it.m = hit.m; it.f = hit.f; drawScanRow(it); updScanCount(); return; }
  drawScanRow(it); updScanCount();
  it.blob = await grabFrame();
  SC.queue.push(it); runScanQueue();
}
async function runScanQueue() {
  if (SC.busy) return; SC.busy = true;
  while (SC.queue.length) {
    const it = SC.queue.shift();
    if (!S.sample || !S.imgOK || !it.blob) { it.state = "sem"; drawScanRow(it); updScanCount(); continue; }
    it.state = "identificando"; drawScanRow(it);
    try {
      const r = await S.sample.json(
        `A foto, tirada da câmera, mostra o verso de uma caixa de filme em mídia física (DVD, Blu-ray, 4K UHD ou VHS) com o código de barras ${it.code}. Identifique o filme pelo que está escrito na caixa (título, sinopse, elenco, créditos, logos de formato). Não invente: se não der para ler, responda {"title": null}.\n` +
        `Pistas de formato: logo Blu-ray Disc = "Blu-ray"; faixa ou logo 4K Ultra HD = "4K UHD"; logo DVD Video = "DVD"; fita = "VHS".\n` +
        `Responda só com JSON: {${ITEM_SCHEMA}; "format": "VHS" | "DVD" | "Blu-ray" | "4K UHD" | null; "confidence": "alta" | "média" | "baixa"}`,
        { images: it.blob });
      if (!r || !r.title) it.state = "sem";
      else { it.x = { ...r, ean: it.code }; it.m = findExisting(r.title, +r.year || null) || (r.titlePt ? findExisting(r.titlePt, +r.year || null) : null); it.state = it.m ? "tem-outro" : "novo"; }
    } catch (e) {
      it.state = "erro"; it.err = sampleMsg(e?.code);
      if (["rate_limited", "not_granted", "sampling_disabled", "session_expired"].includes(e?.code)) { for (const q of SC.queue) { q.state = "erro"; q.err = it.err; drawScanRow(q); } SC.queue = []; }
    }
    drawScanRow(it); updScanCount();
  }
  SC.busy = false;
}
function drawScanRow(it) {
  const x = it.x; const t = x ? (x.titlePt && norm(x.titlePt) !== norm(x.title) ? x.titlePt : x.title) : it.m ? displayTitle(it.m) : `Código ${it.code}`;
  const w = x && it.state === "novo" ? findWish(x.title, +x.year || null) : null;
  const msg = {
    fila: "Na fila para identificar", identificando: "Lendo o verso da caixa…",
    tem: `Já está na coleção${it.f ? `, em ${it.f}` : ""}`,
    "tem-outro": `Você já tem este filme (${it.m ? copiesTxt(it.m) : ""}). Se for outra cópia, marque na revisão`,
    novo: [w ? "Está na sua lista de desejos!" : "Novo", x?.year, x?.format].filter(Boolean).join(" · "),
    sem: "Não identifiquei. Fotografe a capa depois", erro: it.err || "Falhou"
  }[it.state];
  it.row.className = "sc-row s-" + it.state;
  it.row.replaceChildren(el("span", { class: "sc-dot", "aria-hidden": "true" }), el("span", { class: "grow" }, el("b", { text: t }), el("small", { text: msg })));
}
function updScanCount() {
  const n = SC.items.length, nv = SC.items.filter(i => i.state === "novo" || i.state === "tem-outro").length, nt = SC.items.filter(i => i.state === "tem").length;
  const c = document.querySelector("#sc-count"); if (c) c.textContent = `${n} ${n === 1 ? "código" : "códigos"} · ${nv} para adicionar · ${nt} já na coleção`;
}
function stopCamera() { clearTimeout(SC.timer); if (SC.stream) SC.stream.getTracks().forEach(t => t.stop()); SC.stream = null; }
function closeScanner() {
  stopCamera(); SC.queue = [];
  document.querySelector("#scanner")?.classList.remove("on");
  if (!document.querySelector("#shelf-ov.on, #vitrine.on")) document.body.classList.remove("ov-open");
}
function finishScanner() {
  const pend = SC.queue.length + (SC.busy ? 1 : 0);
  if (pend && !SC.warned) { SC.warned = true; toast(`Ainda identificando ${pend}. Toque de novo para revisar só o que já saiu.`); return; }
  const items = SC.items.filter(i => i.state === "novo" || i.state === "tem-outro").reverse().map(i => ({ ...i.x, formats: FORMATS.includes(i.x.format) ? [i.x.format] : [S.addFmt] }));
  const shop = !!document.querySelector("#shop-on")?.checked;
  const total = SC.items.length;
  closeScanner();
  if (shop) { toast(`${total} ${total === 1 ? "código conferido" : "códigos conferidos"}. Nada foi salvo.`); return; }
  if (!items.length) { toast(total ? "Nada novo para adicionar." : "Nenhum código lido."); return; }
  if (location.hash !== "#adicionar") location.hash = "#adicionar";
  showReview(items, "codigo");
  $("#rev-sub").textContent = "Filmes lidos pelo código de barras. Os códigos ficam guardados em cada cópia, então da próxima vez a leitura é instantânea.";
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.querySelector("#scanner.on")) closeScanner(); }, true);
window.addEventListener("hashchange", () => { if (document.querySelector("#scanner.on")) closeScanner(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && SC.stream) closeScanner(); });
(() => {
  const gal = document.querySelector("#btn-gal");
  if (gal && scanOK()) {
    const b = el("button", { id: "btn-scan", class: "btn ghost wide gal-btn", onclick: openScanner });
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3"/><path d="M8 8v8M11 8v8M14 8v8M16.5 8v8"/></svg>';
    b.append("Leitura contínua de códigos ", el("small", { text: "passe as caixas na frente da câmera" }));
    gal.after(b);
  }
  const st = document.createElement("style");
  st.textContent = `
.p-rate{position:absolute;right:5px;bottom:5px;z-index:2;background:rgba(0,0,0,.62);color:#F6D27A;font:600 .72rem/1.3 "Barlow Condensed",sans-serif;padding:.05rem .35rem;border-radius:4px;letter-spacing:.02em}
.poster.mini .p-rate{display:none}
.cp-confirm{margin-top:.6rem;padding:.6rem .7rem;border-radius:10px;background:color-mix(in srgb,var(--warn) 12%,transparent)}.cp-confirm p{margin:0 0 .5rem;font-weight:500}
.dup-row{display:flex;align-items:center;gap:.6rem;border-bottom:1px solid var(--line);padding:.45rem 0}
.scanner{position:fixed;inset:0;z-index:28;background:#000;display:none;flex-direction:column}.scanner.on{display:flex}
.sc-cam{position:relative;flex:1 1 55%;min-height:0;overflow:hidden;background:#000}
.sc-cam video{width:100%;height:100%;object-fit:cover;display:block}
.sc-frame{position:absolute;left:12%;right:12%;top:34%;height:30%;border:3px solid rgba(255,255,255,.9);border-radius:14px;box-shadow:0 0 0 100vmax rgba(0,0,0,.35)}
.sc-status{position:absolute;left:0;right:0;bottom:.8rem;margin:0;text-align:center;color:#fff;font-weight:600;text-shadow:0 1px 3px #000;padding:0 1rem}
.sc-status.flash{animation:pop .4s}
.sc-panel{flex:1 1 45%;min-height:0;display:flex;flex-direction:column;gap:.6rem;background:var(--bg);padding:.9rem 1rem calc(1rem + env(safe-area-inset-bottom,0px));border-radius:16px 16px 0 0;margin-top:-16px;position:relative}
.sc-list{list-style:none;margin:0;padding:0;overflow:auto;flex:1;min-height:0}
.sc-row{display:flex;gap:.6rem;align-items:center;padding:.5rem 0;border-bottom:1px solid var(--line)}
.sc-row .grow{display:flex;flex-direction:column;min-width:0}.sc-row small{color:var(--ink-2)}
.sc-dot{width:10px;height:10px;border-radius:50%;flex:none;background:var(--line)}
.s-tem .sc-dot{background:var(--ok)}.s-novo .sc-dot,.s-tem-outro .sc-dot{background:var(--action)}
.s-identificando .sc-dot,.s-fila .sc-dot{background:var(--uhd-gold);animation:blink 1s infinite}
.s-sem .sc-dot,.s-erro .sc-dot{background:var(--warn)}`;
  document.head.append(st);
})();

/* ---------- ordenar junto com os filtros ---------- */
const SORT_DIR = {
  title: ["A → Z", "Z → A"], year: ["Mais antigos primeiro", "Mais novos primeiro"],
  added: ["Últimos que entraram primeiro", "Primeiros que entraram primeiro"], rating: ["Maiores notas primeiro", "Menores notas primeiro"]
};
function setSort(v, desc) {
  S.sort = v; S.sortDesc = !!desc; $("#sort").value = v; S.shown = 120;
  renderShelf(); riseShelf(); renderFilters(); renderList();
}
function sortHint() {
  if (S.sort === (S.prefs.sort || "title") && !S.sortDesc) return "";
  const l = (SORTS.find(x => x[0] === S.sort) || [, ""])[1];
  return ` · ${l}${S.sortDesc ? " ↓" : ""}`;
}
function sortGroup() {
  const chip = (lab, on, fn) => el("button", { class: "chip", "aria-pressed": String(on), text: lab, onclick: fn });
  const dir = SORT_DIR[S.sort] || SORT_DIR.title;
  return el("div", { class: "fgroup sortg" },
    el("div", { class: "f small", text: "Ordenar por" }),
    el("div", { class: "chips" }, SORTS.filter(([v]) => v !== "rating" || [...S.movies.values()].some(m => m.rating)).map(([v, l]) => chip(l, S.sort === v, () => { const def = S.prefs.sort || "title"; if (S.sort === v && v !== def) setSort(def, false); else setSort(v, false); }))),
    el("div", { class: "chips", style: "margin-top:.4rem" }, chip(dir[0], !S.sortDesc, () => setSort(S.sort, false)), chip(dir[1], !!S.sortDesc, () => setSort(S.sort, true))));
}
(() => {
  const st = document.createElement("style");
  st.textContent = `.sortg{padding-bottom:.7rem;border-bottom:1px solid var(--line);margin-bottom:.2rem}`;
  document.head.append(st);
})();

/* ---------- painel de filtros fecha ao tocar fora ---------- */
function closeFilters() {
  const p = document.querySelector("#fpanel"); if (!p || p.classList.contains("hidden")) return;
  p.classList.add("hidden"); document.querySelector("#btn-filters")?.setAttribute("aria-expanded", "false");
}
let fpOut = false;
document.addEventListener("pointerdown", e => {
  const p = document.querySelector("#fpanel");
  fpOut = !!p && !p.classList.contains("hidden") && !e.target.closest("#fpanel, #btn-filters, #sheet, #scrim, .toast");
}, true);
document.addEventListener("click", e => {
  if (!fpOut) return; fpOut = false;
  const p = document.querySelector("#fpanel"); if (!p || p.classList.contains("hidden")) return;
  closeFilters();
  // o toque só fecha o painel; abas da barra de baixo continuam funcionando
  if (!e.target.closest("nav.tabs")) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !document.querySelector("#sheet.on") && !document.querySelector(".shelf-ov.on, #scanner.on")) closeFilters(); }, true);
window.addEventListener("hashchange", closeFilters);
(() => { const st = document.createElement("style"); st.textContent = `.chip{-webkit-user-select:none;user-select:none}`; document.head.append(st); })();

/* nome do app mais longo: título se ajusta em telas estreitas */
(() => { const st = document.createElement("style"); st.textContent = `.top h1{font-size:clamp(1.4rem,6.4vw,2.4rem);line-height:1.02}.top{gap:.6rem}.top .count{font-size:.92rem}.top .count b{font-size:clamp(1.6rem,7.5vw,2.4rem)}.top-r{gap:.4rem}@media (max-width:420px){html{font-size:15px}body{font-size:15px}.top .iconbtn{width:36px;height:36px}.tools2{gap:.4rem}.tools2 .chip{white-space:nowrap;padding:.3rem .65rem}.segb{width:38px}.roll b{font-size:1.15rem}.legend{gap:.6rem 1rem;font-size:.85rem}}`; document.head.append(st); })();

/* estantes: segurar mostra o título, sem selecionar texto nem abrir o menu do celular */
(() => { const st = document.createElement("style"); st.textContent = `.shelf,.shelf .spine,.legend,.shelf-ov,.top,#tip{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}`; document.head.append(st); })();

/* ---------- importação: acentos de qualquer Excel e planilha modelo ---------- */
async function readText(file) {
  const buf = await file.arrayBuffer();
  let t = new TextDecoder("utf-8").decode(buf);
  // CSV antigo do Excel no Windows vem em Windows-1252: aparecem caracteres trocados
  if (t.includes("�")) { try { t = new TextDecoder("windows-1252").decode(buf); } catch (e) {} }
  return t;
}
async function downloadTemplate() {
  const rows = [
    ["Título", "Ano", "Formato", "Edição", "Distribuidora", "Nota", "Assistido", "Etiquetas", "Observação"],
    ["Blade Runner", "1982", "4K UHD", "Steelbook", "", "10", "sim", "favoritos", "Final Cut"],
    ["Cidade de Deus", "2002", "Blu-ray", "Edição de colecionador", "", "9", "sim", "nacional", ""],
    ["Central do Brasil", "1998", "DVD", "", "", "", "não", "nacional", "comprar em Blu-ray"]
  ];
  const csv = "﻿" + rows.map(r => r.map(v => /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(";")).join("\r\n");
  await saveFile("planilha-modelo-minha-estante-virtual.csv", csv, "Planilha modelo salva");
}
document.addEventListener("click", e => { if (e.target.closest("#btn-modelo")) downloadTemplate(); });
(() => { const st = document.createElement("style"); st.textContent = `.imp-help p{margin:0 0 .6rem;line-height:1.45}.imp-help{background:var(--bg)}`; document.head.append(st); })();

/* ---------- sorteio com suspense (tela cheia) ---------- */
(function () {
  const css = `
.rs{position:fixed;inset:0;z-index:90;background:radial-gradient(ellipse at 50% 35%,#251c13 0,#0c0907 72%);color:#F1E8D8;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;padding:1rem;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;animation:rsIn .25s ease-out}
@keyframes rsIn{from{opacity:0}to{opacity:1}}
.rs-k{font:600 .95rem "Barlow Condensed",sans-serif;letter-spacing:.18em;text-align:center;text-transform:uppercase;color:#EBA840;margin:0 0 1.4rem;min-height:1.4em}
.rs-x{position:absolute;top:calc(.8rem + env(safe-area-inset-top,0px));right:.8rem;z-index:8;border:1px solid #3D3328;background:#241D16;color:#F1E8D8;border-radius:999px;padding:.35rem .9rem}
.rs-win{position:relative;width:min(560px,94vw);height:130px;overflow:hidden}
.rs-win::before,.rs-win::after{content:"";position:absolute;top:0;bottom:0;width:30%;z-index:2;pointer-events:none}
.rs-win::before{left:0;background:linear-gradient(90deg,#0f0b08,transparent)}
.rs-win::after{right:0;background:linear-gradient(270deg,#0f0b08,transparent)}
.rs-board{position:absolute;left:0;right:0;bottom:0;height:8px;background:#8A6440;border-radius:2px;z-index:1}
.rs-beam{position:absolute;left:50%;top:-30px;bottom:8px;width:56px;margin-left:-28px;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(255,226,160,.28),rgba(255,226,160,.06));clip-path:polygon(35% 0,65% 0,100% 100%,0 100%)}
.rs-track{position:absolute;left:0;bottom:8px;display:flex;align-items:flex-end;gap:3px;will-change:transform}
.rs-sp{flex:none;width:16px;height:92px;border-radius:2px 2px 0 0;background:#4E4236;box-shadow:inset 0 -3px 0 rgba(0,0,0,.25);transition:transform .5s cubic-bezier(.2,1.4,.4,1),filter .4s}
.rs-sp.f-bd{background:#4A7DB0}.rs-sp.f-dvd{background:#A8987F;height:102px;width:18px}.rs-sp.f-vhs{background:#C0614F;height:110px;width:22px}
.rs-sp.f-uhd{background:linear-gradient(#0E0B08 0 22%,#EBA840 22% 30%,#0E0B08 30%);box-shadow:inset 0 0 0 1px rgba(235,168,64,.45)}
.rs.picked .rs-sp{filter:brightness(.45)}
.rs.picked .rs-sp.win{filter:none;transform:translateY(-26px);box-shadow:0 0 18px 4px rgba(242,185,52,.55)}
.rs-res{display:none;flex-direction:column;align-items:center;width:min(440px,94vw);max-height:calc(100% - 3rem);overflow:auto;padding-top:.8rem;position:relative;z-index:6;perspective:900px;color:var(--ink)}
.rs.done .rs-res{display:flex}.rs.done .rs-win{display:none}
.rs-stamp{font:700 1.05rem "Barlow Condensed",sans-serif;letter-spacing:.25em;text-transform:uppercase;color:#EBA840;border:2px solid #EBA840;border-radius:6px;padding:.15rem .7rem;margin-bottom:1rem;animation:rsStamp .45s .55s cubic-bezier(.2,1.5,.4,1) both}
@keyframes rsStamp{0%{transform:scale(2.2) rotate(-12deg);opacity:0}100%{transform:rotate(-3deg);opacity:1}}
.rs-res .ticket{width:100%;margin:0;box-shadow:0 26px 70px rgba(0,0,0,.6);animation:rsFlip .75s cubic-bezier(.2,1.1,.35,1) both}
@keyframes rsFlip{0%{transform:rotateY(88deg) scale(.55);opacity:.2}100%{transform:none;opacity:1}}
.rs-acts{display:flex;gap:.5rem;margin-top:1rem;animation:rsFade .4s .9s both}
@keyframes rsFade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.rs-fx{position:absolute;inset:0;z-index:7;pointer-events:none}
@media (prefers-reduced-motion:reduce){.rs,.rs *{animation:none!important;transition:none!important}}`;
  document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
})();

let rsLast = 0;
function rollShow(pool, choose, onSee, onReveal) {
  document.querySelector(".rs")?.remove();
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kick = el("p", { class: "rs-k" }), track = el("div", { class: "rs-track" });
  const win = el("div", { class: "rs-win" }, el("div", { class: "rs-beam" }), track, el("div", { class: "rs-board" }));
  const res = el("div", { class: "rs-res" }), cv = el("canvas", { class: "rs-fx" });
  let runId = 0;
  const close = () => { runId++; ov.remove(); document.removeEventListener("keydown", esc, true); };
  const esc = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); close(); } };
  const ov = el("div", { class: "rs", role: "dialog", "aria-modal": "true", "aria-label": "Sorteio" },
    el("button", { class: "rs-x", text: "Fechar", onclick: close }), kick, win, res, cv);
  document.body.append(ov); document.addEventListener("keydown", esc, true);

  const confetti = () => {
    const cx = cv.getContext("2d"), W = ov.clientWidth, H = ov.clientHeight, dpr = devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = ["#EBA840", "#4A7DB0", "#A8987F", "#F1E8D8"]; let ps = [];
    for (let i = 0; i < 70; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, s = 4 + Math.random() * 6; ps.push({ x: W / 2, y: H * .4, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, w: 5 + Math.random() * 5, h: 3 + Math.random() * 7, c: cols[i % 4], l: 0 }); }
    const t = () => { if (!ov.isConnected) return; cx.clearRect(0, 0, W, H); ps = ps.filter(p => p.l < 150);
      for (const p of ps) { p.l++; p.vy += .18; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.globalAlpha = Math.max(0, 1 - p.l / 150); cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.l / 6))); cx.restore(); }
      if (ps.length) requestAnimationFrame(t); else cx.clearRect(0, 0, W, H); };
    t();
  };
  const reveal = (m, quick) => {
    kick.textContent = "";
    const tk = ticketView(m); tk.removeAttribute("id"); tk.querySelector("#d-title")?.removeAttribute("id");
    res.replaceChildren(el("div", { class: "rs-stamp", text: "Hoje a sessão é" }), tk,
      el("div", { class: "rs-acts" },
        el("button", { class: "btn", text: "Sortear de novo", onclick: run }),
        el("button", { class: "btn ghost", text: "Ver ficha", onclick: () => { close(); onSee(m); } })));
    ov.classList.add("done"); onReveal && onReveal(m);
    if (!reduce && !quick) setTimeout(() => ov.isConnected && confetti(), 450);
    navigator.vibrate && navigator.vibrate([10, 50, 20]);
  };
  function run() {
    const my = ++runId, pick = choose(); if (!pick) { close(); return; }
    const quick = Date.now() - rsLast < 60000; rsLast = Date.now();
    ov.className = "rs"; res.replaceChildren(); kick.textContent = "Escolhendo na sua estante…";
    track.style.transform = "translateX(0)";
    const N = quick ? 60 : 110, at = N - 8, seq = [];
    for (let i = 0; i < N; i++) seq.push(i === at ? pick : pool[Math.floor(Math.random() * pool.length)]);
    track.replaceChildren(...seq.map((m, i) => el("i", { class: "rs-sp " + fcls(topFmt(m)) + (i === at ? " win" : "") })));
    if (reduce || pool.length === 1) { reveal(pick, true); return; }
    const w = win.clientWidth, sp = track.children[at], target = sp.offsetLeft + sp.offsetWidth / 2 - w / 2;
    const dur = quick ? 1600 : 3200, t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 4);
    const frame = now => {
      if (my !== runId) return;
      const t = Math.min(1, (now - t0) / dur);
      track.style.transform = `translateX(${-target * ease(t)}px)`;
      if (t < 1) { requestAnimationFrame(frame); return; }
      ov.classList.add("picked"); kick.textContent = "Hoje a sessão é…"; navigator.vibrate && navigator.vibrate(15);
      setTimeout(() => { if (my === runId) reveal(pick, quick); }, quick ? 650 : 1100);
    };
    requestAnimationFrame(frame);
  }
  run();
}

/* ---------- animações da estante: abrir, chegar, filtrar, canhoto, marcos, comprei ---------- */
(function () {
  const css = `
.tk-stub{position:relative}
#shelf .spine{max-width:14px}
.tk-stamp{position:absolute;right:.9rem;bottom:calc(100% - .55rem);font:700 .82rem "Barlow Condensed",sans-serif;font-style:normal;letter-spacing:.16em;text-transform:uppercase;color:var(--ok);border:2px solid var(--ok);border-radius:5px;padding:.02rem .45rem;transform:rotate(-6deg);opacity:.85;pointer-events:none;background:color-mix(in srgb,var(--surface) 70%,transparent)}
.tk-stamp.in{animation:mvStamp .45s cubic-bezier(.2,1.5,.4,1) both}
@keyframes mvStamp{0%{transform:scale(2.4) rotate(-16deg);opacity:0}100%{transform:rotate(-6deg);opacity:.85}}
.tk-stub.just span:first-child{animation:mvSeen .5s ease both}
@keyframes mvSeen{0%{opacity:0}100%{opacity:1}}
.spine.pull{transform:translateY(-8px)!important;filter:brightness(1.2);transition:transform .16s ease}
.sheet.instant,.sheet.instant.on{transition:none!important}
.mv-fly{position:fixed;z-index:80;margin:0!important;pointer-events:none;transform-origin:50% 50%;will-change:transform;overflow:hidden}
.mv-skin{position:absolute;inset:0;z-index:5;pointer-events:none}
.spine.back{animation:mvBack .45s cubic-bezier(.25,1.5,.45,1)}
@keyframes mvBack{0%{transform:translateY(-10px)}100%{transform:none}}
.shelf .spine.arrive{animation:mvArriveW .4s cubic-bezier(.3,1,.4,1) both,mvDrop .65s .25s cubic-bezier(.25,1.4,.45,1) both,mvGlow 1.8s .7s ease both}
@keyframes mvArriveW{from{max-width:0;margin:0 -1px}to{max-width:14px}}
@keyframes mvDrop{0%{transform:translateY(-70px);opacity:0}60%{opacity:1}100%{transform:none;opacity:1}}
@keyframes mvGlow{0%,40%{box-shadow:inset 0 -3px 0 var(--shelf),0 0 10px 2px rgba(242,185,52,.8)}100%{box-shadow:inset 0 -3px 0 var(--shelf)}}
.shelf .spine.mv-out{transition:transform .35s ease,opacity .35s ease,max-width .35s ease .12s,margin .35s ease .12s;transform:translateY(24px) scaleY(.4)!important;opacity:0;max-width:0;margin:0 -1px}
.shelf .spine.mv-in{animation:mvIn .4s cubic-bezier(.25,1.2,.4,1) both;animation-delay:calc(var(--i,0) * 6ms)}
@keyframes mvIn{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}
nav.tabs a.mv-catch{position:relative}
nav.tabs a.mv-catch svg{animation:mvCatch .5s cubic-bezier(.2,1.8,.4,1)}
@keyframes mvCatch{0%{transform:scale(1)}40%{transform:scale(1.35)}100%{transform:scale(1)}}
.mv-plus{position:absolute;top:-.1rem;left:55%;min-width:20px;padding:0 5px;border-radius:999px;background:var(--uhd-gold);color:#1d1610;font:700 .72rem/20px Barlow,sans-serif;animation:mvPlus 1.4s ease both;pointer-events:none}
@keyframes mvPlus{0%{transform:scale(.3);opacity:0}20%{transform:scale(1.25);opacity:1}35%{transform:scale(1)}80%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-10px)}}
.mile{position:fixed;inset:0;z-index:95;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;padding:1rem;background:rgba(10,8,6,.88);animation:rsIn .3s ease-out;-webkit-user-select:none;user-select:none}
.mile-cnt{font:700 3.4rem/1 "Barlow Condensed",sans-serif;color:#F1E8D8;display:flex;height:3.4rem;overflow:hidden}
.mile-cnt .dg{display:flex;flex-direction:column;transition:transform .9s cubic-bezier(.3,1.2,.4,1)}
.mile-cnt .dg span{display:block;height:3.4rem}
.mile-tk{width:min(320px,88vw);border-radius:14px;padding:1.2rem 1rem;text-align:center;color:#2A1C08;background:linear-gradient(135deg,#F6D27A,#EBA840 55%,#C9862A);box-shadow:0 18px 50px rgba(0,0,0,.6),inset 0 0 0 2px rgba(255,255,255,.35);animation:rsFlip .75s cubic-bezier(.2,1.1,.35,1) both}
.mile-tk span{font:600 .8rem "Barlow Condensed",sans-serif;letter-spacing:.2em;text-transform:uppercase}
.mile-tk b{display:block;font:700 2.8rem/1 "Barlow Condensed",sans-serif}
.mile-tk p{margin:.4rem 0 0;color:#4A3410;font-size:.9rem}
.mile .row{justify-content:center;animation:rsFade .4s .8s both}
.mile canvas{position:absolute;inset:0;pointer-events:none}
@media (prefers-reduced-motion:reduce){.shelf .spine.arrive,.shelf .spine.mv-in,.tk-stamp.in,.mile *{animation:none!important}.shelf .spine.mv-out{transition:none}}`;
  document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
})();
const mvReduce = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

/* 1. a lombada sai da prateleira e vira o ingresso */
// mola amortecida: sai rápido, assenta com um leve balanço (0 → 1)
function springCurve(n, zeta = .72, settle = 1) { const w = 9.5 / settle, wd = w * Math.sqrt(1 - zeta * zeta), out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push(i === n ? 1 : 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + zeta * w / wd * Math.sin(wd * t))); } return out; }
const lerp = (a, b, p) => a + (b - a) * p;
// o ingresso cresce a partir da lombada (e volta para ela ao fechar)
function morphFrames(r0, r1, ps) {
  return ps.map(p => ({ transform: `translate(${lerp(r0.left - r1.left, 0, p)}px,${lerp(r0.top - r1.top, 0, p)}px) scale(${lerp(r0.width / r1.width, 1, p)},${lerp(r0.height / r1.height, 1, p)})` }));
}
let spineCur = null;
function spineOpen(sp) {
  const id = sp.dataset.id, r0 = sp.getBoundingClientRect();
  if (mvReduce() || !r0.width) { openDetail(id); return; }
  sp.classList.add("pull"); navigator.vibrate && navigator.vibrate(6);
  setTimeout(() => {
    sp.classList.remove("pull");
    const p0 = sp.getBoundingClientRect(), bg = getComputedStyle(sp).backgroundImage !== "none" ? getComputedStyle(sp).backgroundImage : getComputedStyle(sp).backgroundColor;
    const sh = $("#sheet"); sh.classList.add("instant"); openDetail(id);
    const tk = sh.querySelector(".ticket"); const r1 = tk && tk.getBoundingClientRect();
    if (!tk || !r1.width) { sh.classList.remove("instant"); return; }
    const fl = tk.cloneNode(true); fl.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
    const skin = el("i", { class: "mv-skin", style: `background:${bg}` }); fl.append(skin);
    fl.classList.add("mv-fly"); Object.assign(fl.style, { left: r1.left + "px", top: r1.top + "px", width: r1.width + "px", height: r1.height + "px", transformOrigin: "0 0" });
    document.body.append(fl); tk.style.visibility = "hidden"; sp.style.visibility = "hidden";
    spineCur = { sp, id };
    const D = 560, ps = springCurve(36);
    sh.animate([{ transform: "translateY(36px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
    fl.animate([{ borderRadius: "3px", boxShadow: "0 0 0 rgba(0,0,0,0)" }, { borderRadius: "14px", boxShadow: "0 24px 60px rgba(0,0,0,.45)", offset: .5 }, { borderRadius: "14px", boxShadow: "0 0 0 rgba(0,0,0,0)" }], { duration: D });
    skin.animate([{ opacity: 1 }, { opacity: 1, offset: .12 }, { opacity: 0, offset: .45 }, { opacity: 0 }], { duration: D, fill: "forwards" });
    const a = fl.animate(morphFrames(p0, r1, ps), { duration: D, easing: "linear" });
    const done = () => { fl.remove(); tk.style.visibility = ""; sh.classList.remove("instant"); };
    a.onfinish = done; a.oncancel = done;
  }, 110);
}
// ao fechar, o ingresso encolhe de volta para a lombada, que reaparece no lugar
function spineClose() {
  const c = spineCur; spineCur = null; if (!c) return false;
  const sp = c.sp, sh = $("#sheet"), tk = sh.querySelector(".ticket");
  const back = () => { sp.style.visibility = ""; sp.classList.remove("back"); void sp.offsetWidth; sp.classList.add("back"); setTimeout(() => sp.classList.remove("back"), 500); };
  if (!sp.isConnected || !tk || mvReduce()) { back(); return false; }
  const r1 = tk.getBoundingClientRect(), r0 = sp.getBoundingClientRect();
  if (!r0.width || r1.bottom < 0 || r1.top > innerHeight || sh.scrollTop > r1.height * .6) { back(); return false; }
  const bg = getComputedStyle(sp).backgroundImage !== "none" ? getComputedStyle(sp).backgroundImage : getComputedStyle(sp).backgroundColor;
  const fl = tk.cloneNode(true); fl.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
  const skin = el("i", { class: "mv-skin", style: `background:${bg}` }); fl.append(skin);
  fl.classList.add("mv-fly"); Object.assign(fl.style, { left: r1.left + "px", top: r1.top + "px", width: r1.width + "px", height: r1.height + "px", transformOrigin: "0 0" });
  document.body.append(fl); tk.style.visibility = "hidden";
  const D = 380, ps = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return 1 - t * t * (3 - 2 * t); });
  skin.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1, offset: .75 }, { opacity: 1 }], { duration: D, fill: "forwards" });
  fl.animate([{ borderRadius: "14px" }, { borderRadius: "3px" }], { duration: D, fill: "forwards" });
  const a = fl.animate(morphFrames(r0, r1, ps), { duration: D, easing: "linear", fill: "forwards" });
  a.onfinish = () => { fl.remove(); back(); navigator.vibrate && navigator.vibrate(5); };
  return true;
}
document.addEventListener("DOMContentLoaded", () => {
  if (typeof closeSheet !== "function") return;
  const base = closeSheet;
  closeSheet = function () { const was = $("#sheet").classList.contains("on"); if (was) spineClose(); else if (spineCur) { spineCur.sp.style.visibility = ""; spineCur = null; } return base.apply(this, arguments); };
  // abrir outra ficha a partir da mesma folha não pode deixar uma lombada escondida
  const od = openDetail; openDetail = function (id) { if (spineCur && spineCur.id !== id) { spineCur.sp.style.visibility = ""; spineCur = null; } return od.apply(this, arguments); };
});

/* 3. canhoto: assistido + carimbo, sem sair do lugar */
async function detailWatched(m, id, btn) {
  const w = !m.watched, wd = w ? (m.watchedDate || hojeISO()) : null;
  if (btn) btn.disabled = true;
  try { await put({ ...m, watched: w, watchedDate: wd }); render(); }
  catch (e) { if (btn) btn.disabled = false; toast("Não consegui salvar."); return; }
  const sh = $("#sheet"), y = sh.scrollTop, st = sh.querySelector(".ticket .tk-stub");
  const reopen = () => { if (sh.classList.contains("on")) { openDetail(id); sh.scrollTop = y; } };
  if (!w || !st || mvReduce()) { reopen(); return; }
  st.classList.add("seen", "just"); st.firstChild.textContent = `Assistido em ${fmtDate(wd)}`;
  st.querySelector(".tk-stamp")?.remove(); st.append(el("em", { class: "tk-stamp in", "aria-hidden": "true", text: "Visto" }));
  navigator.vibrate && navigator.vibrate([6, 30, 10]);
  setTimeout(reopen, 950);
}

/* 5. estante segue os filtros */
function shelfFilter() {
  const on = !!(S.q || "").trim() || Object.values(S.f).some(v => v instanceof Set ? v.size : v && v !== "all");
  return on ? new Set(filtered().map(m => m.id)) : null;
}
const shelfSig = () => (S.q || "").trim() + "|" + JSON.stringify(Object.entries(S.f).map(([k, v]) => [k, v instanceof Set ? [...v].sort() : v]));

/* 2 e 4. lombada nova cai no lugar; marcos da coleção */
const MILES = [100, 250, 500, 1000, 1500, 2000, 3000];
let mvKeys = null, mvPending = new Set(), mvSig = null, mvOutT = null, mvOwn = -1;
const ownCount = () => [...S.movies.values()].filter(m => !m.demo).length;
function shelfKeys() { const k = new Set(); for (const m of S.movies.values()) { const n = Math.max(1, copiesOf(m).length); for (let i = 0; i < n; i++) k.add(m.id + "#" + i); } return k; }
document.addEventListener("DOMContentLoaded", () => {
  if (typeof renderShelf !== "function") return;
  const base = renderShelf;
  const paint = () => {
    base();
    const sh = $("#shelf"); if (!sh || !sh.offsetWidth) return;
    if (mvPending.size && !mvReduce()) {
      const seen = {}; let any = false;
      sh.querySelectorAll(".spine").forEach(x => { const i = seen[x.dataset.id] = (seen[x.dataset.id] ?? -1) + 1; if (mvPending.has(x.dataset.id + "#" + i)) { x.classList.add("arrive"); any = true; } });
      if (any) { sh.classList.remove("rise"); mvPending.clear(); }
    } else mvPending.clear();
  };
  renderShelf = function () {
    const now = shelfKeys();
    if (mvKeys && mvKeys.size && S.movies.size) { const add = [...now].filter(k => !mvKeys.has(k)); if (add.length && add.length <= 12) add.forEach(k => mvPending.add(k)); }
    mvKeys = now;
    const own = ownCount(); if (mvOwn >= 0 && own > mvOwn && own - mvOwn <= 12) { const t = MILES.find(x => mvOwn < x && own >= x); if (t) setTimeout(() => showMilestone(t, mvOwn), 700); } mvOwn = own;
    const sig = shelfSig(), changed = mvSig !== null && sig !== mvSig; mvSig = sig;
    const sh = $("#shelf");
    if (!changed || mvReduce() || !sh || !sh.offsetWidth) { clearTimeout(mvOutT); paint(); return; }
    /* filtro ou busca mudou: a estante some num piscar e reaparece varrendo da esquerda.
       Uma animação só, na estante inteira (antes eram centenas de lombadas animando largura, o que travava no celular).
       Enquanto a pessoa digita, espera ela parar. */
    clearTimeout(mvOutT);
    mvOutT = setTimeout(() => {
      const out = sh.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(4px)" }], { duration: 130, easing: "ease-in", fill: "forwards" });
      out.onfinish = () => { paint(); out.cancel(); sh.animate([{ clipPath: "inset(0 100% 0 0)", opacity: .4 }, { clipPath: "inset(0 0 0 0)", opacity: 1 }], { duration: 560, easing: "cubic-bezier(.22,1,.36,1)" }); };
    }, (S.q || "").trim() ? 420 : 0);
  };
  if (typeof renderList === "function") { const bl = renderList; renderList = function () { bl.apply(this, arguments); if (mvSig !== null && shelfSig() !== mvSig) renderShelf(); }; }
});

function showMilestone(t, from) {
  if ((S.prefs.miles || []).includes(t)) return;
  S.prefs.miles = [...(S.prefs.miles || []), t]; savePrefs();
  const last = [...S.movies.values()].filter(m => !m.demo).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))[0];
  const day = new Date().toLocaleDateString("pt-BR");
  const digits = String(t).split(""), prev = String(Math.max(from, t - 1)).padStart(digits.length, " ");
  const cnt = el("div", { class: "mile-cnt", "aria-label": `${t} filmes` }, digits.map((d, i) => el("span", { class: "dg" }, el("span", { text: prev[i] === " " ? " " : prev[i] }), el("span", { text: d }))));
  const tk = el("div", { class: "mile-tk" }, el("span", { text: "Marco da coleção" }), el("b", { text: `${t} filmes` }), el("p", { text: [last ? `O ${t}º foi ${displayTitle(last)}` : null, day].filter(Boolean).join(" · ") }));
  const cv = el("canvas");
  const close = () => { ov.remove(); document.removeEventListener("keydown", esc, true); };
  const esc = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); close(); } };
  const ov = el("div", { class: "mile", role: "dialog", "aria-modal": "true", "aria-label": "Marco da coleção" }, cv, cnt,
    el("div", { class: "row" }, el("button", { class: "btn ghost", text: "Fechar", onclick: close }), el("button", { class: "btn", text: "Salvar imagem", onclick: ev => saveMilestone(t, last, day, ev.currentTarget) })));
  document.body.append(ov); document.addEventListener("keydown", esc, true);
  if (mvReduce()) { cnt.replaceWith(tk); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => cnt.querySelectorAll(".dg").forEach((g, i) => { g.style.transitionDelay = (digits.length - 1 - i) * 90 + "ms"; g.style.transform = "translateY(-3.4rem)"; })));
  setTimeout(() => { if (!ov.isConnected) return; cnt.replaceWith(tk); mileConfetti(cv); navigator.vibrate && navigator.vibrate([10, 50, 20]); }, 1150);
}
function mileConfetti(cv) {
  const W = innerWidth, H = innerHeight, d = devicePixelRatio || 1, cx = cv.getContext("2d");
  cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
  const cols = ["#EBA840", "#F6D27A", "#4A7DB0", "#F1E8D8"]; let ps = [];
  for (let i = 0; i < 80; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, s = 4 + Math.random() * 6; ps.push({ x: W / 2, y: H * .42, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * 6, vr: (Math.random() - .5) * .3, w: 5 + Math.random() * 5, h: 3 + Math.random() * 7, c: cols[i % 4], l: 0 }); }
  const t = () => { if (!cv.isConnected) return; cx.clearRect(0, 0, W, H); ps = ps.filter(p => p.l < 150);
    for (const p of ps) { p.l++; p.vy += .18; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.globalAlpha = Math.max(0, 1 - p.l / 150); cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.l / 6))); cx.restore(); }
    if (ps.length) requestAnimationFrame(t); else cx.clearRect(0, 0, W, H); };
  t();
}
async function saveMilestone(t, last, day, btn) {
  const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1350; const c = cv.getContext("2d");
  c.fillStyle = "#1A1510"; c.fillRect(0, 0, 1080, 1350);
  const g = c.createLinearGradient(140, 330, 940, 1020); g.addColorStop(0, "#F6D27A"); g.addColorStop(.55, "#EBA840"); g.addColorStop(1, "#C9862A");
  c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(140, 360, 800, 600, 40) : c.rect(140, 360, 800, 600); c.fill();
  c.fillStyle = "#2A1C08"; c.textAlign = "center";
  c.font = "600 40px 'Barlow Condensed', 'Arial Narrow', sans-serif"; c.fillText("MARCO DA COLEÇÃO", 540, 480);
  c.font = "700 190px 'Barlow Condensed', 'Arial Narrow', sans-serif"; c.fillText(`${t} filmes`, 540, 700, 720);
  c.fillStyle = "#4A3410"; c.font = "500 40px Barlow, 'Segoe UI', sans-serif"; c.fillText([last ? `O ${t}º foi ${displayTitle(last)}` : null, day].filter(Boolean).join(" · "), 540, 820, 720);
  c.fillStyle = "#EBA840"; c.font = "600 44px 'Barlow Condensed', 'Arial Narrow', sans-serif"; c.fillText("MINHA ESTANTE VIRTUAL", 540, 1180);
  const blob = await new Promise(r => cv.toBlob(r, "image/jpeg", .92)); if (!blob) return;
  const name = `Marco ${t} filmes.jpg`; btn.disabled = true;
  try {
    const file = new File([blob], name, { type: "image/jpeg" });
    let ok = false; try { ok = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
    if (ok) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    if (S.downloads) { try { await S.downloads.save({ filename: name, data: blob }); } catch (e) { if (e?.code !== "declined") toast("Não consegui salvar a imagem."); } return; }
    toast("Este aparelho não deixou salvar daqui. Tire um print.");
  } finally { btn.disabled = false; }
}

/* 6. Comprei: a capa voa até a aba Estante */
function flyPrep(src) {
  if (!src || mvReduce()) return null; const r = src.getBoundingClientRect(); if (!r.width) return null;
  const fl = src.cloneNode(true); fl.classList.add("mv-fly"); Object.assign(fl.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
  return { fl, r };
}
function flyToShelf(f) {
  const tab = document.querySelector('nav.tabs a[data-v="estante"]');
  if (!f || !tab || !tab.getBoundingClientRect().width) return;
  const { fl, r } = f, tr = tab.getBoundingClientRect(); document.body.append(fl);
  const dx = tr.left + tr.width / 2 - (r.left + r.width / 2), dy = tr.top + tr.height / 3 - (r.top + r.height / 2);
  const a = fl.animate([
    { transform: "none" },
    { transform: `translate(${dx * .45}px,${dy * .45 - 80}px) scale(.9) rotate(-8deg)`, offset: .45 },
    { transform: `translate(${dx}px,${dy}px) scale(.16) rotate(6deg)`, opacity: .35 }], { duration: 760, easing: "cubic-bezier(.45,0,.55,1)", fill: "forwards" });
  a.onfinish = () => {
    fl.remove(); tab.classList.remove("mv-catch"); void tab.offsetWidth; tab.classList.add("mv-catch");
    tab.querySelector(".mv-plus")?.remove(); const p = el("span", { class: "mv-plus", text: "+1" }); tab.append(p);
    setTimeout(() => { p.remove(); tab.classList.remove("mv-catch"); }, 1500); navigator.vibrate && navigator.vibrate(12);
  };
}
