/* Minha Estante Virtual
   Complemento da abertura: campos personalizados, histórico de "Já tive", exportados e capas guardadas no aparelho. */
(() => {
  if (!Array.isArray(S.prefs.custom)) S.prefs.custom = [];
  attachCovers();
  const t0 = Date.now();
  const iv = setInterval(async () => {
    if (S.mode === "db" && S.meta) {
      clearInterval(iv);
      try { const d = await S.meta.doc("past").get(); if (d.exists && Array.isArray(d.data().list)) S.past = d.data().list; else if (S.past.length) savePast(); } catch (e) {}
      try { const d = await S.meta.doc("exported").get(); S.exported = d.exists && Array.isArray(d.data().ids) ? new Set(d.data().ids) : null; } catch (e) {}
      if (!Array.isArray(S.prefs.custom)) S.prefs.custom = [];
      render(); if (cur === "dados") renderDados();
    } else if (Date.now() - t0 > 15000) clearInterval(iv);
  }, 300);
})();
