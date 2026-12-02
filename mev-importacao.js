/* Minha Estante Virtual
   Importação, segunda versão. Carregado por último; troca funções da importação sem mexer na coleção guardada.
   - título original preferido e títulos invertidos ("Matrix, The") desvirados
   - formato escolhido por expressão quando a descrição não cita a mídia, lembrado para as próximas
   - colunas novas: título no Brasil, código de barras, região, estado, local, valor, data e loja da compra,
     embalagem, comentário da cópia, gêneros, duração, ID do IMDb e tipo
   - o que sobra da descrição depois do formato vira a edição da cópia
   - conflitos com a coleção aparecem na prévia
   - reconhece o app de origem, lembra as colunas escolhidas e mostra o que fica de fora
   - casa filmes por código de barras e ID do IMDb antes do título
   - desfazer a importação
   - o complemento automático pode responder "não reconheço" */
(() => {
  const IMP = { choice: {}, cur: null };
  const TAG_REV = "revisar";
  const lowH = h => String(h || "").trim().toLowerCase();

  /* ---------- títulos ---------- */
  const ART = ["the", "a", "an", "o", "os", "as", "um", "uma", "el", "la", "los", "las", "le", "les", "il", "lo", "gli", "der", "die", "das"];
  function unflip(t) {
    const s = String(t || "").trim();
    let m = s.match(/^(.+?),\s*(l['’])(\s*\(\d{4}\))?$/i); if (m) return m[2] + m[1] + (m[3] || "");
    m = s.match(/^(.+?),\s*([A-Za-zÀ-ÿ]+)(\s*\(\d{4}\))?$/);
    if (m && ART.includes(m[2].toLowerCase())) return m[2] + " " + m[1] + (m[3] || "");
    return s;
  }

  /* ---------- colunas extras ---------- */
  const XC = {
    orig: /^(original title|t[íi]tulo original)$/,
    titlePt: /^(t[íi]tulo no brasil|t[íi]tulo em portugu[êe]s|t[íi]tulo nacional|t[íi]tulo pt|t[íi]tulo traduzido|brazilian title)$/,
    ean: /^(barcode|upc|ean|upc\/ean|ean\/upc|upc-ean|gtin|c[óo]digos? de barras)$/,
    reg: /^(region|regi[ãa]o|zona)$/,
    cond: /^(condition|condi[çc][ãa]o|estado|estado de conserva[çc][ãa]o|conserva[çc][ãa]o)$/,
    loc: /^(storage location|location|local|localiza[çc][ãa]o|onde est[áa]|prateleira|estante)$/,
    price: /^(purchase price|price|paid|pre[çc]o|pre[çc]o pago|valor|valor pago|valor pago \(r\$\)|custo)$/,
    buy: /^(purchase date|bought|bought on|data de compra|data da compra|comprado em)$/,
    store: /^(store|purchased at|bought at|loja|comprado na|comprado no)$/,
    pkg: /^(packaging|package|case|case type|embalagem|tipo de embalagem)$/,
    cnote: /^(comments?|coment[áa]rios?|copy notes?|notas? da c[óo]pia)$/,
    genres: /^(genres?|g[êe]neros?|category)$/,
    runtime: /^(runtime|runtime \(mins\)|running time|dura[çc][ãa]o|dura[çc][ãa]o \(min\)|minutos)$/,
    imdb: /^(const|tconst|imdb id|imdb_id|id imdb|imdb)$/,
    ttype: /^(title type|tipo)$/,
    added: /^(created|date created|data de cadastro|cadastrado em|entrou no app)$/
  };
  const XF = [["Título no Brasil", "titlePt"], ["Código de barras", "ean"], ["Região", "reg"], ["Estado", "cond"], ["Onde está", "loc"],
    ["Valor pago", "price"], ["Data da compra", "buy"], ["Loja", "store"], ["Embalagem", "pkg"], ["Comentário da cópia", "cnote"],
    ["Gêneros", "genres"], ["Duração", "runtime"], ["ID do IMDb", "imdb"], ["Filme ou série", "ttype"]];
  const BASEF = ["title", "year", "director", "tags", "watched", "notes", "position", "date", "rating", "edition", "dist"];

  function guessExtra(H, map) {
    const used = new Set(BASEF.map(k => map[k]).filter(i => i >= 0));
    if (map.fmt && map.fmt.startsWith("c:")) used.add(+map.fmt.slice(2));
    const x = {};
    for (const k of Object.keys(XC)) x[k] = H.findIndex((h, i) => XC[k].test(h) && (k === "orig" || k === "added" || k === "buy" || !used.has(i)));
    // "tipo" só vale como filme/série se ninguém usou essa coluna como formato
    if (x.ttype >= 0 && H[x.ttype] === "tipo" && used.has(x.ttype)) x.ttype = -1;
    return x;
  }
  const filled = (rows, i) => rows.length ? rows.filter(r => String(r[i] ?? "").trim()).length / rows.length : 0;

  /* ---------- valores ---------- */
  const GEN_EN = { "action": "Ação", "adventure": "Aventura", "animation": "Animação", "comedy": "Comédia", "crime": "Crime", "documentary": "Documentário", "drama": "Drama", "family": "Família", "fantasy": "Fantasia", "western": "Faroeste", "sci fi": "Ficção científica", "scifi": "Ficção científica", "science fiction": "Ficção científica", "war": "Guerra", "history": "História", "biography": "História", "mystery": "Mistério", "musical": "Musical", "music": "Musical", "romance": "Romance", "thriller": "Suspense", "suspense": "Suspense", "horror": "Terror", "terror": "Terror", "film noir": "Crime", "noir": "Crime", "ficcao": "Ficção científica" };
  function mapGenres(s) {
    const out = [];
    for (const p of String(s || "").split(/[,;|\/]/)) { const n = norm(p); if (!n) continue; const g = GENRES.find(x => norm(x) === n) || GEN_EN[n]; if (g && !out.includes(g)) out.push(g); }
    return out.slice(0, 3);
  }
  function mapCond(v) {
    const n = norm(v); if (!n) return null;
    const pt = CONDS.find(c => norm(c) === n); if (pt) return pt;
    if (/sealed|lacrad/.test(n)) return "Lacrado";
    if (/very good|^vg$|otimo|muito bom/.test(n)) return "Muito bom";
    if (/^(mint|near mint|nm|m|novo|new|like new|excellent|excelente|perfeito)$/.test(n)) return "Excelente";
    if (/^(good|g|bom)$/.test(n)) return "Bom";
    if (/fair|acceptable|regular|usado|used/.test(n)) return "Regular";
    if (/poor|damaged|danificad|ruim|riscad/.test(n)) return "Danificado";
    return null;
  }
  function parseMoney(v) {
    let s = String(v ?? "").replace(/[^\d,.-]/g, ""); if (!/\d/.test(s)) return null;
    const lc = s.lastIndexOf(","), ld = s.lastIndexOf(".");
    if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else if (lc >= 0) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = +s; return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  }
  const mapReg = v => { let s = String(v || "").replace(/^(region|regi[ãa]o|zona)\s*/i, "").trim(); if (!s) return null; if (/^(free|livre|all|0|0 \(all\))$/i.test(s)) return "Livre"; return s.replace(/\(all\)/i, "(livre)").slice(0, 20); };
  const mapEan = v => { const s = String(v || ""); const m = s.match(/\d{8,14}/); if (m && !/\d/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 1))) return m[0]; const d = s.replace(/\D/g, ""); return /^\d{8,14}$/.test(d) ? d : null; };
  const STD_PKG = /^(keep ?case|amaray|standard|padr[ãa]o|caixa comum|normal)$/i;
  /* o que sobra da descrição depois de tirar o formato; só vira edição se for curto e sem frases */
  function edFrom(txt) {
    let s = String(txt || "");
    s = s.replace(/(4\s?k|uhd|ultra\s?hd)(\s*(ultra\s*hd|uhd))?(\s*blu[\s-]?ray)?|blu[\s-]?ray(\s*(4\s?k|uhd))?|bluray|\bbd\b|\bdvd\b|\bvhs\b/gi, " ");
    s = s.replace(/\s+/g, " ").replace(/^[\s\-–—,;:/+|.]+|[\s\-–—,;:/+|]+$/g, "").replace(/\s+(com|de|em|e|do|da)$/i, "").trim();
    if (s.length < 3 || s.length > 50 || /[.!?]\s/.test(s) || /[.!?]$/.test(s) || s.split(" ").length > 7) return null;
    return s[0].toUpperCase() + s.slice(1);
  }
  const phraseKey = m => norm(m._ed || m.note || "");

  /* ---------- frases e perfis lembrados (neste aparelho) ---------- */
  const simGet2 = (k, d) => { try { const v = SIMLS.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const simSet2 = (k, v) => { try { SIMLS.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const frases = () => simGet2("mev.frasesFormato", {});
  function saveFrases(ch) { const f = { ...frases() }; for (const [k, v] of Object.entries(ch)) { if (v) f[k] = v; else delete f[k]; } simSet2("mev.frasesFormato", f); }
  const sigOf = H => H.join("|");
  function loadProfile(H) {
    const p = simGet2("mev.perfisImp", {})[sigOf(H)]; if (!p || !p.map) return null;
    const ok = i => typeof i !== "number" || i < H.length;
    if (!BASEF.every(k => ok(p.map[k])) || !Object.values(p.map.x || {}).every(ok)) return null;
    if (String(p.map.fmt || "").startsWith("c:") && +p.map.fmt.slice(2) >= H.length) return null;
    return JSON.parse(JSON.stringify(p.map));
  }
  function saveProfile(H, map) {
    const all = simGet2("mev.perfisImp", {}); all[sigOf(H)] = { map, at: Date.now() };
    const keep = Object.entries(all).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 30);
    simSet2("mev.perfisImp", Object.fromEntries(keep));
  }
  function detectSource(H, t) {
    const has = (...ks) => ks.every(k => H.includes(k));
    if (t.lb && H.includes("position")) return "Lista do Letterboxd";
    if (t.lb || has("letterboxd uri")) return "Exportação do Letterboxd";
    if (has("const", "title type")) return H.includes("your rating") ? "Notas do IMDb" : "Lista do IMDb";
    if (has("título no brasil", "cópias")) return "Planilha da Minha Estante Virtual";
    if (has("sort title") || H.some(h => /^(upc|ean|barcode|upc\/ean)$/.test(h))) return "Backup de app de colecionador";
    return null;
  }

  /* ---------- leitura das linhas ---------- */
  const buildItems1 = buildItems;
  buildItems = function (t, map) {
    const items = buildItems1(t, map);
    const X = map.x || {}; const has = k => X[k] >= 0;
    const rowsF = t.rows.filter(r => (r[map.title] || "").trim());
    const fc = map.fmt && map.fmt.startsWith("c:") ? +map.fmt.slice(2) : -1;
    return items.map((it, k) => {
      const r = rowsF[k] || []; const g = i => i >= 0 ? String(r[i] ?? "").trim() : "";
      const o = { ...it, title: unflip(it.title) };
      if (!it.year) { const s = splitTitleYear(o.title); if (s.year) { o.title = s.title; o.year = s.year; } }
      if (has("titlePt")) { const a = unflip(g(X.titlePt)); if (a && norm(a) !== norm(o.title)) o.titlePt = a; }
      if (has("genres")) { const gs = mapGenres(g(X.genres)); if (gs.length) o.genres = gs; }
      if (has("runtime")) { const n = parseInt(g(X.runtime), 10); if (n > 0 && n < 1500) o.runtime = n; }
      if (has("ttype") && /tv ?(series|mini ?series)|s[ée]rie|series/i.test(g(X.ttype))) o.kind = "serie";
      const im = (has("imdb") ? g(X.imdb) : r.join(" ")).match(/\btt\d{7,9}\b/); if (im) o.imdb = im[0];
      const cp = {};
      if (has("ean")) cp.ean = mapEan(g(X.ean));
      if (has("reg")) cp.reg = mapReg(g(X.reg));
      if (has("cond")) cp.cond = mapCond(g(X.cond));
      if (has("loc")) cp.loc = g(X.loc) || null;
      if (has("price")) { const v = parseMoney(g(X.price)); cp.price = v > 0 ? v : null; }
      if (has("buy")) cp.buy = toISO(g(X.buy));
      if (has("store")) cp.store = g(X.store) || null;
      if (has("cnote")) cp.note = g(X.cnote) || null;
      o._cp = Object.fromEntries(Object.entries(cp).filter(([, v]) => v !== null && v !== undefined && v !== ""));
      // descrição que traz formato + edição: a edição vai para a cópia
      if (!o._ed && fc >= 0 && (map.notes === fc || map.notes < 0) && o.formats.length <= 1) {
        const txt = g(fc); const ed = edFrom(txt);
        if (ed) { o._ed = ed; if (o.note === txt) o.note = null; }
      }
      if (o._ed && onlyFmtWords(o._ed)) o._ed = null;
      if (has("pkg")) { const p = g(X.pkg); if (p && !STD_PKG.test(p) && !(o._ed || "").toLowerCase().includes(p.toLowerCase())) o._ed = [o._ed, p].filter(Boolean).join(" · ").slice(0, 60); }
      return o;
    });
  };

  /* ---------- colunas ---------- */
  showMapping = function (text) {
    const t = readTable(text); const box = $("#imp-map"); box.replaceChildren(); box.classList.remove("hidden");
    IMP.choice = {};
    if (!t.header.length || !t.rows.length) { box.append(el("p", { class: "flag", text: "Não encontrei uma tabela nesse arquivo." })); return; }
    const H = t.header.map(lowH);
    const src = detectSource(H, t);
    const saved = loadProfile(H);
    const map = saved || guessMap(t.header, t.rows);
    if (!saved) {
      map.x = guessExtra(H, map);
      if (map.x.orig >= 0 && map.x.orig !== map.title && filled(t.rows, map.x.orig) > .5) {
        if (map.x.titlePt < 0) map.x.titlePt = map.title;
        map.title = map.x.orig;
      }
      if (map.date < 0 && map.x.added >= 0) map.date = map.x.added;
    }
    map.x = map.x || {};
    // "Tipo" (filme ou série) não é formato quando há uma coluna de formato de verdade
    if (!saved && map.fmt.startsWith("c:") && H[+map.fmt.slice(2)] === "tipo") { const f2 = H.findIndex((h, i) => h !== "tipo" && COLS.format.test(h)); if (f2 >= 0) { map.fmt = "c:" + f2; if (map.x.ttype < 0) map.x.ttype = H.indexOf("tipo"); } }
    const colOpts = none => [none ? el("option", { value: "-1", text: "Nenhuma" }) : null, ...t.header.map((h, i) => el("option", { value: String(i), text: h || `Coluna ${i + 1}` }))];
    const field = (lab, key, none = true) => { const s0 = el("select", {}, colOpts(none)); s0.value = String(map[key] ?? -1); s0.addEventListener("change", () => { map[key] = +s0.value; if (key === "rating") { map.scale = guessScale(t.rows.map(r => r[map.rating])); ssel.value = map.scale; } prev(); }); return el("label", { class: "f small", text: lab }, s0); };
    const xfield = (lab, key) => { const s0 = el("select", {}, colOpts(true)); s0.value = String(map.x[key] ?? -1); s0.addEventListener("change", () => { map.x[key] = +s0.value; prev(); }); return el("label", { class: "f small", text: lab }, s0); };
    const fsel = el("select", {}, el("optgroup", { label: "Ler de uma coluna" }, t.header.map((h, i) => el("option", { value: "c:" + i, text: h || `Coluna ${i + 1}` }))), el("optgroup", { label: "Todos do mesmo formato" }, myFormats().map(f => el("option", { value: "f:" + f, text: "Todos " + f }))), el("option", { value: "none", text: "Sem formato" }));
    fsel.value = map.fmt; fsel.addEventListener("change", () => { map.fmt = fsel.value; prev(); });
    const ssel = el("select", {}, [["5", "½ a 5 (estrelas)"], ["10", "1 a 10"], ["100", "0 a 100"]].map(([v, l]) => el("option", { value: v, text: l }))); ssel.value = map.scale; ssel.addEventListener("change", () => { map.scale = ssel.value; prev(); });
    const nX = XF.filter(([, k]) => map.x[k] >= 0).length;
    const more = el("details", { class: "edit", style: "margin-top:.5rem" }, el("summary", { class: "small", text: nX ? `Mais colunas (${nX} reconhecidas)` : "Mais colunas" }),
      el("p", { class: "small muted", style: "margin:.4rem 0", text: "Ficam guardadas em cada cópia (código de barras, região, estado, onde está, valor, compra) ou na ficha do filme." }),
      el("div", { class: "mapgrid" }, XF.map(([lab, k]) => xfield(lab, k))));
    if (nX) more.open = true;
    const left = el("p", { class: "small muted", style: "margin:.5rem 0 0" });
    const tip = [saved ? "Usei as colunas que você escolheu da última vez para esse tipo de arquivo." : "Já deixei marcado o que reconheci. Ajuste se algo estiver errado."].filter(Boolean).join(" ");
    box.append(el("p", { style: "font-weight:600;margin:.4rem 0 .2rem", text: src ? `Reconheci: ${src}` : (t.lb ? "Lista do Letterboxd" : "Confira as colunas") }),
      el("p", { class: "small muted", style: "margin:0 0 .4rem", text: tip }),
      el("div", { class: "mapgrid" }, field("Título", "title", false), field("Ano", "year"), el("label", { class: "f small", text: "Formato" }, fsel), field("Direção", "director"), field("Etiquetas", "tags"), field("Assistido", "watched"), field("Observação", "notes"), field("Nota", "rating"), el("label", { class: "f small", text: "Escala da nota" }, ssel), field("Edição", "edition"), field("Distribuidora", "dist"), field("Data em que entrou", "date")),
      more, left);
    const renderLeft = () => {
      const used = new Set([...BASEF.map(k => map[k]), ...Object.values(map.x)].filter(i => i >= 0));
      if (map.fmt.startsWith("c:")) used.add(+map.fmt.slice(2));
      const out = t.header.map((h, i) => [h, i]).filter(([, i]) => !used.has(i)).map(([h, i]) => { const ex = (t.rows.find(r => String(r[i] ?? "").trim()) || [])[i]; return ex ? `${h || "Coluna " + (i + 1)} (ex.: ${String(ex).trim().slice(0, 28)})` : null; }).filter(Boolean);
      left.textContent = out.length ? `Ficam de fora: ${out.join("; ")}.` : "Todas as colunas com dados foram aproveitadas.";
    };
    const prev = () => { S.dateOrder = guessDateOrder(t.rows.flatMap(r => [r[map.date], r[map.watched], r[map.x.buy]])); IMP.cur = { H, map }; renderLeft(); previewImport(buildItems(t, map)); };
    prev();
  };

  /* ---------- identificação por código ---------- */
  function codeIndex() {
    const e = new Map(), i = new Map();
    for (const m of S.movies.values()) { for (const c of copiesOf(m)) if (c.ean && !e.has(c.ean)) e.set(c.ean, m); if (m.imdb && !i.has(m.imdb)) i.set(m.imdb, m); }
    return { e, i };
  }
  const byCode = (ci, m) => (m._cp && m._cp.ean && ci.e.get(m._cp.ean)) || (m.imdb && ci.i.get(m.imdb)) || null;
  const sameDir = (a, b) => { const x = norm(a), y = norm(b); return !x || !y || x === y || x.includes(y) || y.includes(x); };

  /* ---------- prévia e importação ---------- */
  previewImport = function (items0) {
    const box = $("#imp-prev"); box.replaceChildren(); box.classList.remove("hidden");
    if (!items0 || !items0.length) { box.append(el("p", { class: "flag", text: "Nenhum filme com título nessa coluna." })); return; }
    const fr = frases(); const ch = IMP.choice;
    const items = items0.map(m => { if (m.formats.length) return m; const k = phraseKey(m); const f = k && (k in ch ? ch[k] : fr[k]); return f ? { ...m, formats: [f] } : m; });
    S.imp = items;
    const ci = codeIndex();
    const exOf = m => byCode(ci, m) || findExisting(m.title, m.year);
    const c = f => items.filter(m => m.formats.includes(f)).length;
    const none = items.filter(m => !m.formats.length).length;
    const exs = items.map(exOf);
    const dup = exs.filter(Boolean).length;
    const w = items.filter(m => m.watched).length;
    const rt = items.filter(m => m.rating).length; const uniq = new Set(items.map(m => m.imdb ? "i:" + m.imdb : slug(m.title, m.year))).size;
    const nCp = items.filter(m => m._cp && Object.keys(m._cp).length).length;
    const sel = el("select", {}, el("option", { value: "", text: "Deixar sem formato" }), myFormats().map(f => el("option", { value: f, text: f })));
    const sample = el("ul", { class: "list mapsample" }, items.slice(0, 3).map(m => el("li", {}, el("div", { class: "item", style: "cursor:default" },
      el("div", { class: "grow" }, el("div", { class: "t", text: m.title }), el("div", { class: "s", text: [m.titlePt, m.year, m.director, m._ed, m.watched ? "assistido" : null, (m.tags || []).map(x => "#" + x).join(" ")].filter(Boolean).join(", ") })),
      el("div", { class: "badges" }, badges(m))))));
    // formato por expressão
    const groups = new Map();
    for (const m of items0) if (!m.formats.length) { const k = phraseKey(m); if (!k) continue; const g = groups.get(k) || { label: m._ed || m.note, n: 0 }; g.n++; groups.set(k, g); }
    let phraseBox = "";
    if (groups.size) {
      const rows = [...groups.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 15).map(([k, g]) => {
        const s0 = el("select", {}, el("option", { value: "", text: "Sem formato" }), myFormats().map(f => el("option", { value: f, text: f })));
        s0.value = (k in ch ? ch[k] : fr[k]) || "";
        s0.addEventListener("change", () => { ch[k] = s0.value; previewImport(items0); });
        return el("label", { class: "f small", text: `"${String(g.label).slice(0, 40)}" (${g.n})` }, s0);
      });
      phraseBox = el("div", { style: "margin:.6rem 0" }, el("p", { class: "small", style: "font-weight:600;margin:0 0 .2rem", text: "Descrições sem a mídia" }),
        el("p", { class: "small muted", style: "margin:0 0 .4rem", text: "Diga o formato de cada uma. Fica lembrado para as próximas importações." }),
        el("div", { class: "mapgrid" }, rows));
    }
    // conflitos com a coleção
    const conf = [];
    items.forEach((m, k) => { const ex = exs[k]; if (!ex) return;
      if (m.director && ex.director && !sameDir(m.director, ex.director)) conf.push(`${displayTitle(ex)}: direção ${ex.director} na coleção, ${m.director} no arquivo`);
      if (m.year && ex.year && Math.abs(m.year - ex.year) > 1) conf.push(`${displayTitle(ex)}: ano ${ex.year} na coleção, ${m.year} no arquivo`); });
    const confBox = conf.length ? el("details", { class: "edit", style: "margin:.4rem 0" }, el("summary", { class: "small flag", text: conf.length === 1 ? "1 diferença com o que já está na coleção (fica o da coleção)" : `${conf.length} diferenças com o que já está na coleção (fica o da coleção)` }),
      el("ul", { class: "small", style: "margin:.4rem 0 0;padding-left:1.1rem" }, conf.slice(0, 40).map(x => el("li", { text: x })), conf.length > 40 ? el("li", { class: "muted", text: `e mais ${conf.length - 40}` }) : null)) : "";
    const anyDate = items.some(i => i.watchedDate || i.lbDate || (i._cp && i._cp.buy));
    box.append(
      el("p", { style: "font-weight:600;margin:.8rem 0 .2rem", text: uniq < items.length ? `${items.length} cópias de ${uniq} filmes` : `${items.length} filmes encontrados` }),
      el("p", { class: "small muted", text: FORMATS.map(f => c(f) ? `${f} ${c(f)}` : null).filter(Boolean).join(", ") + (none ? `${FORMATS.some(c) ? ", " : ""}sem formato ${none}` : "") + (w ? `. ${w} marcados como assistidos` : "") + (rt ? `. ${rt} com nota` : "") + (nCp ? `. ${nCp} com dados da cópia` : "") + (dup ? `. ${dup === 1 ? "1 já está na coleção e será mesclado" : `${dup} já estão na coleção e serão mesclados`}.` : ".") }),
      anyDate ? el("p", { class: "small muted", text: `Datas lidas como ${S.dateOrder === "mdy" ? "mês/dia/ano (padrão americano)" : "dia/mês/ano"}.` }) : "",
      confBox, phraseBox,
      el("div", { class: "small muted", text: "Primeiros filmes, como vão entrar:" }), sample,
      none ? el("label", { class: "f small", text: "Para os que continuam sem formato:" }, sel) : "",
      el("button", { class: "btn wide", style: "margin-top:.6rem", text: `Importar ${uniq} filmes`, onclick: async ev => {
        ev.target.disabled = true; ev.target.textContent = "Importando…";
        saveFrases(ch); if (IMP.cur) saveProfile(IMP.cur.H, IMP.cur.map);
        const def = sel.value; const byId = new Map();
        S.imp.forEach((m, k) => {
          const fm = m.formats.length ? m.formats : def ? [def] : []; const at = m.addedAt || Date.now() - k;
          const { _cp, ...rest } = m;
          const row = { ...rest, formats: fm, copies: fm.map(f => ({ f, ed: m._ed || null, dist: m._dist || null, ...(_cp || {}), at })), addedAt: at };
          const id = m.imdb ? "i:" + m.imdb : slug(m.title, m.year); const pv = byId.get(id);
          byId.set(id, pv ? { ...mergeInto(pv, { ...row, forceCopy: true }), imdb: pv.imdb || row.imdb } : row);
        });
        const ci2 = codeIndex(); const out = new Map(), snap = new Map(), created = [];
        for (const m of byId.values()) {
          const ex = byCode(ci2, { _cp: { ean: (m.copies || []).map(c => c.ean).find(Boolean) }, imdb: m.imdb }) || findExisting(m.title, m.year);
          if (ex) {
            if (!snap.has(ex.id)) snap.set(ex.id, JSON.parse(JSON.stringify(S.movies.get(ex.id) || ex)));
            const o = mergeInto(out.get(ex.id) || ex, m); if (!o.imdb && m.imdb) o.imdb = m.imdb; out.set(ex.id, o);
          } else {
            const id = slug(m.title, m.year);
            if (out.has(id)) out.set(id, mergeInto(out.get(id), { ...m, forceCopy: true })); else { out.set(id, m); created.push(id); }
          }
        }
        const list = [...out.values()];
        const wishSnap = [...S.wish.values()].map(x => ({ ...x }));
        const failed = await putMany(list, (d, t2) => { ev.target.textContent = `Importando ${d} de ${t2}`; });
        render();
        const undo = el("button", { class: "btn ghost small", style: "margin-top:.4rem", text: "Desfazer esta importação", onclick: async e2 => {
          e2.target.disabled = true; e2.target.textContent = "Desfazendo…";
          await pool(created.filter(id => S.movies.has(id)), del);
          await putMany([...snap.values()]);
          const gone = wishSnap.filter(x => !S.wish.has(x.id)); if (gone.length) await pool(gone, putWish);
          render(); box.replaceChildren(el("p", { class: "have", text: "Importação desfeita. A coleção voltou a ser como era." }));
        } });
        box.replaceChildren(el("p", { class: failed.length ? "flag" : "have", text: failed.length ? `${list.length - failed.length} importados, ${failed.length} falharam. Envie o arquivo de novo para tentar os que faltam.` : `${list.length} filmes importados: ${created.length} novos, ${snap.size} mesclados com os que você já tinha.` }), undo);
        $("#imp-map").classList.add("hidden"); $("#imp-pick").classList.add("hidden");
        S.imp = null; $("#in-imp").value = "";
        { let fw0 = 0; for (const m of list) if (await fulfillWish(m.title, m.year, m.formats)) fw0++; if (fw0) { render(); box.append(el("p", { class: "have", text: fw0 === 1 ? "1 filme saiu da lista de desejos." : `${fw0} filmes saíram da lista de desejos.` })); } }
        await applyWatchedFromZip(true);
        if (S.sample && [...S.movies.values()].some(needsEnrich)) enrich();
      } }));
  };

  /* o ID do IMDb fica guardado no filme */
  const clean1 = clean;
  clean = function (m) { const o = clean1(m); const im = String((m && m.imdb) || "").match(/^tt\d{7,9}$/); if (im) o.imdb = im[0]; return o; };

  /* ---------- complemento automático com "não reconheço" ---------- */
  enrich = async function () {
    if (!S.sample || S.enrCtl) return;
    const todo = [...S.movies.values()].filter(needsEnrich);
    if (!todo.length) return;
    S.enrCtl = new AbortController(); const sig = S.enrCtl.signal;
    $("#enr-prog").classList.remove("hidden"); $("#btn-enr-stop").classList.remove("hidden"); renderDados();
    let done = 0, unk = 0; const B = 40;
    try {
      for (let i = 0; i < todo.length && !sig.aborted; i += B) {
        const batch = todo.slice(i, i + B);
        $("#enr-t").textContent = `${done} de ${todo.length} filmes completos`; $("#enr-bar").style.width = (done / todo.length * 100) + "%";
        const r = await S.sample.json(
          `Para cada filme abaixo (índice|título|ano|direção, se houver|ID do IMDb, se houver), dê os dados. Lista:\n${batch.map((m, k) => `${k}|${m.title}|${m.year || ""}|${m.director || ""}|${m.imdb || ""}`).join("\n")}\n` +
          `Responda só com JSON: {"movies":[{"i": índice; "known": true só se você reconhece com segurança um filme ou série real com esse título e esse ano; false se não reconhece, se parece inventado ou se não tem certeza (quando false, deixe os outros campos de fora); "titlePt": título usado no Brasil, ou null se igual ao original; "director": nome(s), separados por vírgula; "genres": até 3 entre [${GENRES.join(", ")}]; "saga": nome em português da franquia ou coleção, ou null; "runtime": duração em minutos; "country": país principal de produção, em português; "language": idioma original principal, em português; "palette": três cores hexadecimais [fundo, texto, destaque] inspiradas na identidade visual conhecida do filme (as cores marcantes da fotografia e da campanha), com bom contraste entre fundo e texto}]}`,
          { signal: sig });
        const upd = [];
        for (const x of (r?.movies || [])) {
          const m = batch[+x.i]; if (!m) continue;
          if (x.known === false) { unk++; upd.push({ ...m, tags: [...new Set([...(m.tags || []), TAG_REV])], enriched: true, enrichV: ENRICH_V }); continue; }
          upd.push({ ...m, titlePt: m.titlePt || x.titlePt || null, director: m.director || x.director || null, genres: (m.genres && m.genres.length) ? m.genres : (x.genres || []), saga: m.saga || x.saga || null, runtime: m.runtime || x.runtime || null, country: m.country || x.country || null, language: m.language || x.language || null, pal: validPal(m.pal) || validPal(x.palette), enriched: true, enrichV: ENRICH_V });
        }
        await putMany(upd); done += batch.length; render();
      }
      if (!sig.aborted) toast(unk ? `Dados completos. ${unk === 1 ? `1 filme não foi reconhecido e ganhou a etiqueta #${TAG_REV}` : `${unk} filmes não foram reconhecidos e ganharam a etiqueta #${TAG_REV}`}` : "Dados completos");
    } catch (e) { if (e?.code !== "cancelled") toast(sampleMsg(e?.code)); }
    finally { S.enrCtl = null; $("#enr-prog").classList.add("hidden"); $("#btn-enr-stop").classList.add("hidden"); render(); renderDados(); }
  };
  rebind("#btn-enr", () => enrich());

  /* ajuda da importação: novas colunas reconhecidas */
  const help = document.querySelector(".imp-help .small p:nth-of-type(3)");
  if (help) help.innerHTML = "<b>Colunas reconhecidas sozinhas:</b> Título (ou Nome, Filme, Título original), Ano, Formato (ou Mídia), Nota, Edição, Distribuidora, Direção, Assistido, Etiquetas, Observação, Título no Brasil, Código de barras, Região, Estado, Onde está, Valor pago, Data da compra, Loja, Embalagem, Gêneros, Duração e ID do IMDb. Exportações do Letterboxd, do IMDb e de apps de colecionador são reconhecidas pelo cabeçalho. Com outros nomes, é só escolher na prévia; a escolha fica lembrada para o mesmo tipo de arquivo.";
})();
