/* Version d'essai : activée toute seule quand l'adresse contient « -test/ ».
   Le code reste identique dans les deux dépôts. Chargé en tout premier. */
window.GTEST = /-test\//i.test(location.pathname);
if (window.GTEST) {
  // les deux applis partagent la même adresse github.io : on sépare tout ce qui est enregistré
  for (const m of ['getItem', 'setItem', 'removeItem']) {
    const d = Storage.prototype[m];
    Storage.prototype[m] = function (k, ...r) { return d.call(this, 'test:' + k, ...r); };
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.title = 'Gratitude TEST';
    const b = document.createElement('div');
    b.textContent = 'TEST';
    b.setAttribute('aria-hidden', 'true');
    b.style.cssText = 'position:fixed;top:env(safe-area-inset-top);left:50%;transform:translateX(-50%);z-index:100;pointer-events:none;background:#e8590c;color:#fff;font:800 11px/1 system-ui;letter-spacing:.15em;padding:4px 10px;border-radius:0 0 6px 6px';
    document.body.append(b);
  });
}
