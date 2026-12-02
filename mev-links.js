/* Minha Estante Virtual
   Compartilhar por link: a coleção, as trocas e a lista de desejos viram páginas que abrem pelo link do app
   e se atualizam sozinhas. Só vai para o link o que a página mostra (título, ano, mídia, direção, visto;
   nas trocas, a cópia e o estado; nos desejos, formato, prioridade e preço-alvo). A coleção guardada não muda.
   Dados públicos em paginas/<id>; cada pessoa só escreve as próprias páginas. */
(() => {
  const APP_URL = "https://claude.ai/artifact/Eq3bZbkbTY6Y584y2V7LuD";
  const MODES = { all: { slug: "colecao", title: "Minha coleção", btn: "Coleção inteira" }, swap: { slug: "trocas", title: "Para troca ou venda", btn: "Só o que está para troca" }, wish: { slug: "desejos", title: "Lista de desejos", btn: "Lista de desejos" } };
  const BY_SLUG = Object.fromEntries(Object.entries(MODES).map(([k, v]) => [v.slug, k]));
  const CHUNK = 1200;
  const use = n => (window.claude && typeof window.claude.use === "function") ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  const toHex = s => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, "0")).join("");
  const fromHex = h => { try { return new TextDecoder().decode(new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)))); } catch (e) { return null; } };
  const linkOf = (mode, uid) => `${APP_URL}#ver-${MODES[mode].slug}-${toHex(uid)}`;

  /* ---------- linhas de cada página (mesmo conteúdo do antigo arquivo .html) ---------- */
  function rowsOf(mode) {
    if (mode === "wish") return wishSorted().map(w => [displayTitle(w), w.year || "", w.f || "qualquer formato", w.prio === "Alta" ? "prioridade alta" : "", w.price ? money(w.price) : ""]);
    if (mode === "swap") return myOffers().map(({ m, c }) => [displayTitle(m), m.year || "", [c.f, c.ed, c.dist].filter(Boolean).join(" · "), c.cond || "", c.swap]);
    return [...S.movies.values()].sort(byTitle).map(m => [displayTitle(m), m.year || "", copiesOf(m).map(c => c.f + (isSpecial(c) ? " " + c.ed : "")).join(" + "), m.director || "", m.watched ? "visto" : ""]);
  }

  /* ---------- quem compartilha ---------- */
  const L = { db: null, uid: null, head: null, last: {}, busy: false, ready: false };
  async function writeMode(mode) {
    const rows = rowsOf(mode).map(r => r.map(v => typeof v === "number" ? v : String(v)));
    const sig = hashStr(JSON.stringify(rows));
    if (L.last[mode] === sig || (L.head && L.head.sig && L.head.sig[mode] === sig)) { L.last[mode] = sig; return false; }
    const n = Math.max(1, Math.ceil(rows.length / CHUNK));
    const base = `paginas/${L.uid}/partes`;
    for (let i = 0; i < n; i++) await L.db.doc(`${base}/${mode}-${i}`).set({ rows: rows.slice(i * CHUNK, (i + 1) * CHUNK) });
    const old = (L.head && L.head.parts && L.head.parts[mode]) || 0;
    for (let i = n; i < old; i++) await L.db.doc(`${base}/${mode}-${i}`).delete().catch(() => {});
    L.last[mode] = sig;
    return { n, count: rows.length, sig };
  }
  const hashStr = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + "-" + s.length; };
  async function saveHead(h) { L.head = h; await L.db.doc(`paginas/${L.uid}`).set(h); }
  async function syncAll() {
    if (!L.ready || L.busy || !L.head) return;
    const on = Object.keys(MODES).filter(k => L.head.on && L.head.on[k]); if (!on.length) return;
    L.busy = true;
    try {
      let changed = false; const h = JSON.parse(JSON.stringify(L.head));
      for (const k of on) { if (!rowsOf(k).length) continue; const r = await writeMode(k); if (r) { changed = true; h.parts = { ...(h.parts || {}), [k]: r.n }; h.count = { ...(h.count || {}), [k]: r.count }; h.sig = { ...(h.sig || {}), [k]: r.sig }; } }
      const who = lsGet("sf.shareWho") || "";
      if (changed || (h.who || "") !== who) { h.at = Date.now(); h.who = who; await saveHead(h); }
    } catch (e) {} finally { L.busy = false; }
  }
  async function turnOn(mode) {
    L.busy = true;
    try {
      const r = await writeMode(mode); const h = JSON.parse(JSON.stringify(L.head || {}));
      h.on = { ...(h.on || {}), [mode]: true };
      if (r) { h.parts = { ...(h.parts || {}), [mode]: r.n }; h.count = { ...(h.count || {}), [mode]: r.count }; h.sig = { ...(h.sig || {}), [mode]: r.sig }; }
      h.at = Date.now(); h.who = lsGet("sf.shareWho") || ""; await saveHead(h);
      return true;
    } catch (e) { toast(e?.code === "quota_exceeded" ? "Acabou o espaço para páginas compartilhadas." : "Não consegui criar o link agora. Tente de novo."); return false; }
    finally { L.busy = false; }
  }
  async function turnOff(mode) {
    L.busy = true;
    try {
      const n = (L.head.parts && L.head.parts[mode]) || 0;
      for (let i = 0; i < n; i++) await L.db.doc(`paginas/${L.uid}/partes/${mode}-${i}`).delete().catch(() => {});
      const h = JSON.parse(JSON.stringify(L.head)); if (h.on) delete h.on[mode]; if (h.parts) delete h.parts[mode]; if (h.count) delete h.count[mode]; if (h.sig) delete h.sig[mode];
      delete L.last[mode]; await saveHead(h); return true;
    } catch (e) { toast("Não consegui desligar o link agora. Tente de novo."); return false; }
    finally { L.busy = false; }
  }

  /* ---------- cartão em Dados ---------- */
  let card = null;
  function findCard() { if (card && document.contains(card)) return card; card = [...document.querySelectorAll("#v-dados .card")].find(c => (c.querySelector("h2") || {}).textContent === "Página para compartilhar") || null; return card; }
  async function copy(text, inp) {
    try { await navigator.clipboard.writeText(text); toast("Link copiado"); }
    catch (e) { if (inp) { inp.focus(); inp.select(); } toast("Selecionei o link. Copie com Ctrl+C ou segurando o dedo."); }
  }
  function renderCard() {
    const c = findCard(); if (!c) return;
    const kids = [el("h2", { text: "Página para compartilhar" })];
    if (!L.ready) {
      kids.push(el("p", { class: "muted small", text: S.mode === "db" ? "Carregando…" : "Os links precisam da sua conta do Claude. Abra o app pelo Claude para criar links; enquanto isso, dá para baixar a página como arquivo." }));
    } else {
      kids.push(el("p", { class: "muted small", text: "Cada link abre uma página com busca e se atualiza sozinho quando você mexe na coleção. Quem abrir precisa estar com a conta do Claude aberta." }));
      const who = el("input", { type: "text", value: lsGet("sf.shareWho"), placeholder: "Ex.: Guilherme", maxlength: "40", style: "width:100%" });
      who.addEventListener("change", () => { lsSet("sf.shareWho", who.value.trim()); syncAll(); toast("Nome salvo"); });
      kids.push(el("label", { class: "f small", text: "Seu nome no topo da página (opcional)" }, who));
      for (const k of Object.keys(MODES)) {
        const on = !!(L.head && L.head.on && L.head.on[k]);
        if (!on) {
          kids.push(el("div", { class: "row", style: "align-items:center;justify-content:space-between;gap:.6rem;margin-top:.5rem" },
            el("span", { text: MODES[k].btn }),
            el("button", { class: "btn small", text: "Criar link", onclick: async ev => {
              const empty = { all: "A coleção está vazia.", swap: "Nenhuma cópia marcada para troca ou venda. Marque na ficha do filme, em cada cópia.", wish: "A lista de desejos está vazia." };
              if (!rowsOf(k).length) { toast(empty[k]); return; }
              ev.currentTarget.disabled = true; ev.currentTarget.textContent = "Criando…";
              if (await turnOn(k)) toast("Link criado"); renderCard();
            } })));
        } else {
          const url = linkOf(k, L.uid);
          const inp = el("input", { type: "text", readonly: "", value: url, "aria-label": `Link de ${MODES[k].btn}`, style: "width:100%;font-size:.85rem" });
          inp.addEventListener("focus", () => inp.select());
          const n = (L.head.count && L.head.count[k]) || 0;
          kids.push(el("div", { style: "margin-top:.8rem;padding-top:.6rem;border-top:1px solid var(--line)" },
            el("div", { style: "font-weight:600", text: `${MODES[k].btn} · ${fmtN(n)} ${n === 1 ? "item" : "itens"}` }), inp,
            el("div", { class: "row", style: "gap:.4rem;flex-wrap:wrap;margin-top:.4rem" },
              el("button", { class: "btn small", text: "Copiar link", onclick: () => copy(url, inp) }),
              el("a", { class: "btn ghost small", href: "https://wa.me/?text=" + encodeURIComponent(`${MODES[k].title}: ${url}`), target: "_blank", rel: "noopener", text: "Enviar no WhatsApp" }),
              el("button", { class: "btn ghost small", text: "Parar de compartilhar", onclick: async ev => { ev.currentTarget.disabled = true; if (await turnOff(k)) toast("Link desligado. Quem abrir vai ver que a lista não está mais disponível."); renderCard(); } }))));
        }
      }
    }
    kids.push(el("details", { class: "edit", style: "margin-top:.8rem" }, el("summary", { class: "small", text: "Baixar como arquivo .html" }),
      el("p", { class: "small muted", style: "margin:.4rem 0", text: "Para quem não tem conta do Claude: um arquivo que abre em qualquer navegador, mas não se atualiza." }),
      el("div", { class: "row", style: "gap:.4rem;flex-wrap:wrap" }, Object.keys(MODES).map(k => el("button", { class: "btn ghost small", text: MODES[k].btn, onclick: ev => saveSharePage(k, ev) })))));
    c.replaceChildren(...kids);
  }

  /* ---------- página de quem recebe o link ---------- */
  const st = document.createElement("style");
  st.textContent = `#verpag{position:fixed;inset:0;z-index:2147483000;background:var(--bg);color:var(--ink);overflow:auto;-webkit-overflow-scrolling:touch}
#verpag main{max-width:820px;margin:0 auto;padding:1.2rem 1rem 3rem}#verpag h1{font-size:clamp(1.6rem,6vw,2.2rem);line-height:1.1;margin:.2rem 0 .3rem}
#verpag .sub{color:var(--ink-2);margin:0 0 .6rem}#verpag input{width:100%;box-sizing:border-box;padding:.7rem;border:1px solid var(--line);border-radius:10px;font:inherit;font-size:16px;background:var(--surface);color:var(--ink);margin:.4rem 0 .8rem}
#verpag table{width:100%;border-collapse:collapse}#verpag td{border-bottom:1px solid var(--line);padding:.5rem .3rem;vertical-align:top}#verpag td:first-child{font-weight:600}#verpag td.y{color:var(--ink-2);white-space:nowrap}
#verpag .msg{padding:2rem 0;color:var(--ink-2)}#verpag .foot{margin-top:1.2rem;font-size:.85rem;color:var(--ink-2)}
@media(max-width:560px){#verpag td:nth-child(4),#verpag td:nth-child(5){display:none}}`;
  document.head.append(st);
  function parseHash() { const m = location.hash.match(/^#ver-(colecao|trocas|desejos)-([0-9a-f]+)$/); if (!m) return null; const uid = fromHex(m[2]); return uid ? { mode: BY_SLUG[m[1]], uid } : null; }
  let ov = null;
  function closeView() { if (ov) { ov.remove(); ov = null; document.documentElement.style.overflow = ""; } }
  async function openView(v) {
    closeView();
    ov = el("div", { id: "verpag", role: "dialog", "aria-modal": "true", "aria-label": MODES[v.mode].title });
    const main = el("main"); ov.append(main); document.body.append(ov); document.documentElement.style.overflow = "hidden";
    const VT = { all: "Coleção", swap: "Para troca ou venda", wish: "Lista de desejos" };
    const msg = t => main.replaceChildren(el("h1", { text: VT[v.mode] }), el("p", { class: "msg", text: t }), backBtn());
    const backBtn = () => el("button", { class: "btn ghost small", text: "Abrir a minha estante", onclick: () => { location.hash = "#estante"; } });
    msg("Carregando…");
    const db = await use("db");
    if (!db) { msg("Para ver esta lista, entre na sua conta do Claude e abra o link de novo."); return; }
    let done = false; const t = setTimeout(() => { if (!done) msg("Não consegui carregar a lista agora. Confira a internet e abra o link de novo."); }, 10000);
    try {
      const h = await db.doc(`paginas/${v.uid}`).get();
      const head = h.exists ? h.data() : null;
      if (!head || !head.on || !head.on[v.mode]) { done = true; clearTimeout(t); msg("Esta lista não está mais disponível. Peça um link novo para quem mandou."); return; }
      const n = (head.parts && head.parts[v.mode]) || 0; const rows = [];
      for (let i = 0; i < n; i++) { const d = await db.doc(`paginas/${v.uid}/partes/${v.mode}-${i}`).get(); if (d.exists && Array.isArray(d.data().rows)) rows.push(...d.data().rows); }
      done = true; clearTimeout(t);
      const q = el("input", { type: "search", placeholder: "Procurar", "aria-label": "Procurar" });
      const tb = el("tbody", {}, rows.map(r => el("tr", {}, (Array.isArray(r) ? r : []).map((x, i) => el("td", i === 1 ? { class: "y", text: String(x ?? "") } : { text: String(x ?? "") })))));
      const nn = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      const trs = [...tb.children]; const keys = trs.map(r => nn(r.textContent));
      q.addEventListener("input", () => { const k = nn(q.value); trs.forEach((r, i) => { r.style.display = !k || keys[i].includes(k) ? "" : "none"; }); });
      const when = head.at ? new Date(head.at).toLocaleDateString("pt-BR") : null;
      main.replaceChildren(el("h1", { text: head.who ? (v.mode === "all" ? `Coleção de ${head.who}` : `${VT[v.mode]} · ${head.who}`) : VT[v.mode] }),
        el("p", { class: "sub", text: [`${fmtN(rows.length)} ${rows.length === 1 ? "item" : "itens"}`, when ? `atualizado em ${when}` : null].filter(Boolean).join(" · ") }),
        q, el("table", {}, tb),
        el("p", { class: "foot", text: "Feito na Minha Estante Virtual." }), backBtn());
    } catch (e) { done = true; clearTimeout(t); msg("Não consegui carregar a lista agora. Abra o link de novo daqui a pouco."); }
  }
  const onHash = () => { const v = parseHash(); if (v) openView(v); else closeView(); };
  addEventListener("hashchange", onHash);
  onHash();

  /* ---------- liga quando a conta responde ---------- */
  const re0 = renderDados; renderDados = function () { re0(); renderCard(); };
  renderCard();
  (async () => {
    const [db, user] = await Promise.all([use("db"), use("user")]);
    if (!db || !user) { renderCard(); return; }
    const uid = await user.id().catch(() => null); if (!uid) { renderCard(); return; }
    L.db = db; L.uid = uid;
    try { const h = await db.doc(`paginas/${uid}`).get(); L.head = h.exists ? h.data() : { on: {} }; } catch (e) { L.head = { on: {} }; }
    L.ready = true; renderCard();
    // atualiza as páginas ligadas quando a coleção muda, no máximo a cada 15 s
    const tick = () => { if (S.loaded) syncAll(); };
    setTimeout(tick, 4000); setInterval(tick, 15000);
    document.addEventListener("visibilitychange", () => { if (document.hidden) tick(); });
  })();
})();
