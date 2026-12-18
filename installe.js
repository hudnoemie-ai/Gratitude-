/* Fenêtre « Installe Gratitude » : bouton natif sur Chrome, consignes ailleurs.
   Chargé tôt pour ne pas rater l'événement beforeinstallprompt. */
(() => {
  const CLE = 'installPlusTard', PAUSE = 14 * 864e5;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // navigateur intégré d'une autre appli (Messenger, Instagram…) : impossible d'installer depuis là
  const integre = /FBAN|FBAV|FB_IAB|Instagram|Snapchat|; wv\)/.test(ua);
  // Vrai si la page tourne dans l'appli installée (plusieurs signaux : selon le téléphone, le mode n'est pas toujours « standalone »)
  const modeInstalle = () => navigator.standalone === true
    || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some((m) => matchMedia(`(display-mode: ${m})`).matches)
    || (document.referrer || '').startsWith('android-app://');
  const memoInstallee = () => { try { localStorage.setItem('appInstallee', '1'); } catch {} };
  if (modeInstalle()) memoInstallee();
  // une fois l'installation vue (ou ouverture dans l'appli), on ne propose plus jamais d'installer
  const installee = () => modeInstalle() || localStorage.getItem('appInstallee') === '1';
  const enPause = () => Date.now() - Number(localStorage.getItem(CLE) || 0) < PAUSE;
  let invite = null;

  const fermer = (memoriser) => {
    document.getElementById('installe')?.remove();
    if (memoriser) localStorage.setItem(CLE, String(Date.now()));
  };

  /* Écran d'accueil : première visite dans le navigateur, sans compte sur cet appareil */
  const aUnCompte = () => !!localStorage.getItem('meCache') || Object.keys(localStorage).some((k) => (window.GTEST ? /^test:sb-.+-auth-token$/ : /^sb-.+-auth-token$/).test(k));

  function accueil(force) {
    if (!force && (installee() || aUnCompte() || localStorage.getItem('accueilPasse') || /access_token|type=recovery|error_code/.test(location.hash))) return;
    const el = document.createElement('div');
    el.id = 'accueil';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Bienvenue sur Gratitude');
    el.innerHTML = `<div>
      <img src="icon-512.png" alt="" width="112" height="112">
      <h1>Gratitude</h1>
      <p>Pour tes envies et celles de tes proches.</p>
      <button type="button" class="btn primary block" id="accueilOui">Installer l’appli</button>
      <p id="accueilAide" role="status"></p>
      <button type="button" id="accueilNon">Continuer sans installer</button></div>`;
    document.body.append(el);
    document.body.classList.add('noscroll');
    const oui = el.querySelector('#accueilOui'), aide = el.querySelector('#accueilAide');
    el.querySelector('#accueilNon').onclick = () => {
      if (!force) {
        localStorage.setItem('accueilPasse', '1');
        localStorage.setItem(CLE, String(Date.now())); // pas de petite fenêtre juste après
      }
      el.remove(); document.body.classList.remove('noscroll');
    };
    oui.onclick = async () => {
      if (integre) {
        aide.innerHTML = `Ouvre ce lien dans ${ios ? 'Safari' : 'Chrome'} pour installer l’appli.`;
        try { await navigator.clipboard.writeText(location.href); aide.innerHTML += ' Le lien est copié.'; } catch { aide.innerHTML += '<br>' + location.origin + location.pathname; }
      } else if (invite) {
        const p = invite; invite = null;
        p.prompt();
        if ((await p.userChoice).outcome === 'accepted') installeeOk();
      } else if (ios) {
        aide.innerHTML = 'Dans Safari : touche <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>. ';
        const code = localStorage.getItem('pendingJoin');
        if (code) aide.append(` Note ton code de groupe : ${code} (Groupes → Rejoindre avec un code).`);
      } else {
        aide.innerHTML = 'Ouvre le menu <b>⋮</b> du navigateur, puis <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>. Déjà installée ? Ouvre-la depuis son icône.';
      }
    };
  }
  function installeeOk() {
    const aide = document.getElementById('accueilAide');
    if (!aide) return;
    document.getElementById('accueilOui').hidden = true;
    aide.innerHTML = '<b>C’est installé 🎉</b><br>Ouvre Gratitude depuis ton écran d’accueil.';
    document.getElementById('accueilNon').textContent = 'Continuer ici';
  }

  function montrer() {
    if (installee() || document.getElementById('accueil')) return;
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
  window.addEventListener('appinstalled', () => { memoInstallee(); invite = null; fermer(); installeeOk(); });
  // iPhone et navigateurs intégrés n'émettent pas l'événement : on affiche nous-mêmes
  document.addEventListener('DOMContentLoaded', () => accueil());
  window.addEventListener('load', () => { if ((ios || integre) && !enPause()) setTimeout(montrer, 1200); });

  window.Installe = { ouvrir: montrer, installee, apercu: () => accueil(true) };
})();
