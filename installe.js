/* Fenêtre « Installe Gratitude » : bouton natif sur Chrome, consignes ailleurs.
   Chargé tôt pour ne pas rater l'événement beforeinstallprompt. */
(() => {
  const CLE = 'installPlusTard', PAUSE = 14 * 864e5;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // navigateur intégré d'une autre appli (Messenger, Instagram…) : impossible d'installer depuis là
  const integre = /FBAN|FBAV|FB_IAB|Instagram|Snapchat|; wv\)/.test(ua);
  const installee = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const enPause = () => Date.now() - Number(localStorage.getItem(CLE) || 0) < PAUSE;
  let invite = null;

  const fermer = (memoriser) => {
    document.getElementById('installe')?.remove();
    if (memoriser) localStorage.setItem(CLE, String(Date.now()));
  };

  function montrer() {
    if (installee()) return;
    fermer();
    let texte, bouton = '';
    if (integre) {
      texte = `Pour l’installer, ouvre ce lien dans ${ios ? 'Safari' : 'Chrome'}.`;
      bouton = 'Copier le lien';
    } else if (invite) {
      texte = 'L’appli arrive sur ton écran d’accueil, avec les nouveautés automatiques.';
      bouton = 'Installer';
    } else if (ios) {
      texte = 'Dans Safari : touche <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>.';
    } else {
      texte = 'Ouvre le menu <b>⋮</b> du navigateur, puis <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>.';
    }
    const el = document.createElement('aside');
    el.id = 'installe';
    el.setAttribute('aria-label', 'Installer Gratitude');
    el.innerHTML = `<img src="icon-192.png" alt="" width="48" height="48">
      <div><strong>Installe Gratitude</strong><p>${texte}</p>
      <div class="btn-row">${bouton ? `<button type="button" class="btn primary small" id="installeOui">${bouton}</button>` : ''}<button type="button" class="btn small" id="installeNon">Plus tard</button></div></div>`;
    document.body.append(el);
    el.querySelector('#installeNon').onclick = () => fermer(true);
    const oui = el.querySelector('#installeOui');
    if (!oui) return;
    oui.onclick = async () => {
      if (integre) {
        try { await navigator.clipboard.writeText(location.href); oui.textContent = 'Lien copié'; }
        catch { prompt('Copie ce lien :', location.href); }
        return;
      }
      const p = invite; invite = null;
      p.prompt();
      const { outcome } = await p.userChoice;
      fermer(outcome !== 'accepted');
    };
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    invite = e;
    if (!enPause()) setTimeout(montrer, 1200);
  });
  window.addEventListener('appinstalled', () => { invite = null; fermer(); });
  // iPhone et navigateurs intégrés n'émettent pas l'événement : on affiche nous-mêmes
  window.addEventListener('load', () => { if ((ios || integre) && !enPause()) setTimeout(montrer, 1200); });

  window.Installe = { ouvrir: montrer, installee };
})();
