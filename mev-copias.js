/* Minha Estante Virtual
   Cópias: local de guarda, compra, empréstimo, pré-venda, troca, box, temporadas, idioma e fotos.
   Ficha: dados da base, edições conhecidas, campos personalizados e "vendi ou troquei". */

const daysSince = iso => iso ? Math.floor((new Date(hojeISO() + "T12:00:00") - new Date(iso + "T12:00:00")) / 864e5) : null;
const LOAN_LATE = 30;
const knownLocs = () => [...new Set([...S.movies.values()].flatMap(m => copiesOf(m).map(c => c.loc)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
const knownStores = () => [...new Set(["Amazon", "Mercado Livre", "Loja da Versátil", "Loja Colecione Clássicos", "Sebo do Centro", "Feira de colecionadores", "Grupo de colecionadores", "Presente", ...[...S.movies.values()].flatMap(m => copiesOf(m).map(c => c.store)).filter(Boolean)])];
const knownFriends = () => [...new Set([...S.movies.values()].flatMap(m => copiesOf(m).map(c => c.loan && c.loan.to)).filter(Boolean))];
const photoKey = (mid, cid, slot) => `${mid}|${cid}|${slot}`;
const SLOTS = [["front", "Frente"], ["back", "Verso"], ["spine", "Lombada"]];

/* cartão da cópia, com o que importa à vista */
copyCard = function (c, onEdit) {
  const late = c.loan && daysSince(c.loan.since) > LOAN_LATE;
  const tags = [
    c.status === "pre" ? el("span", { class: "badge preb", text: "Pré-venda" }) : null,
    c.loan ? el("span", { class: "badge loanb", text: `Com ${c.loan.to}` }) : null,
    c.swap ? el("span", { class: "badge f-none", text: c.swap === "venda" ? "À venda" : c.swap === "troca" ? "Para troca" : "Troca ou venda" }) : null,
    c.box ? el("span", { class: "badge f-none", text: "Box" }) : null
  ].filter(Boolean);
  return el("button", { class: "cp " + fcls(c.f) + (isSteel(c) ? " steel" : ""), onclick: onEdit, "aria-label": `Editar cópia em ${c.f}` },
    el("span", { class: "cp-spine", "aria-hidden": "true" }),
    el("span", { class: "cp-main" },
      el("span", { class: "cp-t" }, el("span", { class: "badge " + fcls(c.f), text: c.f === "4K UHD" ? "4K" : c.f }), " ", c.seasons ? c.seasons + " · " : "", c.ed || "Edição padrão"),
      tags.length ? el("span", { style: "display:flex;gap:.25rem;flex-wrap:wrap;margin:.15rem 0" }, tags) : null,
      el("span", { class: "cp-s", text: [c.dist, c.reg ? `Região ${c.reg}` : null, c.cond, langLabel(c.leg, c.dub)].filter(Boolean).join(" · ") || "Toque para anotar distribuidora, região e estado" }),
      c.loc ? el("span", { class: "cp-s", text: "Onde está: " + c.loc }) : null,
      c.price != null || c.store ? el("span", { class: "cp-s", text: [c.price != null ? `Pago ${money(c.price)}` : null, c.store, c.buy ? fmtDate(c.buy) : null].filter(Boolean).join(" · ") }) : null,
      c.loan ? el("span", { class: "cp-s" + (late ? " flag" : ""), text: `Emprestado para ${c.loan.to}${c.loan.since ? ` há ${daysSince(c.loan.since)} dias` : ""}${late ? ". Hora de pedir de volta" : ""}` }) : null,
      c.box ? el("span", { class: "cp-s", text: "Parte de " + c.box }) : null,
      c.ean ? el("span", { class: "cp-s mono", text: "Código " + c.ean }) : null,
      c.note ? el("span", { class: "cp-s", text: c.note }) : null),
    el("span", { class: "cp-edit", text: "Editar" }));
};

/* formulário da cópia */
copyForm = function (id, c, draw) {
  const isNew = !c; const m0 = S.movies.get(id) || {};
  const c0 = c || { f: S.addFmt, id: cid() };
  const fsel = el("select", {}, myFormats([c0.f]).map(f => el("option", { value: f, text: f }))); fsel.value = c0.f;
  const field = (lab, input, wide) => el("label", { class: "f small" + (wide ? " wide" : "") }, lab, input);
  const txt = (v, ph, list, max = "60") => el("input", { type: "text", value: v || "", placeholder: ph || "", list: list || null, maxlength: max });
  const ed = txt(c0.ed, "Padrão, Steelbook…", "cp-ed"), dist = txt(c0.dist, "Ex.: Versátil", "cp-dist"), reg = txt(c0.reg, "A, B, 1, 4, Livre", "cp-reg", "20");
  const cond = el("select", {}, el("option", { value: "", text: "Não informado" }), CONDS.map(v => el("option", { value: v, text: v }))); cond.value = c0.cond || "";
  const ean = el("input", { type: "text", inputmode: "numeric", value: c0.ean || "", placeholder: "Só números", maxlength: "14" });
  const note = txt(c0.note, "Ex.: com luva, encarte, autografado", null, "300");
  const yn = v => { const s = el("select", {}, el("option", { value: "", text: "Não sei" }), el("option", { value: "1", text: "Sim" }), el("option", { value: "0", text: "Não" })); s.value = v === 1 ? "1" : v === 0 ? "0" : ""; return s; };
  const leg = yn(c0.leg), dub = yn(c0.dub);
  const loc = txt(c0.loc, "Ex.: Estante da sala · Prateleira 3", "cp-loc", "80");
  const price = el("input", { type: "number", min: "0", step: "0.01", inputmode: "decimal", value: c0.price ?? "", placeholder: "Ex.: 89,90" });
  const store = txt(c0.store, "Ex.: Amazon, sebo, presente", "cp-store");
  const buy = el("input", { type: "date", value: c0.buy || (isNew ? hojeISO() : "") });
  const pre = el("input", { type: "checkbox", style: "width:20px;height:20px;accent-color:var(--action)" }); pre.checked = c0.status === "pre";
  const loanTo = txt(c0.loan && c0.loan.to, "Nome de quem pegou", "cp-friends");
  const loanSince = el("input", { type: "date", value: (c0.loan && c0.loan.since) || "" });
  loanTo.addEventListener("input", () => { if (loanTo.value.trim() && !loanSince.value) loanSince.value = hojeISO(); });
  const swap = el("select", {}, [["", "Não"], ["troca", "Para troca"], ["venda", "À venda"], ["troca ou venda", "Troca ou venda"]].map(([v, l]) => el("option", { value: v, text: l }))); swap.value = c0.swap || "";
  const boxIn = txt(c0.box, "Ex.: Trilogia O Senhor dos Anéis", null, "120");
  const seasons = m0.kind === "serie" ? txt(c0.seasons, "Ex.: Temporada 1, Série completa") : null;
  const quick = el("div", { class: "chips" }, ["Steelbook", "Edição de colecionador", "Edição limitada", "Mediabook"].map(v => el("button", { type: "button", class: "chip", text: v, onclick: () => { ed.value = v; } })));
  /* fotos da cópia: frente, verso e lombada, guardadas no IndexedDB */
  const photos = el("div", { class: "ph-row" });
  const drawPhotos = async () => {
    photos.replaceChildren(...await Promise.all(SLOTS.map(async ([slot, lab]) => {
      const k = photoKey(id, c0.id, slot); const src = await IDB.get("photos", k);
      const inp = el("input", { type: "file", accept: "image/*", capture: "environment", class: "hidden" });
      inp.addEventListener("change", async e => {
        const f = e.target.files[0]; if (!f) return; const d = await makeThumb(f); if (!d) { toast("Não consegui usar essa foto."); return; }
        await IDB.put("photos", k, d);
        if (slot === "front" && !(S.movies.get(id) || {}).cover) { await put({ ...S.movies.get(id), cover: d }); render(); refreshTicket(id); }
        drawPhotos(); toast(`Foto da ${lab.toLowerCase()} salva`);
      });
      const tile = el("button", { type: "button", class: "ph-tile" + (src ? " has" : ""), "aria-label": src ? `Trocar foto: ${lab}` : `Adicionar foto: ${lab}`, onclick: () => inp.click() }, src ? el("img", { src, alt: "" }) : el("span", { text: "+" }), el("small", { text: lab }));
      const rm = src ? el("button", { type: "button", class: "linkish small", style: "color:var(--warn)", text: "Tirar", onclick: async () => { await IDB.del("photos", k); drawPhotos(); } }) : null;
      return el("div", { class: "ph-cell" }, tile, rm, inp);
    })));
  };
  drawPhotos();
  const save = async () => {
    const cur0 = S.movies.get(id); if (!cur0) return; const cps = copiesOf(cur0);
    const code = ean.value.replace(/\D/g, "");
    if (code && !/^\d{8,14}$/.test(code)) { toast("O código de barras tem de 8 a 14 dígitos."); return; }
    const nc = { id: c0.id, f: fsel.value, ed: ed.value.trim() || null, dist: dist.value.trim() || null, reg: reg.value.trim() || null, cond: cond.value || null, ean: code || null, note: note.value.trim() || null, at: isNew ? Date.now() : c.at,
      leg: leg.value === "" ? null : +leg.value, dub: dub.value === "" ? null : +dub.value, loc: loc.value.trim() || null, price: price.value === "" ? null : +price.value, store: store.value.trim() || null, buy: buy.value || null,
      status: pre.checked ? "pre" : null, loan: loanTo.value.trim() ? { to: loanTo.value.trim(), since: loanSince.value || hojeISO() } : null, swap: swap.value || null, box: boxIn.value.trim() || null, seasons: seasons ? seasons.value.trim() || null : null };
    const wasLoan = c && c.loan, nowLoan = nc.loan;
    try {
      await put(withCopies(cur0, isNew ? [...cps, nc] : cps.map(x => x.id === c.id ? nc : x))); render(); draw(null);
      toast(isNew ? "Cópia adicionada" : wasLoan && !nowLoan ? `Devolvido por ${wasLoan.to}` : !wasLoan && nowLoan ? `Emprestado para ${nowLoan.to}` : "Cópia salva");
    } catch (e) { toast("Não consegui salvar a cópia."); }
  };
  let formEl = null;
  const doRemove = async () => {
    const cur0 = S.movies.get(id); if (!cur0) return;
    try { await put(withCopies(cur0, copiesOf(cur0).filter(x => x.id !== c.id))); render(); draw(null);
      toast("Cópia removida", { label: "Desfazer", fn: async () => { const m2 = S.movies.get(id); if (m2) { await put(withCopies(m2, [...copiesOf(m2), c])); render(); draw(null); } } });
    } catch (e) { toast("Não consegui remover a cópia."); }
  };
  const remove = () => {
    const cur0 = S.movies.get(id); if (!cur0) return;
    if (copiesOf(cur0).length === 1 && formEl && !formEl.querySelector(".cp-confirm")) {
      formEl.append(el("div", { class: "cp-confirm" }, el("p", { text: "É a única cópia deste filme. Quer tirar o filme da coleção também?" }),
        el("div", { class: "row" }, el("button", { class: "btn danger small", text: "Tirar o filme da coleção", onclick: () => removeWithUndo(S.movies.get(id)) }), el("button", { class: "btn ghost small", text: "Só apagar a cópia", onclick: doRemove }))));
      return;
    }
    doRemove();
  };
  const grpH = t => el("div", { class: "cp-sec wide", text: t });
  return formEl = el("div", { class: "cp-form" },
    el("div", { class: "cp-grid" },
      field("Formato", fsel), field("Estado", cond),
      seasons ? field("Temporadas", seasons, true) : null,
      el("div", { class: "wide" }, field("Edição", ed), quick),
      field("Distribuidora", dist), field("Região", reg),
      field("Código de barras", ean, true),
      grpH("Idioma"), field("Legenda em português", leg), field("Dublagem em português", dub),
      grpH("Onde está"), field("Estante, prateleira ou caixa", loc, true),
      grpH("Compra"), field("Valor pago (R$)", price), field("Data", buy), field("Loja", store, true),
      el("label", { class: "row wide", style: "font-weight:500;gap:.5rem" }, pre, "Pré-venda: comprei, ainda não chegou"),
      grpH("Empréstimo"), field("Emprestado para", loanTo), field("Desde", loanSince),
      c0.loan ? el("button", { type: "button", class: "btn ghost small wide", text: `${c0.loan.to} devolveu`, onclick: () => { loanTo.value = ""; loanSince.value = ""; save(); } }) : null,
      grpH("Troca e box"), field("Disponível para o grupo", swap), field("Faz parte do box", boxIn),
      grpH("Fotos desta cópia"), el("div", { class: "wide" }, photos, el("p", { class: "small muted", style: "margin:.3rem 0 0", text: "As fotos ficam guardadas neste aparelho." })),
      field("Observação", note, true)),
    el("datalist", { id: "cp-ed" }, EDITIONS.map(v => el("option", { value: v }))), el("datalist", { id: "cp-dist" }, distList().map(v => el("option", { value: v }))), el("datalist", { id: "cp-reg" }, REGIONS.map(v => el("option", { value: v }))),
    el("datalist", { id: "cp-loc" }, knownLocs().map(v => el("option", { value: v }))), el("datalist", { id: "cp-store" }, knownStores().map(v => el("option", { value: v }))), el("datalist", { id: "cp-friends" }, knownFriends().map(v => el("option", { value: v }))),
    el("div", { class: "row" },
      el("button", { class: "btn small", text: isNew ? "Adicionar cópia" : "Salvar cópia", onclick: save }),
      el("button", { class: "btn ghost small", text: "Cancelar", onclick: () => draw(null) }),
      isNew ? null : el("button", { class: "btn ghost small", text: "Vendi ou troquei", onclick: () => soldFlow(id, c) }),
      isNew ? null : el("button", { class: "btn danger small", text: "Remover cópia", onclick: remove })));
};

/* vendeu, trocou ou doou: a cópia sai, o histórico fica em "Já tive" */
S.past = simGet("mev.past", []);
const savePast = () => { if (S.mode === "db" && S.meta) S.meta.doc("past").set({ list: S.past.slice(0, 3000) }).catch(() => toast("Não consegui salvar o histórico de Já tive.")); else simSet("mev.past", S.past); };
function soldFlow(id, c) {
  let how = "vendido";
  const chips = el("div", { class: "chips" }); const draw = () => chips.replaceChildren(...[["vendido", "Vendi"], ["trocado", "Troquei"], ["doado", "Doei"]].map(([v, l]) => el("button", { class: "chip", "aria-pressed": String(how === v), text: l, onclick: () => { how = v; draw(); } }))); draw();
  const to = el("input", { type: "text", placeholder: "Ex.: Bruno do grupo, Mercado Livre", maxlength: "60" });
  const val = el("input", { type: "number", min: "0", step: "0.01", inputmode: "decimal", placeholder: "Ex.: 40" });
  const when = el("input", { type: "date", value: hojeISO() });
  const m = S.movies.get(id);
  openSmallSheet(`Saiu da coleção: ${displayTitle(m)}`,
    el("p", { class: "small muted", text: `${c.f}${c.ed ? " " + c.ed : ""}. A cópia vai para "Já tive", com data e valor, e deixa de contar na estante.` }), chips,
    el("div", { class: "cp-grid", style: "margin-top:.8rem" }, el("label", { class: "f small wide" }, "Para quem ou onde", to), el("label", { class: "f small" }, "Valor (R$)", val), el("label", { class: "f small" }, "Data", when)),
    el("button", { class: "btn wide", text: "Confirmar", onclick: async () => {
      const cur0 = S.movies.get(id); if (!cur0) return; const rest = copiesOf(cur0).filter(x => x.id !== c.id);
      const entry = { cid: cur0.cid || null, title: cur0.title, titlePt: cur0.titlePt, year: cur0.year, f: c.f, ed: c.ed || null, how, to: to.value.trim() || null, price: val.value === "" ? null : +val.value, when: when.value || hojeISO(), paid: c.price ?? null };
      S.past.unshift(entry); savePast();
      if (rest.length) await put(withCopies(cur0, rest)); else await del(id);
      closeSheet(); render();
      toast(rest.length ? "Cópia foi para Já tive" : "Filme foi para Já tive", { label: "Desfazer", fn: async () => { S.past = S.past.filter(p => p !== entry); savePast(); const now = S.movies.get(id); await put(now ? withCopies(now, [...copiesOf(now), c]) : withCopies(cur0, [c])); render(); } });
    } }));
}

/* ingresso com o que a base e as cópias dizem */
const ticketView0 = ticketView;
ticketView = function (m) {
  const t = ticketView0(m); const meta = t.querySelector(".tk-meta"); const cps = copiesOf(m);
  const cell = (k, v, wide) => v ? el("div", { class: "tk-c" + (wide ? " wide" : "") }, el("span", { text: k }), el("b", { text: v })) : null;
  const locs = [...new Set(cps.map(c => c.loc).filter(Boolean))];
  const paid = cps.filter(c => c.price != null); const tot = paid.reduce((s, c) => s + c.price, 0);
  const lg = cps.some(c => c.leg === 1) ? "Sim" : cps.some(c => c.leg === 0) ? "Não" : null;
  const CF = (S.prefs.custom || []).map(f => { const v = (m.custom || {})[f.id]; return v === undefined || v === null || v === "" || v === false ? null : cell(f.name, v === true ? "Sim" : String(v)); }).filter(Boolean);
  if (meta) meta.append(...[cell("Legenda PT", lg), cell("Pago", paid.length ? money(tot) : null), cell(m.kind === "serie" ? "Tipo" : null, m.kind === "serie" ? "Série" : null), cell("Onde está", locs.join(" · "), true), ...CF,
    el("div", { class: "tk-c wide tk-src" }, el("span", { text: "Fonte da ficha" }), el("b", { text: m.cid ? "Base de dados" : m.enriched ? "Sugerida pelo Claude, sem conferência" : "Digitada por você" }))].filter(Boolean));
  return t;
};

/* ficha: edições conhecidas, campos personalizados e atalhos novos */
const openDetail0 = openDetail;
openDetail = function (id) {
  openDetail0(id);
  const m = S.movies.get(id); const sh = $("#sheet"); if (!m || !sh.classList.contains("on")) return;
  const acts = sh.querySelector(".tk-actions");
  if (acts && copiesOf(m).some(c => c.loc)) acts.append(el("button", { class: "btn ghost small", text: "Ver na estante", onclick: () => { closeSheet(); openShelfMap(m.id); } }));
  const edit = sh.querySelector("details.edit");
  const blocks = [];
  if (m.cid && edsOf(m.cid).length) {
    const mine = new Set(copiesOf(m).map(c => eanKey(c.ean)).filter(Boolean));
    const eds = [...edsOf(m.cid)].sort((a, b) => RANKF[b.f] - RANKF[a.f] || (isBR(b) - isBR(a)));
    const ul = el("ul", { class: "list" }, eds.map(e => el("li", {}, el("div", { class: "item", style: "cursor:default;align-items:flex-start" },
      el("span", { class: "badge " + fcls(e.f), text: e.f === "4K UHD" ? "4K" : e.f }),
      el("div", { class: "grow" }, el("div", { class: "t", style: "font-weight:500", text: [e.tp2, e.di, e.ed].filter(Boolean).join(" · ") || e.f }),
        el("div", { class: "s", text: [langLabel(e.lg, e.db), e.rg ? "região " + e.rg : null, e.dt ? (isFuture(e) ? `chega em ${fmtDate(e.dt)}` : `lançado em ${fmtDate(e.dt)}`) : e.ry ? `lançado em ${e.ry}` : null, e.pr ? money(e.pr) : null, e.mine ? "você mandou para a base" : null].filter(Boolean).join(" · ") })),
      mine.has(eanKey(e.e)) ? el("span", { class: "have", text: "Sua" }) : el("button", { class: "btn ghost small", text: "Tenho", onclick: async () => { await put(mergeInto(S.movies.get(id), { copies: [{ ...edCopy(e), at: Date.now(), buy: hojeISO(), status: isFuture(e) ? "pre" : null }], forceCopy: true })); render(); openDetail(id); toast("Cópia adicionada"); } })))));
    blocks.push(el("details", { class: "edit" }, el("summary", { text: `Edições conhecidas na base (${eds.length})` }), el("p", { class: "small muted", style: "margin:.6rem 0 0" }, "Todas as edições deste título que a base conhece, nacionais primeiro."), ul));
  }
  const CF = S.prefs.custom || [];
  if (CF.length) {
    const vals = { ...(m.custom || {}) };
    const inputs = CF.map(f => {
      const v = vals[f.id];
      const inp = f.type === "bool" ? el("input", { type: "checkbox", style: "width:22px;height:22px;accent-color:var(--action)" }) : el("input", { type: f.type === "num" ? "number" : "text", value: v ?? "", maxlength: "120" });
      if (f.type === "bool") inp.checked = !!v;
      return [f, inp, f.type === "bool" ? el("label", { class: "row", style: "font-weight:500" }, inp, f.name) : el("label", { class: "f small" }, f.name, inp)];
    });
    blocks.push(el("details", { class: "edit" }, el("summary", { text: "Campos personalizados" }),
      el("div", { class: "stack", style: "margin-top:.7rem" }, inputs.map(x => x[2]),
        el("button", { class: "btn small", text: "Salvar campos", onclick: async () => {
          const out = {}; for (const [f, inp] of inputs) { const v = f.type === "bool" ? inp.checked : f.type === "num" ? (inp.value === "" ? null : +inp.value) : inp.value.trim(); if (v !== null && v !== "" && v !== false) out[f.id] = v; }
          await put({ ...S.movies.get(id), custom: out }); render(); refreshTicket(id); toast("Campos salvos");
        } }))));
  }
  if (edit) for (const b of blocks) edit.before(b);
};
document.head.append(el("style", { text: `
.cp-sec{font-family:"Barlow Condensed",sans-serif;text-transform:uppercase;letter-spacing:.1em;font-size:.78rem;color:var(--action);font-weight:600;margin-top:.5rem;border-top:1px solid var(--line);padding-top:.55rem}
.cp-grid input[type=date]{min-height:42px}
.ph-row{display:flex;gap:.6rem}.ph-cell{display:flex;flex-direction:column;align-items:center;gap:.2rem}
.ph-tile{width:74px;aspect-ratio:2/3;border:2px dashed var(--line);border-radius:8px;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.2rem;padding:0;overflow:hidden;position:relative;color:var(--ink-2)}
.ph-tile span{font-size:1.4rem;line-height:1}.ph-tile small{font-size:.72rem}
.ph-tile.has{border-style:solid}.ph-tile.has img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ph-tile.has small{position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,.55);color:#fff;text-align:center}
.tk-src b{font-weight:500;font-size:.88rem;color:var(--ink-2)}
` }));

/* temporadas diferentes da mesma série não são duplicata */
findDups = function () {
  const out = [];
  for (const m of S.movies.values()) {
    if (m.dupOk) continue;
    const g = new Map(); for (const c of copiesOf(m)) { const k = c.f + "|" + (isSpecial(c) ? c.ed.toLowerCase() : "padrão") + "|" + (c.seasons || "") + "|" + (c.box || ""); g.set(k, (g.get(k) || []).concat(c)); }
    for (const [, cs] of g) if (cs.length > 1) out.push({ m, f: cs[0].f, ed: isSpecial(cs[0]) ? cs[0].ed : null, n: cs.length });
  }
  return out.sort((a, b) => byTitle(a.m, b.m));
};
