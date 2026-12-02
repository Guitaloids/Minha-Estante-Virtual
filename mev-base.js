/* Minha Estante Virtual
   Carregado antes de tudo: datas no fuso do aparelho, leitura de datas importadas e IndexedDB para fotos. */

/* Armazenamento próprio da simulação. Usa o localStorage deste endereço com um prefixo,
   e cai para a memória se o navegador recusar (modo privado, cota cheia). */
const SIMLS = (() => {
  const mem = new Map();
  return {
    getItem: k => { try { const v = window.localStorage.getItem(k); if (v !== null) return v; } catch (e) {} return mem.has(k) ? mem.get(k) : null; },
    setItem: (k, v) => { v = String(v); mem.set(k, v); try { window.localStorage.setItem(k, v); } catch (e) { const err = new Error("quota"); err.name = "QuotaExceededError"; throw err; } },
    removeItem: k => { mem.delete(k); try { window.localStorage.removeItem(k); } catch (e) {} }
  };
})();
const SIM = { films: [], eds: [], boxes: [], members: [], unknown: [], contrib: [], past: [], col: [], wish: [] };

/* Bug 1: datas eram geradas em UTC. Depois das 21h no Brasil, "hoje" virava amanhã. */
const pad2 = n => String(n).padStart(2, "0");
function isoLocal(ts) { const d = ts instanceof Date ? ts : new Date(ts); if (isNaN(d)) return null; return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function hojeISO() { return isoLocal(new Date()); }

/* Bug 9: descobre se as datas de uma coluna estão em dia/mês ou mês/dia. */
function guessDateOrder(vals) {
  let dmy = 0, mdy = 0;
  for (const v of vals || []) {
    const m = String(v || "").trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/); if (!m) continue;
    if (+m[1] > 12) dmy++; else if (+m[2] > 12) mdy++;
  }
  return mdy > dmy ? "mdy" : "dmy";
}

/* Fotos e capas ficam no IndexedDB, fora do localStorage (bug 2). */
const IDB = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => {
    try {
      const r = indexedDB.open("minha-estante", 1);
      r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains("covers")) db.createObjectStore("covers"); if (!db.objectStoreNames.contains("photos")) db.createObjectStore("photos"); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  }));
  const tx = async (store, mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(store, mode); const s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && "result" in out ? out.result : out); t.onerror = () => rej(t.error); }); };
  return {
    get: (s, k) => tx(s, "readonly", st => st.get(k)).catch(() => null),
    put: (s, k, v) => tx(s, "readwrite", st => st.put(v, k)).catch(() => null),
    del: (s, k) => tx(s, "readwrite", st => st.delete(k)).catch(() => null),
    clear: s => tx(s, "readwrite", st => st.clear()).catch(() => null),
    entries: async s => {
      try { const db = await open(); return await new Promise((res, rej) => { const out = []; const t = db.transaction(s, "readonly"); const c = t.objectStore(s).openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); }; c.onerror = () => rej(c.error); }); }
      catch (e) { return []; }
    },
    keys: async (s, prefix) => (await IDB.entries(s)).map(e => e[0]).filter(k => !prefix || String(k).startsWith(prefix))
  };
})();
