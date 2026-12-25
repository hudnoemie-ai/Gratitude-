/* Gratitude — PWA de listes de cadeaux (HTML + JS + Supabase) */
(() => {
  'use strict';

  const cfg = window.APP_CONFIG || {};
  const root = document.getElementById('app');
  let sb = null, me = null, profile = null, channel = null;
  let renderGen = 0, routeId = 0, rerender = null, cur = null;
  const ui = { bucket: 'all', sort: 'fav', q: '', limit: 30, limitFor: null, lot: null, sel: null };
  let mySizesCache = null;

  /* ------------------------------------------------------------ utilitaires */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
  const normUrl = (u) => { u = (u || '').trim(); if (!u) return null; return /^https?:\/\//i.test(u) ? u : 'https://' + u; };
  const parsePrice = (v) => {
    const s = String(v ?? '').replace(',', '.').replace(/[^\d.]/g, '');
    if (!s) return null;
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : null;
  };
  const eur = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
  const fmtDay = (s) => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); };

  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d.split('|').map((p) => `<path d="${p}"/>`).join('')}</svg>`;
  const LOGO = '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="#f6f8fc" stroke-width="7" stroke-linejoin="round"><rect x="24" y="52" width="72" height="50" rx="6"/><rect x="18" y="38" width="84" height="16" rx="5"/><path d="M60 38C48 14 26 20 38 34 42 38 52 38 60 38Z"/><path d="M60 38C72 14 94 20 82 34 78 38 68 38 60 38Z"/></g><rect x="54" y="38" width="12" height="64" style="fill:var(--logo-rib,#4c9dd4)"/></svg>';
  /* Roue de chargement : le logo pivote sur lui-même */
  const SPIN = `<span class="gspin" role="status" aria-label="Chargement">${LOGO}</span>`;
  const SPIN_BIG = `<span class="gspin big" role="status" aria-label="Chargement">${LOGO}</span>`;
  const busy = (btn) => {
    if (!btn || btn.dataset.h != null) return;
    const txt = btn.textContent.trim();
    btn.dataset.h = btn.innerHTML;
    btn.innerHTML = SPIN + (txt ? ' ' + esc(txt) : '');
    btn.setAttribute('disabled', '');
  };
  const idle = (btn) => { if (btn && btn.dataset.h != null) { btn.innerHTML = btn.dataset.h; delete btn.dataset.h; btn.disabled = false; } };
  new MutationObserver((ms) => ms.forEach((m) => { const b = m.target; if (b.dataset && b.dataset.h != null && !b.disabled) idle(b); }))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['disabled'], subtree: true });
  const ICONS = {
    heart: ic('M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z'),
    plus: ic('M12 5v14|M5 12h14'),
    folder: ic('M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z'),
    search: ic('M21 21l-4.3-4.3|M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z'),
    eye: ic('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z|M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'),
    link: ic('M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71|M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'),
    edit: ic('M12 20h9|M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z'),
    trash: ic('M3 6h18|M8 6V4h8v2|M19 6l-1 14H6L5 6|M10 11v6|M14 11v6'),
    back: ic('M15 18l-6-6 6-6'),
    gift: ic('M20 12v10H4V12|M2 7h20v5H2z|M12 22V7|M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7z|M12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z'),
    users: ic('M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2|M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z|M23 21v-2a4 4 0 0 0-3-3.87|M16 3.13a4 4 0 0 1 0 7.75'),
    pin: ic('M9 3h6l-1 6 3 3v2H7v-2l3-3z|M12 14v7'),
    more: ic('M5 12h.01|M12 12h.01|M19 12h.01'),
    gear: ic('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'),
    chat: ic('M4 5h16v11H9l-5 4z'),
    bell: ic('M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8|M10.3 20a2 2 0 0 0 3.4 0'),
    coins: ic('M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0|M14.5 9.5c-.3-.8-1.2-1.3-2.5-1.3-1.5 0-2.5.7-2.5 1.8 0 2.6 5.2 1.2 5.2 3.8 0 1.1-1.1 1.8-2.7 1.8-1.4 0-2.4-.6-2.7-1.5|M12 6.5v1.7|M12 15.8v1.7'),
    card: ic('M3 5h18v14H3z|M7 10h4|M7 14h7|M16 10h1'),
    user: ic('M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2|M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'),
    ext: ic('M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6|M15 3h6v6|M10 14L21 3'),
    lock: ic('M5 11h14v10H5z|M8 11V7a4 4 0 0 1 8 0v4'),
    camera: ic('M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z|M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'),
    share: ic('M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8|M16 6l-4-4-4 4|M12 2v13'),
    wallet: ic('M20 12V8H6a2 2 0 0 1 0-4h12v4|M4 6v12a2 2 0 0 0 2 2h14v-4|M18 12a2 2 0 0 0 0 4h4v-4z'),
    copy: ic('M9 9h11v11H9z|M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1')
  };

  function toastUndo(msg, undo, ms = 6500) {
    const t = document.createElement('div');
    t.className = 'toast'; t.style.pointerEvents = 'auto';
    t.innerHTML = `<span>${esc(msg)}</span> <button class="btn small" style="margin-left:10px" type="button">Annuler</button>`;
    document.body.appendChild(t);
    const done = () => { t.classList.add('out'); setTimeout(() => t.remove(), 400); };
    $('button', t).onclick = async () => { done(); try { await undo(); } catch (e) { fail(e); } };
    setTimeout(done, ms);
  }
  // Suppression « annulable » : on masque tout de suite, on supprime pour de bon après quelques secondes.
  const goneIds = new Set(); const pendingDel = new Set();
  function softDelete(msg, id, commit, restore) {
    goneIds.add(id);
    let over = false;
    const run = async () => { if (over) return; over = true; pendingDel.delete(run); try { await commit(); } catch (e) { goneIds.delete(id); fail(e); restore && restore(); } };
    pendingDel.add(run);
    toastUndo(msg, async () => { if (over) return; over = true; pendingDel.delete(run); goneIds.delete(id); restore && await restore(); });
    setTimeout(run, 6600);
  }
  window.addEventListener('pagehide', () => { [...pendingDel].forEach((f) => f()); });
  function toast(msg) {
    badgeSoon();
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3000);
  }
  function frError(m = '') {
    if (/Invalid login/i.test(m)) return 'E-mail ou mot de passe incorrect.';
    if (/already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
    if (/Code invalide/i.test(m)) return "Ce code d'invitation n'existe pas.";
    if (/not confirmed/i.test(m)) return "Ton e-mail n'est pas encore confirmé. Clique sur le lien reçu par mail (regarde aussi les spams).";
    if (/row-level security/i.test(m)) return 'Action non autorisée.';
    if (/Password should/i.test(m)) return 'Mot de passe trop court (6 caractères minimum).';
    if (/provider is not enabled|Unsupported provider/i.test(m)) return 'La connexion avec Google n’est pas encore activée. Utilise ton e-mail pour le moment.';
    if (/rate limit/i.test(m)) return 'Trop de tentatives, réessaie dans un moment.';
    if (/duplicate key/i.test(m)) return 'Déjà pris (quelqu’un vient peut-être de le réserver).';
    return m;
  }
  const fail = (e) => { console.error(e); toast(frError((e && e.message) || String(e))); };
  async function q(promise) { const { data, error } = await promise; if (error) throw error; return data; }

  /* ------------------------------------------------------------ fenêtres */
  function openModal(title, html) {
    closeModal();
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<div class="sheet"><div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-act="close-modal" aria-label="Fermer">×</button></div><div class="sheet-body">${html}</div></div>`;
    m.addEventListener('click', (e) => { if (e.target === m) closeModal(); });
    document.body.appendChild(m);
    document.body.classList.add('noscroll');
    return $('.sheet-body', m);
  }
  function closeModal() { $('.modal')?.remove(); document.body.classList.remove('noscroll'); }

  /* ------------------------------------------------------------ visite en images : de vraies captures de l'appli, à faire glisser
     Chaque écran a un cercle sur le geste à faire et une phrase. choix = 'me' | 'give' | 'both' (question de départ). */
  const VISITE = {
    liste: { img: 'accueil', ring: [71.28, 1.79, 11.28, 5.64], t: 'Créez une liste', p: 'Touchez le <b>+</b> en haut à droite.' },
    choix: { img: 'choix', ring: [4.1, 76.83, 91.79, 9.28], t: 'Choisissez le type', p: 'La <b>liste normale</b> se partage avec votre groupe. La liste secrète est fermée par un code, pour vos envies cachées.' },
    formulaire: { img: 'formulaire', ring: [4.1, 42.9, 91.79, 29.94], t: 'Donnez-lui un nom', p: 'Un nom (« Noël 2026 »), puis <b>pour qui</b> : pour moi, ou pour un proche dont vous gardez les idées.' },
    partage: { img: 'partage', ring: [4.1, 67.4, 91.79, 20.6], t: 'Partagez-la', p: 'Une liste est <b>privée</b> par défaut. Choisissez « Visible dans un ou plusieurs groupes », cochez le groupe, puis <b>Enregistrer</b>.' },
    idee: { img: 'liste', ring: [4.1, 23.62, 91.79, 6.31], t: 'Ajoutez une idée', p: 'Tapez ce qui vous plaît, ajoutez une photo ou collez un lien. Rien de plus.' },
    coeur: { img: 'liste', ring: [7.69, 46.75, 16.15, 3.46], t: 'Mettez des cœurs', p: 'Un, deux ou trois cœurs : vos proches voient ce que vous voulez vraiment.' },
    inviter: { img: 'inviter', ring: [8.21, 15.79, 83.59, 6.31], t: 'Invitez votre famille', p: 'Un lien ou un code, et ils rejoignent votre groupe. Chacun garde ses propres listes.' },
    reserver: { img: 'reserver', ring: [6.67, 54.83, 39.23, 4.73], t: 'Réservez sans spoil', p: '« Je le prends » : les autres voient qu’il est pris, mais jamais la personne concernée.' }
  };
  const VISITE_FLOW = { me: ['liste', 'choix', 'formulaire', 'partage', 'idee', 'coeur', 'inviter'], give: ['liste', 'choix', 'formulaire', 'partage', 'idee', 'inviter', 'reserver'], both: ['liste', 'choix', 'formulaire', 'partage', 'idee', 'coeur', 'inviter', 'reserver'] };
  function openVisite(choix, done) {
    document.getElementById('visite')?.remove();
    const flow = VISITE_FLOW[choix] || VISITE_FLOW.both;
    flow.forEach((k) => { const im = new Image(); im.src = `visite/${VISITE[k].img}.webp`; });   // préchargement : le glissement reste fluide
    const el = document.createElement('div');
    el.id = 'visite'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Comment ça marche');
    el.innerHTML = `<div class="vs-top"><span class="vs-count"></span><button class="link" data-v="skip" type="button">Passer</button></div>
      <div class="vs-track">${flow.map((k, n) => { const s = VISITE[k], [x, y, w, h] = s.ring; return `<section class="vs-slide" aria-label="Étape ${n + 1} sur ${flow.length}">
        <div class="vs-stage"><div class="vs-phone"><img src="visite/${s.img}.webp" alt="" width="780" height="1560" decoding="async"><i class="vs-ring" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></i></div></div>
        <h2>${s.t}</h2><p>${s.p}</p></section>`; }).join('')}</div>
      <div class="vs-bottom"><div class="dots" aria-hidden="true">${flow.map(() => '<i></i>').join('')}</div><button class="btn primary block" data-v="next" type="button"></button></div>`;
    document.body.appendChild(el);
    document.body.classList.add('noscroll');
    const track = el.querySelector('.vs-track'), btn = el.querySelector('[data-v=next]'), count = el.querySelector('.vs-count');
    let idx = 0;
    const show = () => {
      el.querySelectorAll('.dots i').forEach((d, n) => d.classList.toggle('on', n === idx));
      count.textContent = `${idx + 1} / ${flow.length}`;
      btn.textContent = idx === flow.length - 1 ? 'Créer mon compte' : 'Suivant';
    };
    const close = () => { el.remove(); document.body.classList.remove('noscroll'); if (done) done(); };
    track.addEventListener('scroll', () => { const n = Math.round(track.scrollLeft / track.clientWidth); if (n !== idx) { idx = Math.max(0, Math.min(flow.length - 1, n)); show(); } }, { passive: true });
    el.addEventListener('click', (e) => {
      const d = e.target.closest('[data-v]')?.dataset.v;
      if (d === 'skip') return close();
      if (d === 'next') { if (idx >= flow.length - 1) return close(); track.scrollTo({ left: track.clientWidth * (idx + 1), behavior: 'smooth' }); }
    });
    show();
  }

  /* ------------------------------------------------------------ réglages */
  const APP_VERSION = '0.114';
  const getTheme = () => localStorage.getItem('theme') || 'auto';
  /* ---- thèmes de saison : couleurs + décors (désactivables dans Réglages) ---- */
  const { SEASONS, FETES, seasonNow } = window.GTheme;
  const getSeasonPref = () => localStorage.getItem('season') || 'auto';
  const getFetePref = () => localStorage.getItem('fete') || 'auto';
  const activeSeason = () => window.GTheme.active(getSeasonPref(), getFetePref(), localStorage.getItem('bday')) || null;
  function paintDecor(se) {
    let el = document.getElementById('season-decor');
    if (!se) { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'season-decor'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
    if (el.dataset.s !== se) {
      el.dataset.s = se;
      el.style.backgroundImage = `url(decor/${se}.png)`;
    }
    el.classList.toggle('fete', !!FETES[se]);
  }
  const BAR = { light: { spring: '#9b3158', summer: '#0e5c7a', autumn: '#a24a12', noel: '#8b1e2b', valentin: '#b0223f', meres: '#a8406f', peres: '#1f3a5f', anniv: '#c93a6e' }, dark: { spring: '#2a0f1c', summer: '#06202b', autumn: '#24120a', noel: '#2b0d10', valentin: '#2a0e16', meres: '#2a1226', peres: '#0f1a28', anniv: '#261524' } };
  function applyTheme() {
    const t = getTheme();
    const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    const se = activeSeason(), root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    if (se) root.dataset.season = se; else delete root.dataset.season;
    paintDecor(se);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', (BAR[dark ? 'dark' : 'light'][se]) || (dark ? '#0a1530' : '#082567'));
  }
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    applyTheme();
    // retour dans l'appli après une pause : accueil, sauf si une fenêtre ou un formulaire est ouvert
    const h = location.hash || '#/';
    if (hiddenAt && Date.now() - hiddenAt > 120000 && h !== '#/' && !/^#\/join\//.test(h) && !document.querySelector('.modal') && !localStorage.getItem('pendingShare')) location.hash = '#/';
    hiddenAt = 0;
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  /* ---- notifications push (téléphone) ---- */
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const STANDALONE = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const b64u = (s) => { const r = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
  async function pushSub() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    try { return await (await navigator.serviceWorker.ready).pushManager.getSubscription(); } catch { return null; }
  }
  async function pushState() {
    if (IOS && !STANDALONE()) return 'ios-install';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return Notification.permission === 'granted' && await pushSub() ? 'on' : 'off';
  }
  async function pushSave(sub) {
    const j = sub.toJSON();
    await q(sb.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }));
  }
  async function pushEnable() {
    if (await Notification.requestPermission() !== 'granted') throw new Error('denied');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { data, error } = await sb.functions.invoke('send-push', { body: { action: 'key' } });
      if (error || !data?.key) throw error || new Error('key');
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(data.key) });
    }
    await pushSave(sub);
  }
  async function pushOff() {
    const sub = await pushSub();
    if (!sub) return;
    try { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); } catch { /* ignoré */ }
    try { await sub.unsubscribe(); } catch { /* ignoré */ }
  }
  // déconnexion : ce téléphone ne reçoit plus les notifications de ce compte (il se rattache à la prochaine connexion)
  async function pushDetach() {
    const sub = await pushSub();
    if (sub) await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  }
  // à chaque ouverture : rattache ce téléphone au compte connecté (changement de compte, abonnement renouvelé)
  async function pushSync() {
    if (!me || !('Notification' in window) || Notification.permission !== 'granted') return;
    const sub = await pushSub();
    if (sub) await pushSave(sub).catch(() => {});
  }
  const PUSH_KINDS = [['res', 'Réservations', 'Quelqu’un réserve un cadeau dans une liste que tu vois (jamais pour toi)'], ['idea', 'Nouvelles idées', 'Un cadeau est ajouté à une liste partagée avec toi'], ['pot', 'Cagnottes et messages', 'Une cagnotte est proposée, un message est écrit sur un cadeau']];
  async function drawPush() {
    const el = $('#pushCard');
    if (!el) return;
    const st = await pushState();
    if (!$('#pushCard')) return;
    const prefs = profile?.notif_prefs || {};
    const msg = {
      'ios-install': 'Sur iPhone, ajoute d’abord Gratitude à l’écran d’accueil : bouton Partager, puis « Sur l’écran d’accueil ». Ouvre ensuite l’appli depuis son icône et reviens ici.',
      unsupported: 'Ce navigateur ne gère pas les notifications. Essaie avec Chrome ou Safari à jour.',
      denied: 'Les notifications sont bloquées pour Gratitude. Autorise-les dans les réglages du téléphone (notifications du navigateur ou de l’appli), puis reviens ici.'
    }[st];
    el.innerHTML = msg ? `<p class="hint">${msg}</p>`
      : st === 'off' ? `<button class="btn block primary" data-act="push-on">Activer sur ce téléphone</button><p class="hint" style="margin-top:10px">Tu seras prévenu même quand l’appli est fermée.</p>`
      : `<p class="muted" style="margin-bottom:8px">Activées sur ce téléphone ✓</p>
        ${PUSH_KINDS.map(([k, n, h]) => `<div style="margin-top:14px"><label class="check"><input type="checkbox" data-pref="${k}" ${prefs[k] === false ? '' : 'checked'}> ${n}</label><p class="hint" style="margin-top:6px">${h}</p></div>`).join('')}
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn grow" data-act="push-test">Envoyer un test</button><button class="btn grow" data-act="push-off">Désactiver</button></div>`;
    $$('[data-pref]', el).forEach((c) => c.onchange = async () => {
      const next = { ...(profile.notif_prefs || {}), [c.dataset.pref]: c.checked };
      try { await q(sb.from('profiles').update({ notif_prefs: next }).eq('id', me.id)); profile.notif_prefs = next; } catch (e) { c.checked = !c.checked; fail(e); }
    });
  }

  async function viewSettings() {
    const gen = ++renderGen;
    const v = shell({ title: 'Réglages', back: '#/profile', tab: 'profile' });
    if (gen !== renderGen) return;
    const th = getTheme(), nb = localStorage.getItem('noBanner') === '1';
    const tab = (k, title, inner) => `<details class="drawer hd" data-hd="set-${k}" ${homeDrawerState()['set-' + k] ? 'open' : ''}><summary><span>${title}</span></summary><div class="dbody">${inner}</div></details>`;
    v.innerHTML = tab('look', 'Apparence', `
      <div class="card"><p class="muted" style="margin-bottom:8px">Thème de l’appli</p>
        <div class="seg">${[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, n]) => `<button type="button" class="chip ${th === k ? 'on' : ''}" data-act="theme" data-v="${k}">${n}</button>`).join('')}</div>
        <p class="hint" style="margin-top:10px">« Automatique » suit le réglage de ton téléphone.</p></div>
      <div class="card"><p class="muted" style="margin-bottom:8px">Thème de saison</p>
        <div class="seg seasons">${[['auto', 'Automatique'], ['base', 'Bleu de base'], ['winter', 'Hiver'], ['spring', 'Printemps'], ['summer', 'Été'], ['autumn', 'Automne']].map(([k, n]) => `<button type="button" class="chip ${getSeasonPref() === k ? 'on' : ''}" data-act="season" data-v="${k}">${n}</button>`).join('')}</div>
        <p class="hint" style="margin-top:10px">« Automatique » suit la saison (maintenant : ${SEASONS[seasonNow()]}) : couleurs et décors changent le 20 mars, le 21 juin, le 22 septembre et le 21 décembre. « Bleu de base » garde l’appli bleue d’origine, sans décor.</p></div>
      <div class="card"><p class="muted" style="margin-bottom:8px">Thème de fête</p>
        <div class="seg seasons">${[['auto', 'Automatique'], ['off', 'Désactivé'], ...Object.entries(FETES)].map(([k, n]) => `<button type="button" class="chip ${getFetePref() === k ? 'on' : ''}" data-act="fete" data-v="${k}">${n}</button>`).join('')}</div>
        <p class="hint" style="margin-top:10px">« Automatique » habille l’appli autour des fêtes : Noël (10–26 déc.), Saint-Valentin (9–14 fév.), fête des mères et fête des pères (la semaine avant), et ton anniversaire (7 jours avant et après, il passe devant les autres). Choisis une fête pour la voir tout de suite. « Bleu de base » coupe aussi les fêtes automatiques.</p></div>
      `) + tab('help', 'Bilan et aide', `
      <button class="card bilan-link" data-act="bilan-open" data-from="settings" style="width:100%;text-align:left;font:inherit"><strong>Bilan de l’année</strong><small>Ce que tu as offert et dépensé, par personne et par événement</small></button>
      <button class="card bilan-link" data-act="hist-open" style="width:100%;text-align:left;font:inherit"><strong>Historique des cadeaux</strong><small>Ceux que tu as offerts et ceux que tu as reçus</small></button>
      ${STANDALONE() ? '' : '<button class="card bilan-link" data-act="installe" style="width:100%;text-align:left;font:inherit"><strong>Installer l’appli</strong><small>Gratitude sur l’écran d’accueil de cet appareil</small></button>'}
      <button class="card bilan-link" data-act="visite" style="width:100%;text-align:left;font:inherit"><strong>Revoir la visite</strong><small>Les écrans clés en images, à faire glisser</small></button>
      <button class="card bilan-link" data-act="news" style="width:100%;text-align:left;font:inherit"><strong>Nouveautés</strong><small>Tout ce qui a changé dans Gratitude</small></button>
      `) + tab('notif', 'Notifications', `
      <div class="card"><label class="check"><input type="checkbox" id="bannerOn" ${nb ? '' : 'checked'}> Afficher le bandeau en haut de l’appli</label>
        <p class="hint" style="margin-top:10px">Le bandeau saumon prévient quand l’appli est ouverte. Si tu le coupes, tout reste dans la cloche (cagnottes et messages).</p></div>
      <div class="card" id="pushCard"><p class="hint">Chargement…</p></div>
      `) + tab('simple', 'Mode simple', `
      <div class="card"><h2 class="section-title" style="margin-top:0;display:none">Mode simple</h2><p class="hint">Pour quelqu’un qui n’est pas à l’aise avec le téléphone : gros boutons, trois choix seulement. Il ne concerne que cet appareil.</p><button class="btn block" data-act="s-on">Activer le mode simple ici</button></div>
      `) + tab('account', 'Compte', `
      <div class="card"><p class="muted" style="margin-bottom:10px">${esc(me.email || '')}</p><button class="btn block" data-act="logout">Me déconnecter</button></div>
      <details class="card danger-zone"><summary>Supprimer mon compte</summary>
        <p class="hint" style="margin:10px 0">Supprime définitivement ton profil, tes listes, tes réservations et les groupes que tu as créés. Impossible à annuler.</p>
        <button class="btn danger block" data-act="del-account">Supprimer mon compte…</button></details>
      `) + tab('about', 'À propos', `
      <div class="card about">
        <img src="isara-icone.png" alt="Isara" width="64" height="64">
        <div><strong>Gratitude</strong><small>Une application <b>Isara</b></small>
        <small>Fondateurs : Samuel Strentz et Noémie Hudry</small></div></div>
      <button class="card bilan-link" data-act="legal" style="width:100%;text-align:left;font:inherit"><strong>Mentions légales et confidentialité</strong><small>Qui édite l’appli, quelles données, tes droits</small></button>
      <p class="muted" style="text-align:center;font-size:.8rem">© 2026 Isara · Gratitude · version ${APP_VERSION}</p>`);
    v.querySelectorAll('details[data-hd]').forEach((d) => d.addEventListener('toggle', () => homeDrawerSave(d.dataset.hd, d.open)));
    $('#bannerOn', v).onchange = (e) => localStorage.setItem('noBanner', e.target.checked ? '0' : '1');
    drawPush();
  }

  /* ------------------------------------------------------------ nouveautés */
  // Règle : un changement important = une entrée ici (big: true déclenche la fenêtre « Quoi de neuf ? » pour tout le monde).
  const NEWS = [
    { id: '2026-12-25a', big: false, date: '25 décembre 2026', title: 'Mot de passe oublié : le lien marche', items: [
      'Le lien reçu par e-mail pour changer de mot de passe (ou confirmer une adresse) ouvre maintenant bien la page « Nouveau mot de passe ». Il était effacé à l’ouverture de l’appli.',
    ] },
    { id: '2026-12-19r', big: false, date: '19 décembre 2026', title: 'Suivi des cadeaux : code et mode flou', items: [
      { t: 'Un code à 4 chiffres', p: 'Sur la page « Suivi des cadeaux », touche « Mettre un code » : la page demandera ce code à chaque ouverture, sur tous tes appareils. Le suivi se reverrouille quand tu le quittes.' },
      { t: 'Mode flou', p: 'Le bouton « Flouter » cache les images, les titres et les prénoms. Il reste actif même si tu fermes l’appli. Touche un cadeau flouté pour le montrer.' },
      { t: 'Carte du Budget', p: 'Avec un code ou le flou, la carte du Budget n’affiche plus le résumé.' },
    ] },
    { id: '2026-12-19q', big: false, date: '19 décembre 2026', title: '8 nouvelles médailles', items: [
      'Dossiers, cadeaux offerts, merci, listes à plusieurs, surnoms de groupe et listes secrètes ont maintenant leurs médailles.',
      'Certaines peuvent se débloquer tout de suite si tu as déjà fait ces gestes.'
    ] },
    { id: '2026-12-19p', big: false, date: '19 décembre 2026', title: 'Plus de liste « Concerts & événements »', items: [
      'À la création d’une liste, il n’y a plus que des listes de cadeaux : le type « Concerts & événements » est retiré.',
    ] },
    { id: '2026-12-19o', big: false, date: '19 décembre 2026', title: 'Liens cassés en premier', items: [
      'Dans le tri de ta liste, une nouvelle option « Liens à remplacer d’abord » fait remonter les cadeaux dont le lien ne marche plus. Elle n’apparaît que s’il y en a.',
    ] },
    { id: '2026-12-19n', big: false, date: '19 décembre 2026', title: 'Cadeau retiré : le suivi est gardé', items: [
      'Si tu retires de ta liste un cadeau déjà réservé, il disparaît de ta liste mais reste dans le suivi de la personne qui l’avait réservé, avec la mention « Retiré de la liste ».',
      'Son étape (payé, en livraison…) et son numéro de suivi ne sont pas perdus.',
    ] },
    { id: '2026-12-19m', big: false, date: '19 décembre 2026', title: 'Liens Youpili remplacés par ceux des boutiques', items: [
      { t: 'Un bouton « Remplacer »', p: 'Si des cadeaux de ta liste passent par un lien Youpili, un bandeau en haut propose de les remplacer par le lien de la vraie boutique. Le produit reste le même, et le prix est mieux suivi.' },
      { t: 'Lien à remplacer', p: 'Un cadeau dont le lien ne marche plus porte une étiquette « Lien à remplacer » : appuie dessus pour le corriger.' }
    ] },
    { id: '2026-12-19i', big: false, date: '19 décembre 2026', title: 'Prix à jour, soldes et ruptures', items: [
      { t: 'Le prix suit le site', p: 'Chaque nuit, l’appli relit le lien de tes cadeaux. Si le prix a changé, la carte affiche le prix actuel. Ton prix de départ est gardé : il sert à repérer les baisses.' },
      { t: 'Étiquette « Solde »', p: 'Quand le site affiche un prix barré, ou quand le prix passe sous celui que tu avais noté, la carte montre « Solde » avec l’ancien prix barré.' },
      { t: 'Pas disponible pour le moment', p: 'Un cadeau en rupture sur le site a un bandeau sur sa photo. Il disparaît quand il revient en stock. Certains sites bloquent la lecture : leurs cartes restent comme avant.' }
    ] },
    { id: '2026-12-19k', big: false, date: '19 décembre 2026', title: 'Cadeaux hors appli dans le suivi', items: [
      { t: 'Pour quelqu’un qui n’a pas l’appli', p: 'Sur la page « Suivi des cadeaux », le bouton « Ajouter un cadeau » te laisse noter à la main un cadeau (nom de la personne + nom du cadeau) avec les mêmes étapes, dates d’arrivée et numéro de suivi. Les tuiles sont aussi un peu plus petites.' }
    ] },
    { id: '2026-12-19j', big: false, date: '19 décembre 2026', title: 'Suivi des cadeaux', items: [
      { t: 'Où j’en suis', p: 'L’onglet « Budget & suivi » a un tiroir « Suivi des cadeaux » : tous les cadeaux que tu as réservés, rangés par personne. Chaque cadeau porte une couleur et un bandeau : Réservé, Payé, En livraison (avec les dates d’arrivée), Livré, Emballé.' },
      { t: 'Privé', p: 'Toi seule vois ce suivi, personne d’autre. Touche un cadeau pour changer son étape, noter les dates d’arrivée ou un numéro de suivi (avec un bouton « Suivre mon colis »).' }
    ] },
    { id: '2026-12-19h', big: false, date: '19 décembre 2026', title: 'Partager : la même fiche que l’ajout manuel', items: [
      { t: 'Une seule fiche', p: 'Avec « Partager », tu choisis la liste puis tu arrives sur la fiche complète, déjà remplie (nom, prix, image) : priorité, dossier, note, tout se règle avant d’enregistrer.' },
      { t: 'Tu le vois tout de suite', p: 'Après l’ajout, la liste s’affiche en vue « Tous », triée par « Plus récents » : le cadeau est tout en haut.' }
    ] },
    { id: '2026-12-19g', big: false, date: '19 décembre 2026', title: 'Partager vers Gratitude : plus de listes', items: [
      { t: 'Un dossier à l’ajout', p: 'Dans la fenêtre « Partager » comme dans l’ajout manuel, tu peux ranger le cadeau dans un dossier existant ou en créer un nouveau, sans rien faire de plus. C’est facultatif.' },
      { t: 'La fiche s’ouvre toute seule', p: 'Après un ajout par « Partager », la fiche du cadeau s’ouvre pour régler tout de suite la priorité, la note, le prix…' },
      { t: 'Toutes tes listes', p: 'Quand tu fais « Partager » depuis une boutique, tu peux choisir aussi les listes que tu as créées pour un proche et les listes à plusieurs. La dernière liste utilisée est proposée d’abord.' }
    ] },
    { id: '2026-12-19f', big: false, date: '19 décembre 2026', title: 'Tailles : fausse alerte corrigée', items: [
      { t: 'Plus de soutien-gorge par erreur', p: 'Un cadeau comme « Gorges du Fier » n’affiche plus la taille de soutien-gorge avant de réserver. Seuls les vrais articles de lingerie la déclenchent.' }
    ] },
    { id: '2026-12-19e', big: false, date: '19 décembre 2026', title: 'Réserver en secret sur une liste à plusieurs', items: [
      { t: 'Je le prends en secret', p: 'Sur une liste à plusieurs, tu peux réserver un cadeau pour vous deux sans que l’autre personne le voie : elle ne reçoit aucune notification et ne voit pas ta réservation. Tu peux annuler quand tu veux.' },
      { t: 'Pas de doublon', p: 'Si l’autre personne a déjà réservé un cadeau, tu ne peux pas le réserver aussi : tu vois « Quelqu’un s’en occupe déjà ». Rien d’autre n’est révélé.' },
      { t: 'Ajouté par', p: 'Chaque cadeau d’une liste à plusieurs indique maintenant qui l’a ajouté, toi compris.' }
    ] },
    { id: '2026-12-19c', big: false, date: '19 décembre 2026', title: 'Dossiers sur leur propre page', items: [
      { t: 'Une vraie page Dossiers', p: 'En haut de ta liste, « Dossiers » ouvre une page avec tous tes dossiers. Un dossier ouvert est lui aussi une page, avec ses filtres (priorités, prix) et sa flèche de retour.' },
      { t: 'Sélectionner depuis le « … »', p: 'Dans le « … » d’un cadeau, choisis « Sélectionner » : ensuite, il suffit d’appuyer sur les autres cadeaux pour les cocher. Plus de pastille sur les photos.' }
    ] },
    { id: '2026-12-19b', big: false, date: '19 décembre 2026', title: 'Budget : réparti à parts égales', items: [
      { t: 'Le budget global se partage tout seul', p: 'Dans Budget, le montant global est réparti à parts égales entre les personnes que tu coches. Tu en ajoutes ou en retires une, les parts se recalculent.' },
      { t: 'Puis tu ajustes', p: 'Tu bouges le curseur d’une personne : sa part est « ajustée » et les autres se partagent ce qui reste. Le bouton « Répartir à parts égales » remet tout à plat.' }
    ] },
    { id: '2026-12-19', big: true, date: '19 décembre 2026', title: 'Listes à plusieurs', items: [
      { t: 'Remplir une liste à deux (ou plus)', p: 'Dans une de tes listes, touche le bouton « Partager » et invite quelqu’un de tes groupes. Quand la personne accepte, vous ajoutez, modifiez et supprimez les idées ensemble : voyage, sorties, week-end…' },
      { t: 'Qui a ajouté quoi', p: 'Sur une liste à plusieurs, chaque idée ajoutée par quelqu’un d’autre indique « Ajouté par … ». Tu es prévenu quand une nouvelle idée arrive.' },
      { t: 'Toi seul décides', p: 'Seul le créateur de la liste invite, retire quelqu’un ou supprime la liste. Chacun peut la quitter quand il veut.' }
    ] },
    { id: '2026-12-19c2', big: false, date: '19 décembre 2026', title: 'Dossiers : plus simples', items: [
      { t: 'Les dossiers s’ouvrent', p: 'Toucher un dossier l’ouvre enfin et montre ses cadeaux. Le bouton « ‹ Dossiers » ramène à la vue d’ensemble.' },
      { t: 'Dossiers + cadeaux seuls', p: 'La vue « Dossiers » montre les dossiers, puis tous les cadeaux qui ne sont rangés nulle part. Rien ne disparaît.' },
      { t: 'Facultatif', p: 'Les dossiers ne sont qu’un coup de main pour regrouper : tant qu’il n’y en a pas, le filtre « Dossiers » n’apparaît pas. Tu peux ne jamais en créer.' },
      { t: 'Même fond que « Tous »', p: 'Les images dans un dossier n’ont plus de carte blanche : elles gardent le fond de la liste, comme ailleurs.' },
      { t: 'Filtres qui restent en place', p: 'Quand tu choisis un filtre, la rangée ne revient plus au début : elle reste là où tu l’as laissée.' }
    ] },
    { id: '2026-12-19b2', big: false, date: '19 décembre 2026', title: 'Dossiers et listes plus sobres', items: [
      { t: 'Dossiers en photos', p: 'Un dossier montre ses cadeaux en éventail sur fond bleu, avec une poche devant. Le titre est écrit une seule fois, sous la tuile. Pour en créer un : « + Dossier » à côté de « Sélectionner ».' },
      { t: 'Tous / Dossiers', p: '« Tous » montre toute la liste, « Dossiers » montre tes dossiers. Pour en créer un : « Sélectionner » ou appui long sur un cadeau, coche-en plusieurs, puis « Dossier… ».' },
      { t: 'Moins de décor', p: 'Le message « Les réservations te sont cachées » disparaît, ainsi que la barre « Idée rapide » et le cadenas du groupe disparaissent en haut d’une liste : le bouton « Ajouter » fait déjà tout, et le groupe est indiqué sur l’écran principal.' }
    ] },
    { id: '2026-12-18d', big: false, date: '18 décembre 2026', title: 'Cadeaux offerts : l’historique', items: [
      { t: 'Offert, et rangé', p: 'Sur un cadeau que tu as réservé, appuie sur « Offert » : il quitte la liste et rejoint ton historique. Choisis l’événement, la date et le prix. La personne ne le voit dans son historique qu’à la date que tu fixes : mets-la un peu plus loin par sécurité.' },
      { t: 'On m’a offert quelque chose', p: 'Sur ta propre liste, menu d’un cadeau → « On me l’a offert », ou après Noël / ton anniversaire la carte « Qu’est-ce qu’on t’a offert ? » : tu coches, tu dis de la part de qui, et c’est rangé. La personne est prévenue : elle confirme ou retire.' },
      { t: 'Dire merci', p: 'Dans l’historique, un cadeau reçu a un bouton « Dire merci » : un petit mot arrive en notification chez la personne.' },
      { t: 'Retrouver l’historique', p: 'Réglages → Historique des cadeaux : ce que tu as offert, et ce qu’on t’a offert. Un cadeau rangé par erreur se remet dans la liste d’un appui sur la croix.' }
    ] },
    { id: '2026-12-18c', big: true, date: '18 décembre 2026', title: 'Concerts et événements', items: [
      { t: 'Un nouveau type de liste', p: 'En créant une liste, choisis « Concerts & événements » : note les groupes, festivals ou spectacles qui te font envie, pour toi ou en liste secrète pour quelqu’un.' },
      { t: 'Le lien, la ville et fosse ou gradin', p: 'Pour chaque concert, colle le lien de la billetterie, indique la ville et si tu préfères la fosse ou les gradins. Comme pour un cadeau, tes proches peuvent « le prendre », et la surprise est gardée.' }
    ] },
    { id: '2026-12-18b', big: false, date: '18 décembre 2026', title: 'Profil et groupes plus simples', items: [
      { t: 'Ta photo s’enregistre toute seule', p: 'Dès que tu choisis ta photo de profil, elle est enregistrée : plus besoin de descendre cliquer sur « Enregistrer ».' },
      { t: 'Mon profil tout en haut', p: 'Ta carte profil est la première de l’onglet Profil, avant les réservations et le Secret Santa.' },
      { t: 'Groupes : tiroirs fermés', p: 'Dans un groupe, « Inviter quelqu’un » et « Événements » sont rangés dans des tiroirs fermés. Tu les ouvres quand tu en as besoin.' },
      { t: 'Un surnom rien que pour toi', p: 'Touche le crayon dans un groupe pour lui donner ton propre nom. Seul toi le vois, les autres gardent le nom d’origine.' }
    ] },
    { id: '2026-12-18a', big: false, date: '18 décembre 2026', title: 'La visite en images', items: [
      { t: 'Revoir la visite', p: 'Les écrans clés de l’appli en vraies captures, à faire glisser : créer et partager une liste, ajouter une idée, mettre des cœurs, inviter, réserver sans spoil. Tu la retrouves dans Réglages → Bilan et aide.' }
    ] },
    { id: '2026-12-16m', big: false, date: '16 décembre 2026', title: 'Les médailles font la fête', items: [
      { t: 'Une animation à chaque médaille gagnée', p: 'Sur n’importe quel écran, la médaille s’affiche en grand, tourne sur elle-même et des confettis tombent. Un appui pour continuer, ou pour aller voir toutes tes médailles.' }
    ] },
    { id: '2026-12-16l', big: false, date: '16 décembre 2026', title: 'Une présentation de l’appli', items: [
      { t: 'Quatre cartes pour comprendre Gratitude', p: 'Les nouveaux arrivants découvrent à quoi sert l’appli avant de créer leur compte. Le lien « Comment ça marche ? » sur l’écran de connexion permet de la revoir.' }
    ] },
    { id: '2026-12-16k', big: false, date: '16 décembre 2026', title: 'Notifications dès l’inscription', items: [
      { t: 'Une étape pour les activer', p: 'À la création du compte, l’appli propose d’activer les notifications tout de suite. Sur iPhone, elle explique d’abord comment ajouter Gratitude à l’écran d’accueil.' },
      { t: 'Un rappel dans « Pour bien démarrer »', p: 'Si tu as dit « Plus tard », une ligne « Active les notifications » reste dans le guide de l’accueil jusqu’à ce que ce soit fait.' }
    ] },
    { id: '2026-12-16j', big: false, date: '16 décembre 2026', title: 'Ta fiche perso mise en avant', items: [
      { t: 'Une dernière étape à l’inscription', p: 'Les nouveaux arrivants découvrent à quoi sert la fiche perso (tailles, goûts, allergies) et peuvent la remplir tout de suite.' },
      { t: 'Un rappel sur l’accueil', p: 'Tant que ta fiche est vide, une carte te propose de la remplir. Un seul champ suffit pour qu’elle disparaisse.' }
    ] },
    { id: '2026-12-16i', big: false, date: '16 décembre 2026', title: 'Supprimer sans stress', items: [
      { t: 'Un bouton « Annuler » au lieu de la fenêtre de confirmation', p: 'Quand tu supprimes un cadeau, une liste ou un groupe, c’est immédiat et tu as quelques secondes pour annuler. Les choix qui engagent d’autres personnes (réservation, clôture d’une cagnotte, tirage au sort, quitter un groupe) gardent leur confirmation.' }
    ] },
    { id: '2026-12-16h', big: false, date: '16 décembre 2026', title: 'Un guide pour bien démarrer', items: [
      { t: 'Trois étapes sur l’accueil', p: 'Quand tu débutes, une carte te propose d’ajouter un cadeau, de rejoindre un groupe et de partager une liste. Les étapes se cochent toutes seules et la carte disparaît quand tout est fait. Tu peux aussi la fermer avec la croix.' }
    ] },
    { id: '2026-12-16g', big: false, date: '16 décembre 2026', title: 'Notifications plus précises', items: [
      { t: 'Une notification t’emmène au bon endroit', p: 'Toucher une notification du téléphone ouvre directement le cadeau concerné, la liste, ou l’écran Groupes pour une invitation, au lieu de l’accueil.' }
    ] },
    { id: '2026-12-16f', big: false, date: '16 décembre 2026', title: 'Listes plus simples', items: [
      { t: 'Fin des catégories', p: 'Les catégories disparaissent des filtres et du formulaire. Les pastilles de prix et de statut restent pour trier ta liste.' }
    ] },
    { id: '2026-12-16e', big: false, date: '16 décembre 2026', title: 'Connexion avec Google', items: [
      { t: 'Un seul appui pour entrer', p: 'Sur l’écran d’accueil, « Continuer avec Google » crée ton compte ou te connecte sans mot de passe. Ton e-mail et ton mot de passe fonctionnent toujours.' }
    ] },
    { id: '2026-12-16d', big: false, date: '16 décembre 2026', title: 'Connexion plus claire', items: [
      { t: 'Créer un compte, c’est plus évident', p: 'L’écran d’accueil propose deux onglets, « Créer un compte » et « Me connecter ». Un nouvel appareil ou un lien d’invitation ouvre directement la création de compte. Si le mail de confirmation n’arrive pas, un bouton permet de le renvoyer.' }
    ] },
    { id: '2026-12-16c', big: false, date: '16 décembre 2026', title: 'Installation facile', items: [
      { t: 'Gratitude en un bouton', p: 'Si tu utilises Gratitude dans le navigateur, une fenêtre te propose de l’installer. Tu peux aussi le faire depuis Réglages → Installer l’appli.' }
    ] },
    { id: '2026-12-16b', big: true, date: '16 décembre 2026', title: 'Quoi de neuf ?', items: [
      { t: 'Inviter dans un groupe, sans code', p: 'Dans un groupe, touche « Inviter quelqu’un de l’appli » : tape un prénom, la personne reçoit une notification et accepte ou refuse. Tu peux aussi inviter d’un coup tous les membres d’un de tes autres groupes. Quand tu acceptes une invitation, tu choisis tout de suite les listes à partager.' },
      { t: 'Partager ses listes dès l’arrivée', p: 'En rejoignant ou en créant un groupe, une fenêtre te laisse cocher les listes à partager. Le bouton « Partager mes listes ici » reste dans la page du groupe.' }
    ] },
    { id: '2026-12-16', big: false, date: '16 décembre 2026', title: 'Cœurs de priorité', items: [
      { t: '1, 2 ou 3 cœurs par cadeau', p: 'Sur ta liste, touche le cœur d’un cadeau : « J’aime bien », « J’aimerais vraiment » ou « Je ne peux pas vivre sans ». Les autres voient tes cœurs. Et quand tu appuies sur une notification, tu arrives directement sur le cadeau concerné.' },
      { t: 'Budget : les cœurs d’abord', p: 'La sélection du Budget choisit en priorité les cadeaux aux cœurs. Un cadeau ne t’inspire pas ? Touche la croix en haut à droite : il est remplacé et ne sera plus proposé sur cet appareil.' }
    ] },
    { id: '2026-12-14', big: false, date: '14 décembre 2026', title: 'Listes secrètes', items: [
      { t: 'Des envies fermées par un code', p: 'Quand tu crées une liste avec le +, tu peux choisir « liste secrète ». Elle est fermée par un code à 6 chiffres, que personne ne peut contourner. Tu la retrouves dans le tiroir « Listes secrètes » de ton profil. Si tu oublies le code, on ne peut pas le retrouver.' }
    ] },
    { id: '2026-12-13d', big: false, date: '13 décembre 2026', title: '14 nouvelles médailles', items: [
      { t: '31 médailles au total', p: 'Nouvelles médailles : 300 et 1 000 cadeaux, favoris, listes créées, 100 cadeaux réservés, 500 € réservés, cagnotte lancée, groupe créé ou de 8 personnes, messages, événement, historique, photo de profil, notifications. Elles se débloquent toutes seules si tu les as déjà méritées.' }
    ] },
    { id: '2026-12-13c', big: false, date: '13 décembre 2026', title: 'Médailles', items: [
      { t: 'Des médailles à gagner', p: 'Dans ton profil, 17 médailles récompensent ce que tu fais : ajouter des cadeaux (10, 20, 50, 100, 200, 500), en réserver, créer ou rejoindre un groupe, participer à une cagnotte… Appuie sur une médaille pour voir comment l’obtenir. Une médaille gagnée ne se perd jamais.' },
      { t: 'Profil rangé dans un tiroir', p: 'Ta fiche (photo, tailles, maison, goûts…) est maintenant dans le tiroir « Mon profil », fermé par défaut.' }
    ] },
    { id: '2026-12-13b', big: false, date: '13 décembre 2026', title: 'Notifications sur le téléphone', items: [
      { t: 'Prévenu même appli fermée', p: 'Dans Réglages → Notifications, « Activer sur ce téléphone ». Tu reçois une notification quand quelqu’un réserve un cadeau dans une liste que tu vois, quand une idée est ajoutée à une liste partagée, ou pour une cagnotte ou un message. Tu choisis ce que tu veux recevoir, et un bouton envoie un test. Jamais de notification de réservation sur ta propre liste. Sur iPhone, ajoute d’abord l’appli à l’écran d’accueil.' }
    ] },
    { id: '2026-12-13', big: false, date: '13 décembre 2026', title: 'Déplacer des cadeaux', items: [
      { t: 'Changer un cadeau de liste', p: 'Dans le menu ⋯ d’un cadeau, « Déplacer vers… » le range dans une autre de tes listes. Avec « Sélectionner » en haut de la liste, tu en déplaces plusieurs d’un coup, et tu peux annuler juste après.' }
    ] },
    { id: '2026-12-09', big: false, date: '9 décembre 2026', title: 'Composer un lot', items: [
      { t: 'Composer un lot', p: 'Sur la liste d’un proche, « Composer un lot » te laisse cocher plusieurs cadeaux pour un montant. Une barre affiche le total et ce qu’il reste, les cadeaux trop chers se grisent, et « Je prends ce lot » réserve tout d’un coup.' }
    ] },
    { id: '2026-12-07', big: false, date: '7 décembre 2026', title: 'Listes pour un proche sans compte', items: [
      { t: 'Réserver sur ta liste pour Papa', p: 'Quand tu crées une liste, choisis « Pour un proche sans compte » et écris son prénom. Tu peux alors appuyer sur « Je le prends » sur ses cadeaux, et ils comptent dans ton écran Budget.' }
    ] },
    { id: '2026-12-06c', big: false, date: '6 décembre 2026', title: 'Thèmes de fête', items: [
      { t: 'Thèmes de fête', p: 'L’appli se pare pour Noël, la Saint-Valentin, la fête des mères, la fête des pères et ton anniversaire (7 jours avant et après). Réglages → Apparence → Thème de fête : automatique, désactivé, ou un thème précis pour le voir tout de suite.' }
    ] },
    { id: '2026-12-06b', big: true, date: '6 décembre 2026', title: 'Quoi de neuf ?', items: [
      { t: 'Thèmes de saison', p: 'L’appli change de couleurs et de décors à chaque saison : hiver, printemps, été, automne. Tu peux rester sur le bleu d’origine, ou choisir une saison, dans Réglages → Apparence.' },
      { t: 'Maison et fondamentaux', p: 'Ton profil a deux nouveaux tiroirs : Maison (lit, couette, coussins…) et Mes fondamentaux (téléphone, couleurs, marques). Sur la fiche d’un proche, un bouton Copier sur chaque dimension.' },
      { t: 'Budget en 3 propositions', p: 'Un plafond par personne, un nombre de cadeaux si tu veux, et trois propositions : économique, équilibrée, haut de budget.' },
      { t: 'Photo et ajout plus discrets', p: 'Plus de bouton rond flottant : l’icône appareil photo est dans la barre « Idée rapide » d’une liste, et « Ajouter » propose Photo, Lien ou Note rapide.' }
    ] },
    { id: '2026-12-06', big: true, date: '6 décembre 2026', title: 'Quoi de neuf ?', items: [
      { t: 'Cagnotte sur proposition', p: 'Propose une cagnotte pour un gros cadeau : chacun répond « Je participe », « Je ne participe pas » ou « Je suis partant(e) ». Une main ✋ te prévient quand on attend ta réponse.' },
      { t: 'Notifications en bandeau', p: 'Quand l’appli est ouverte, un bandeau saumon t’avertit : nouvelle idée, cagnotte, message. Les cagnottes et messages restent dans la cloche.' },
      { t: 'Cartes plus claires', p: 'Un bouton « Je le prends » pleine largeur, puis cagnotte, discussion et menu ⋯ (modifier, supprimer) sur une ligne.' },
      { t: 'Listes épinglées', p: 'Épingle ta liste principale : elle passe en grande tuile en haut, les autres deviennent des bandeaux compacts.' }
    ] }
  ];
  const lastBig = () => NEWS.find((n) => n.big);
  async function markNewsSeen() {
    const n = lastBig();
    if (!n || !profile || profile.news_seen === n.id) return;
    profile.news_seen = n.id;
    try { await sb.from('profiles').update({ news_seen: n.id }).eq('id', me.id); } catch { /* reproposé */ }
  }
  function openNews(history) {
    const list = history ? NEWS : [lastBig()];
    const body = openModal(history ? 'Nouveautés' : 'Quoi de neuf ?', list.map((n) => `${history ? `<h3 class="news-date">${n.date}</h3>` : ''}${n.items.map((x) => `<div class="news-card"><strong>${x.t}</strong><p>${x.p}</p></div>`).join('')}`).join('') + (history ? '' : '<button class="btn primary block" data-act="close-modal" style="margin-top:6px">Compris</button>'));
    if (!history) { markNewsSeen(); }
    return body;
  }

  /* ------------------------------------------------------------ photos / liens */
  async function resizeImage(file, max = 900) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Image illisible'))), 'image/jpeg', 0.82));
  }
  async function uploadPhoto(file) {
    const blob = await resizeImage(file);
    const path = `${me.id}/${crypto.randomUUID()}.jpg`;
    await q(sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }));
    return sb.storage.from('photos').getPublicUrl(path).data.publicUrl;
  }
  // Les navigateurs ne peuvent pas lire une page d'un autre site. On passe donc par notre fonction Supabase
  // « fetch-meta » (titre, image, magasin, prix). Microlink (gratuit, quota limité) reste en secours.
  async function fetchMetaEdge(url) {
    const { data, error } = await sb.functions.invoke('fetch-meta', { body: { url } });
    if (error || !data || data.error) throw new Error('meta');
    const p = data.price != null && (!data.currency || data.currency === 'EUR') ? Number(data.price) : null;
    return { title: data.title || '', image: data.image || '', store: data.store || '', price: Number.isFinite(p) ? p : null };
  }
  async function fetchMetaMicrolink(url) {
    const r = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(url));
    if (!r.ok) throw new Error('meta');
    const j = await r.json();
    if (j.status !== 'success') throw new Error('meta');
    const d = j.data || {};
    return { title: d.title || '', image: (d.image && d.image.url) || (d.logo && d.logo.url) || '', store: d.publisher || '', price: null };
  }
  async function fetchMeta(url) {
    let m = null;
    try { m = await fetchMetaEdge(url); } catch (_) { /* on tente le secours */ }
    if (m && m.title && m.image) return m;
    try {
      const b = await fetchMetaMicrolink(url);
      return { title: (m && m.title) || b.title, image: (m && m.image) || b.image, store: (m && m.store) || b.store, price: m ? m.price : null };
    } catch (e) {
      if (m && (m.title || m.image || m.price != null)) return m;
      throw e;
    }
  }
  /* Doublons : même lien ou même nom, dans toutes les listes que je peux voir */
  async function findDups(title, url, exceptId) {
    const sel = 'id, title, list:list_id(id, title, owner_id, owner:owner_id(first_name), lg:list_groups(grp:group_id(name)))';
    const jobs = [];
    if (url) jobs.push(sb.from('items').select(sel).eq('url', url).limit(5));
    const t = (title || '').trim();
    if (t) jobs.push(sb.from('items').select(sel).ilike('title', t.replace(/[\\%_]/g, (c) => '\\' + c)).limit(5));
    const out = new Map();
    for (const r of await Promise.all(jobs.map((j) => j.then((x) => x.data || [], () => [])))) r.forEach((i) => { if (i.id !== exceptId) out.set(i.id, i); });
    return [...out.values()];
  }
  async function confirmDup(title, url, exceptId) {
    const d = await findDups(title, url, exceptId);
    if (!d.length) return true;
    const where = d.slice(0, 3).map((i) => {
      const l = i.list || {};
      const who = l.owner_id === me.id ? 'ta liste' : `la liste de ${l.owner?.first_name || '?'}`;
      return `• « ${l.title || '?'} » (${who}${(l.lg || []).length ? ', groupe ' + l.lg.map((x) => x.grp?.name).filter(Boolean).join(' · ') : ''})`;
    }).join('\n');
    return confirm(`Cette idée existe déjà :\n${where}\n\nL’ajouter quand même ?`);
  }
  /* Surnom privé d'un groupe : chacun peut renommer un groupe pour lui seul (table group_aliases, lisible uniquement par son auteur). */
  let aliasMap = {};
  const loadAliases = async () => { try { aliasMap = Object.fromEntries((await q(sb.from('group_aliases').select('group_id, alias').eq('user_id', me.id))).map((x) => [x.group_id, x.alias])); } catch { /* table absente : pas de surnoms */ } };
  const gn = (id, name) => (id && aliasMap[id]) || name;
  const gnObj = (g) => (g ? { ...g, name: gn(g.id, g.name) } : g);
  const LG = 'lg:list_groups(grp:group_id(id,name))';
  const withGroups = (rows) => (Array.isArray(rows) ? rows : [rows]).filter((l) => !l || !goneIds.has(l.id)).map((l) => { if (!l) return l; l.grpNames = (l.lg || []).map((x) => gn(x.grp?.id, x.grp?.name)).filter(Boolean); l.grp = l.grpNames.length ? { name: l.grpNames.join(' · ') } : null; return l; });
  const avatarHtml = (p) => `<div class="avatar">${safeUrl(p?.avatar_url) ? `<img src="${esc(p.avatar_url)}" alt="">` : esc((p?.first_name || '?').slice(0, 1).toUpperCase())}</div>`;

  const daysToBirthday = (s) => {
    if (!s) return null;
    const [, m, d] = s.split('-').map(Number);
    const t = new Date(); t.setHours(0, 0, 0, 0);
    let n = new Date(t.getFullYear(), m - 1, d);
    if (n < t) n = new Date(t.getFullYear() + 1, m - 1, d);
    return Math.round((n - t) / 864e5);
  };
  const INBOX = 'Carnet d’idées';

  /* Photo rapide : un cliché pris en magasin ou dans la rue devient une idée de cadeau */
  async function openQuickItem(file, listId) {
    const off = !navigator.onLine;
    const lists = off ? [] : await q(sb.from('lists').select('id,title').eq('owner_id', me.id).order('created_at', { ascending: false }));
    const hasInbox = lists.some((l) => l.title === INBOX);
    const url = URL.createObjectURL(file);
    const known = !listId || lists.some((l) => l.id === listId);
    const opts = (known ? '' : `<option value="${listId}" selected>${esc(cur.list?.title || 'Cette liste')}</option>`) + lists.map((l) => `<option value="${l.id}" ${l.id === listId ? 'selected' : ''}>${esc(l.title)}</option>`).join('') + (hasInbox ? '' : `<option value="__inbox">${esc(INBOX)} (en vrac, à trier plus tard)</option>`);
    const body = openModal('Nouvelle idée', `
      <form id="quickForm">
        <div class="preview"><img src="${esc(url)}" alt=""></div>
        <label>Nom du cadeau<input name="title" required maxlength="160" placeholder="Ex : écharpe verte"></label>
        <div class="two">
          <label>Prix (€)<input name="price" inputmode="decimal" placeholder="25"></label>
          <label>Magasin<input name="store"></label>
        </div>
        <label>Dans quelle liste ?<select name="list">${opts}</select></label>
        <label>Note<textarea name="note" placeholder="Taille, couleur, pour qui…"></textarea></label>
        <button class="btn primary block" type="submit">Ajouter l’idée</button>
      </form>`);
    const f = $('#quickForm', body);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('button[type=submit]', f); busy(btn);
      try {
        const row0 = { title: f.elements.title.value.trim(), price: parsePrice(f.elements.price.value), store: f.elements.store.value.trim() || null, note: f.elements.note.value.trim() || null };
        if (!navigator.onLine) { await queueIdea(f.elements.list.value === '__inbox' ? 'inbox' : f.elements.list.value, row0, file); URL.revokeObjectURL(url); closeModal(); return; }
        let listId = f.elements.list.value;
        if (listId === '__inbox') listId = (await q(sb.from('lists').insert({ title: INBOX, owner_id: me.id, visibility: 'private', group_id: null }).select('id').single())).id;
        const image = await uploadPhoto(file);
        await q(sb.from('items').insert({
          list_id: listId, title: f.elements.title.value.trim(), image_url: image,
          price: parsePrice(f.elements.price.value), store: f.elements.store.value.trim() || null, note: f.elements.note.value.trim() || null
        }));
        URL.revokeObjectURL(url);
        closeModal(); toast('Idée ajoutée 📸'); refresh();
      } catch (err) {
        if (isNet(err)) { await queueIdea(f.elements.list.value === '__inbox' ? 'inbox' : f.elements.list.value, { title: f.elements.title.value.trim(), price: parsePrice(f.elements.price.value), store: f.elements.store.value.trim() || null, note: f.elements.note.value.trim() || null }, file).catch(fail); closeModal(); }
        else { fail(err); btn.disabled = false; }
      }
    };
  }

  /* Liste rapide : on tape, Entrée, c'est ajouté (comme une liste de courses) */
  const quickBar = (target, cam) => `<form class="qa" data-target="${target}"><input name="t" placeholder="Idée rapide : tape et valide…" maxlength="160" autocomplete="off" enterkeyhint="done">${cam ? `<button class="btn" type="button" data-act="quick-photo" data-list="${target}" aria-label="Photo d’une idée">${ICONS.camera}</button>` : ''}<button class="btn primary" type="submit" aria-label="Ajouter">${ICONS.plus}</button></form>`;
  async function quickAdd(form) {
    const input = form.elements.t, title = input.value.trim();
    if (!title) return;
    input.disabled = true;
    const sbtn = $('button[type=submit]', form); busy(sbtn);
    try {
      if (!navigator.onLine) { await queueIdea(form.dataset.target, { title }); input.value = ''; input.disabled = false; idle(sbtn); return; }
      if (!(await confirmDup(title, null))) { input.disabled = false; idle(sbtn); return; }
      let listId = form.dataset.target;
      if (listId === 'inbox') {
        const lists = await q(sb.from('lists').select('id,title').eq('owner_id', me.id));
        const box = lists.find((l) => l.title === INBOX);
        listId = box ? box.id : (await q(sb.from('lists').insert({ title: INBOX, owner_id: me.id, visibility: 'private', group_id: null }).select('id').single())).id;
        toast('Ajouté à ton ' + INBOX);
      }
      await ensureSizes();
      const h = sizeHint(title);
      const row = await q(sb.from('items').insert({ list_id: listId, title, ...(h ? { note: 'Taille : ' + h } : {}) }).select().single());
      if (cur && cur.list && cur.list.id === listId) { cur.items.unshift(row); paintList(); setTimeout(() => { const i = $('.qa input'); if (i) i.focus(); }, 30); }
      else { input.value = ''; input.disabled = false; idle(sbtn); refresh(); }
    } catch (err) {
      if (isNet(err)) { await queueIdea(form.dataset.target, { title }).catch(fail); input.value = ''; } else fail(err);
      input.disabled = false; idle(sbtn);
    }
  }


  /* ------------------------------------------------------------ hors ligne : les idées attendent le retour du réseau */
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open(window.GTEST ? 'gratitude-test' : 'gratitude', 1); r.onupgradeneeded = () => r.result.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const obx = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('outbox', mode); const r = fn(t.objectStore('outbox')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
  const outboxAll = () => obx('readonly', (st) => st.getAll()).then((a) => (a || []).filter((r) => r.user === me?.id));
  const outboxDel = (id) => obx('readwrite', (st) => st.delete(id));
  const isNet = (e) => !navigator.onLine || /fetch|network|load failed|internet/i.test(String(e?.message || e));
  async function queueIdea(listId, row, file) {
    await obx('readwrite', (st) => st.add({ user: me.id, listId, row, blob: file || null, ts: Date.now() }));
    toast('Noté hors ligne : envoi dès que le réseau revient 📶');
    if (!navigator.onLine && $('.offline')) renderOffline();
  }
  async function inboxId() {
    const lists = await q(sb.from('lists').select('id,title').eq('owner_id', me.id));
    const box = lists.find((l) => l.title === INBOX);
    return box ? box.id : (await q(sb.from('lists').insert({ title: INBOX, owner_id: me.id, visibility: 'private', group_id: null }).select('id').single())).id;
  }
  let flushing = false;
  async function flushOutbox() {
    if (flushing || !me || !navigator.onLine) return 0;
    flushing = true; let n = 0;
    try {
      for (const r of await outboxAll()) {
        try {
          const listId = r.listId === 'inbox' ? await inboxId() : r.listId;
          const image = r.blob ? await uploadPhoto(r.blob) : null;
          await q(sb.from('items').insert({ list_id: listId, ...r.row, image_url: image }));
          await outboxDel(r.id); n++;
        } catch (_) { break; }
      }
    } finally { flushing = false; }
    if (n) toast(`${n} idée${n > 1 ? 's' : ''} envoyée${n > 1 ? 's' : ''} 🎁`);
    return n;
  }
  async function renderOffline() {
    const v = shell({ title: 'Hors ligne', tab: 'home' });
    const pend = await outboxAll().catch(() => []);
    v.innerHTML = `<div class="card offline"><strong>Pas de réseau</strong><p class="muted">Tu peux quand même noter tes idées : texte ici, ou photo avec le bouton appareil. Elles partent toutes seules quand le réseau revient.</p></div>
      ${quickBar('inbox')}
      ${pend.length ? `<h2 class="section-title">En attente d’envoi · ${pend.length}</h2><div class="card">${pend.map((r) => `<div class="rrow"><span class="grow">${esc(r.row.title)}</span><small>${r.blob ? '📷 ' : ''}en attente</small></div>`).join('')}</div>` : ''}`;
  }

  /* ------------------------------------------------------------ squelette */
  let nUnread = 0;
  const bannered = new Set();
  function banner(n, more) {
    let b = $('#banner');
    if (!b) { b = document.createElement('div'); b.id = 'banner'; document.body.appendChild(b); }
    b.innerHTML = `<a href="${notifHref(n)}">${n.kind === 'pot' || n.kind === 'pot_reminder' ? WAVE : n.kind === 'msg' ? ICONS.chat : ICONS.bell}<span>${esc(n.title)}${more ? ` <small>+ ${more} autre${more > 1 ? 's' : ''}</small>` : ''}</span></a><button aria-label="Fermer">×</button>`;
    b.classList.add('on');
    clearTimeout(b._t);
    const hide = () => b.classList.remove('on');
    b._t = setTimeout(hide, 8000);
    b.querySelector('button').onclick = hide;
    b.querySelector('a').onclick = hide;
  }
  const notifHref = (n) => (n.kind === 'gift' ? '#/historique' : n.kind === 'list_invite' ? '#/' : n.list_id ? '#/list/' + n.list_id + (n.item_id ? '/' + n.item_id : '') : /^invite/.test(n.kind) ? '#/groups' : '#/');
  async function refreshNotifs() {
    if (!me) return;
    try {
      const r = await sb.from('notifications').select('id, title, list_id, item_id, kind', { count: 'exact' }).is('read_at', null).order('created_at', { ascending: false }).limit(30);
      const rows = r.data || [];
      const fresh = rows.filter((n) => !bannered.has(n.id));
      const ideas = fresh.filter((n) => n.kind === 'idea').map((n) => n.id);
      nUnread = Math.max(0, (r.count || 0) - ideas.length);
      const bg = $('#topbar .bell .badge');
      if (bg) { bg.textContent = nUnread; bg.hidden = !nUnread; }
      if (fresh.length && document.visibilityState === 'visible') {
        fresh.forEach((n) => bannered.add(n.id));
        if (localStorage.getItem('noBanner') !== '1') banner(fresh[0], fresh.length - 1);
        // une nouvelle idée n'apparaît que dans le bandeau : effacée tout de suite
        if (ideas.length) await sb.from('notifications').delete().in('id', ideas);
      }
    } catch { /* hors ligne */ }
  }
  function shell({ title, back, tab, actions = '' }) {
    coachClear();
    let v = $('#view');
    if (!v) {
      root.innerHTML = `<div id="topbar"></div><main id="view"></main><nav class="tabs" id="tabbar"></nav>`;
      v = $('#view');
    }
    $('#topbar').innerHTML = `<header class="top">${back ? `<a class="icon-btn" href="${back}" aria-label="Retour">${ICONS.back}</a>` : `<span class="logo">${LOGO}</span>`}<h1>${esc(title)}</h1><div class="top-actions">${actions}<button class="icon-btn bell" data-act="notifs" aria-label="Notifications">${ICONS.bell}<b class="badge" ${nUnread ? '' : 'hidden'}>${nUnread}</b></button></div></header>`;
    const t = (id, href, icon, label) => `<a href="${href}" class="${tab === id ? 'on' : ''}">${icon}<span>${label}</span></a>`;
    $('#tabbar').innerHTML = t('home', '#/', ICONS.gift, 'Listes') + t('groups', '#/groups', ICONS.users, 'Groupes') + t('budget', '#/budget', ICONS.wallet, 'Budget & suivi') + t('profile', '#/profile', ICONS.user, 'Profil');
    return v;
  }
  const loading = `<div class="empty loadwrap">${SPIN_BIG}</div>`;
  const errBox = '<p class="empty">Oups, impossible de charger. Réessaie dans un instant.</p>';

  /* ------------------------------------------------------------ temps réel */
  function live(specs, cb) {
    channel = sb.channel('rt-' + Math.random().toString(36).slice(2));
    let t;
    const fire = () => { clearTimeout(t); t = setTimeout(cb, 300); };
    specs.forEach((s) => channel.on('postgres_changes', { event: '*', schema: 'public', table: s.table, ...(s.filter ? { filter: s.filter } : {}) }, fire));
    channel.subscribe();
  }
  function unsub() { if (channel) { sb.removeChannel(channel); channel = null; } }
  const refresh = () => { if (rerender) rerender(true); };

  /* ------------------------------------------------------------ écran de configuration */
  function renderSetup() {
    root.innerHTML = `<div class="auth setup"><div class="auth-card"><div class="logo big">${LOGO}</div><h1>Presque prêt</h1>
      <p class="muted">Il manque la connexion à Supabase. Ouvre <b>config.js</b> dans ton dépôt GitHub et remplace les deux valeurs :</p>
      <pre>SUPABASE_URL: 'https://xxxx.supabase.co'\nSUPABASE_ANON_KEY: 'ta-clé-anon'</pre>
      <p class="muted">Tu les trouves dans Supabase → Project Settings → API.</p></div></div>`;
  }

  /* ------------------------------------------------------------ connexion */
  // Présentation de l'appli avant l'inscription : une question de départ, puis 2 ou 3 cartes courtes
  // selon la réponse. Vue une seule fois (et à la demande via « Comment ça marche ? »).
  const INTRO_CARTES = {
    envies: ['heart', 'Notez ce qui vous plaît', 'Objets, vêtements, livres… ajoutez en un geste ce qui vous plaît, au fil de l’année. Vos proches sauront quoi vous offrir.'],
    proches: ['users', 'Pensez à vos proches', 'Une idée parfaite pour votre père ou votre belle-mère ? Créez-lui une liste pour ne pas l’oublier le moment venu.'],
    doublon: ['gift', 'Zéro doublon, zéro spoil', 'Réservez un cadeau : les autres voient qu’il est pris, mais jamais la personne concernée.'],
    idees: ['lock', 'Des idées, sans obligation', 'Les listes partagées ne sont que des envies et des besoins. Personne n’est obligé d’acheter quoi que ce soit.']
  };
  const INTRO_CHOIX = [
    ['me', 'heart', 'Noter mes envies', 'Pour ne plus répondre « je sais pas »', ['envies', 'idees']],
    ['give', 'gift', 'Offrir à mes proches', 'Pour trouver le bon cadeau', ['proches', 'doublon']],
    ['both', 'users', 'Les deux', 'Mes envies et celles des autres', ['envies', 'proches', 'doublon']]
  ];
  function renderIntro(done) {
    let i = -1, suite = [], choixKey = 'both';   // -1 = écran de la question
    const finish = () => { if (!window.GPREVIEW) { try { localStorage.setItem('introVu', '1'); } catch { /* sans effet */ } } done(); };
    const draw = () => {
      if (i < 0) {
        root.innerHTML = `<div class="auth"><div class="auth-card intro step">
          <div class="logo big">${LOGO}</div>
          <h1>Qu’est-ce qui vous amène ?</h1>
          <p class="intro-p ask">Choisissez, on vous montre l’essentiel en quelques secondes.</p>
          <div class="intro-choix">${INTRO_CHOIX.map(([k, ic, t, s]) => `<button type="button" class="choix" data-k="${k}"><span class="choix-ic">${ICONS[ic]}</span><span class="choix-tx"><b>${esc(t)}</b><small>${esc(s)}</small></span></button>`).join('')}</div>
          <button class="link" id="introSkip" type="button">Passer</button></div></div>`;
        $$('.choix').forEach((b) => {
          b.onclick = () => {
            choixKey = b.dataset.k;
            suite = INTRO_CHOIX.find((c) => c[0] === choixKey)[4];
            if (!window.GPREVIEW) { try { localStorage.setItem('introChoix', b.dataset.k); } catch { /* sans effet */ } }
            i = 0; draw();
          };
        });
        $('#introSkip').onclick = finish;
        return;
      }
      const [ic, t, p] = INTRO_CARTES[suite[i]], last = i === suite.length - 1;
      root.innerHTML = `<div class="auth"><div class="auth-card intro step">
        <div class="intro-ic">${ICONS[ic] || ICONS.gift}</div>
        <h1>${esc(t)}</h1><p class="intro-p">${esc(p)}</p>
        <div class="dots" aria-hidden="true">${suite.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
        <button class="btn primary block" id="introNext" type="button">${last ? 'Voir comment ça marche' : 'Suivant'}</button>
        <div class="intro-nav"><button class="link" id="introBack" type="button">Retour</button>${last ? '' : '<button class="link" id="introSkip" type="button">Passer</button>'}</div></div></div>`;
      $('#introNext').onclick = () => { if (last) openVisite(choixKey, finish); else { i += 1; draw(); } };
      $('#introBack').onclick = () => { i -= 1; draw(); };
      const sk = $('#introSkip'); if (sk) sk.onclick = finish;
    };
    draw();
  }
  function renderAuth(skipIntro, forcedMode) {
    if (!skipIntro && !localStorage.getItem('introVu') && !localStorage.getItem('hadAccount')) return renderIntro(() => renderAuth());
    const invited = !!localStorage.getItem('pendingJoin');
    let mode = forcedMode || (invited || !localStorage.getItem('hadAccount') ? 'signup' : 'login');
    const draw = () => {
      root.innerHTML = `<div class="auth"><div class="auth-card">
        <div class="logo big">${LOGO}</div>
        <h1>Gratitude</h1>
        <p class="muted">${invited ? 'Tu es invité(e) à rejoindre un groupe. Crée ton compte ou connecte-toi.' : 'Pour tes envies et celles de tes proches.'}</p>
        <div class="auth-tabs" role="tablist">
          <button type="button" role="tab" data-m="signup" class="${mode === 'signup' ? 'on' : ''}" aria-selected="${mode === 'signup'}">Créer un compte</button>
          <button type="button" role="tab" data-m="login" class="${mode === 'login' ? 'on' : ''}" aria-selected="${mode === 'login'}">Me connecter</button>
        </div>
        <button type="button" class="btn block gbtn" id="googleBtn"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg> Continuer avec Google</button>
        <p class="auth-or"><span>ou avec ton e-mail</span></p>
        <form id="authForm">
          ${mode === 'signup' ? '<label>Prénom<input name="first_name" required autocomplete="given-name"></label>' : ''}
          <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
          <label>Mot de passe<span class="pw"><input name="password" type="password" required minlength="6" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"><button type="button" class="eye" aria-label="Afficher le mot de passe">${ICONS.eye}</button></span></label>
          <button class="btn primary block" type="submit">${mode === 'signup' ? 'Créer mon compte' : 'Me connecter'}</button>
        </form>
        ${mode === 'login' ? '<button class="link" id="forgot" type="button">Mot de passe oublié ?</button>' : ''}
        <p id="authMsg" class="msg"></p>
        <button class="link" id="resend" type="button" hidden>Renvoyer le mail de confirmation</button>
        <button class="link" id="howto" type="button">Comment ça marche ?</button></div></div>`;
      $('#howto').onclick = () => renderIntro(() => renderAuth());
      $$('.auth-tabs button').forEach((b) => { b.onclick = () => { if (mode !== b.dataset.m) { mode = b.dataset.m; draw(); } }; });
      const gb = $('#googleBtn');
      gb.onclick = async () => {
        busy(gb);
        try {
          const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
          if (error) throw error;
        } catch (err) { const m = $('#authMsg'); m.className = 'msg'; m.textContent = frError(err.message); idle(gb); }
      };
      const rs = $('#resend');
      rs.onclick = async () => {
        const em = $('#authForm').elements.email.value.trim();
        if (!em) { const m = $('#authMsg'); m.className = 'msg'; m.textContent = 'Tape d’abord ton e-mail dans la case ci-dessus.'; return; }
        busy(rs);
        try {
          const { error } = await sb.auth.resend({ type: 'signup', email: em });
          if (error) throw error;
          const m = $('#authMsg'); m.className = 'msg ok'; m.textContent = 'Mail renvoyé. Regarde aussi dans les spams.';
        } catch (err) { const m = $('#authMsg'); m.className = 'msg'; m.textContent = frError(err.message); }
        idle(rs);
      };
      wireEye(root);
      if (authNotice) { const m = $('#authMsg'); m.textContent = authNotice; authNotice = ''; }
      const fg = $('#forgot');
      if (fg) fg.onclick = async () => {
        const m = $('#authMsg'), em = $('#authForm').elements.email.value.trim();
        if (!em) { m.className = 'msg'; m.textContent = 'Tape d’abord ton e-mail dans la case ci-dessus.'; return; }
        busy(fg);
        try {
          const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
          if (error) throw error;
          m.className = 'msg ok'; m.textContent = 'C’est envoyé. Si un compte existe avec cet e-mail, tu vas recevoir un lien (regarde aussi les spams).';
        } catch (err) { m.className = 'msg'; m.textContent = frError(err.message); }
        idle(fg);
      };
      $('#authForm').onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target, msg = (t, ok) => { const m = $('#authMsg'); m.textContent = t; m.className = 'msg' + (ok ? ' ok' : ''); };
        const email = f.elements.email.value.trim(), password = f.elements.password.value;
        const btn = $('button[type=submit]', f); busy(btn); msg('');
        try {
          if (mode === 'signup') {
            const { data, error } = await sb.auth.signUp({ email, password, options: { data: { first_name: f.elements.first_name.value.trim() } } });
            if (error) throw error;
            if (!data.session) { msg('Compte créé ! On t’a envoyé un mail pour confirmer ton adresse (regarde aussi dans les spams). Clique sur le lien, puis reviens te connecter.', true); $('#resend').hidden = false; btn.disabled = false; return; }
            me = data.session.user;
          } else {
            const { data, error } = await sb.auth.signInWithPassword({ email, password });
            if (error) throw error;
            me = data.user;
          }
          await loadProfile();
          route();
        } catch (err) { msg(frError(err.message)); if (/not confirmed/i.test(err.message)) $('#resend').hidden = false; btn.disabled = false; }
      };
    };
    draw();
  }

  let authNotice = '';
  function wireEye(scope) {
    scope.querySelectorAll('.pw').forEach((w) => {
      const inp = w.querySelector('input'), b = w.querySelector('.eye');
      b.onclick = () => { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.classList.toggle('on', show); b.setAttribute('aria-label', show ? 'Cacher le mot de passe' : 'Afficher le mot de passe'); };
    });
  }
  function renderRecovery() {
    root.innerHTML = `<div class="auth"><div class="auth-card"><div class="logo big">${LOGO}</div><h1>Nouveau mot de passe</h1>
      <p class="muted">Choisis un mot de passe d’au moins 6 caractères.</p>
      <form id="recForm"><label>Nouveau mot de passe<span class="pw"><input name="p1" type="password" required minlength="6" autocomplete="new-password"><button type="button" class="eye" aria-label="Afficher le mot de passe">${ICONS.eye}</button></span></label>
      <button class="btn primary block" type="submit">Enregistrer</button></form><p id="authMsg" class="msg"></p></div></div>`;
    wireEye(root);
    $('#recForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, m = $('#authMsg'), btn = $('button[type=submit]', f); busy(btn);
      try {
        const { error } = await sb.auth.updateUser({ password: f.elements.p1.value });
        if (error) throw error;
        m.className = 'msg ok'; m.textContent = 'C’est fait ! Ouverture de l’appli…';
        setTimeout(() => { location.hash = '#/'; location.reload(); }, 900);
      } catch (err) { m.className = 'msg'; m.textContent = frError(err.message); idle(btn); }
    };
  }
  async function loadProfile() { profile = await q(sb.from('profiles').select('*').eq('id', me.id).maybeSingle()); keepBday(); await loadAliases(); }
  function keepBday() { try { if (profile?.birthday) localStorage.setItem('bday', profile.birthday); else localStorage.removeItem('bday'); applyTheme(); } catch { /* sans effet */ } }

  // La fiche perso compte comme « remplie » dès qu'un champ l'est.
  const ficheFilled = (d) => {
    if (!d) return false;
    const has = (o, skip = []) => !!o && Object.entries(o).some(([k, v]) => !skip.includes(k) && v != null && v !== '' && !(Array.isArray(v) && !v.length));
    return !!(d.shoe_size || d.tastes || d.hobbies || d.allergies || d.dislikes || d.measurements || has(d.sizes, ['cut', 'show_advice']) || has(d.home) || has(d.extra));
  };
  // Étape d'inscription : propose d'activer les notifications (même mécanisme que dans Réglages).
  async function renderNotifIntro(next, force) {
    let st = 'unsupported';
    try { st = force || await pushState(); } catch { /* sans effet */ }
    if (st === 'on' || st === 'unsupported' || st === 'denied') return next();
    const ios = st === 'ios-install';
    root.innerHTML = `<div class="auth"><div class="auth-card"><div class="logo big">${LOGO}</div><h1>Reste au courant</h1>
      <p class="muted">Active les notifications pour être prévenu même quand l’appli est fermée.</p>
      <ul class="fi-list">
        <li><b>Une idée ajoutée</b> à une liste partagée avec toi.</li>
        <li><b>Une cagnotte proposée</b> ou un message sur un cadeau.</li>
        <li><b>Une invitation</b> à rejoindre un groupe.</li>
      </ul>
      ${ios ? '<p class="hint">Sur iPhone, ajoute d’abord Gratitude à l’écran d’accueil : bouton Partager, puis « Sur l’écran d’accueil ». Ouvre ensuite l’appli depuis son icône et active les notifications dans Réglages.</p>'
        : '<p class="hint">Tu pourras les couper ou les régler à tout moment dans Réglages.</p>'}
      ${ios ? '' : '<button class="btn primary block" id="notifGo" type="button">Activer les notifications</button>'}
      <button class="btn ${ios ? 'primary ' : ''}block" id="notifLater" type="button" style="margin-top:8px">${ios ? 'Continuer' : 'Plus tard'}</button></div></div>`;
    $('#notifLater').onclick = () => next();
    const go = $('#notifGo');
    if (go) go.onclick = async () => {
      busy(go);
      try { await pushEnable(); toast('Notifications activées'); } catch (e) { if (e.message !== 'denied') fail(e); }
      next();
    };
  }
  function renderFicheIntro() {
    root.innerHTML = `<div class="auth"><div class="auth-card"><div class="logo big">${LOGO}</div><h1>Dernière étape : ta fiche perso</h1>
      <p class="muted">Deux minutes pour que tes proches t’offrent enfin le bon cadeau.</p>
      <ul class="fi-list">
        <li><b>Ils savent quoi choisir.</b> Taille, pointure, goûts, couleurs, allergies : tout est au même endroit.</li>
        <li><b>Fini les « tu fais quelle taille ? »</b> Ta famille consulte ta fiche avant d’acheter.</li>
        <li><b>Tu gardes la main.</b> Elle n’est visible que des groupes où tu l’autorises, et tes mesures en cm restent privées.</li>
      </ul>
      <p class="hint">Pas besoin de tout remplir : un seul champ suffit pour commencer.</p>
      <button class="btn primary block" id="ficheGo" type="button">Remplir ma fiche</button>
      <button class="btn block" id="ficheLater" type="button" style="margin-top:8px">Plus tard</button></div></div>`;
    $('#ficheGo').onclick = () => { ui.profOpen = true; location.hash = '#/profile'; route(); };
    $('#ficheLater').onclick = () => { location.hash = '#/'; route(); };
  }
  function renderProfileSetup() {
    root.innerHTML = `<div class="auth"><div class="auth-card"><div class="logo big">${LOGO}</div><h1>Bienvenue !</h1>
      <p class="muted">Dis-nous qui tu es. À l’étape suivante, tu pourras remplir ta fiche (pointure, goûts…).</p>
      <form id="setupForm">
        <label>Prénom<input name="first_name" required value="${esc(me?.user_metadata?.first_name || me?.user_metadata?.given_name || String(me?.user_metadata?.full_name || me?.user_metadata?.name || '').split(' ')[0])}"></label>
        <label>Anniversaire<input name="birthday" type="date"></label>
        <button class="btn primary block" type="submit">C’est parti</button>
      </form></div></div>`;
    $('#setupForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, btn = $('button', f); busy(btn);
      try {
        profile = await q(sb.from('profiles').insert({ id: me.id, first_name: f.elements.first_name.value.trim(), birthday: f.elements.birthday.value || null }).select().single());
        renderNotifIntro(renderFicheIntro);
      } catch (err) { fail(err); btn.disabled = false; }
    };
  }

  /* ------------------------------------------------------------ accueil : mes listes */
  const forWho = (l) => (l.for_user_id ? l.subj?.first_name : l.for_name) || null; // pour qui est la liste (compte ou simple prénom)
  const isFor = (l) => !!(l.for_user_id || l.for_name);
  let sharedSet = new Set(); // listes (à moi) déjà partagées avec quelqu'un, pour l'étiquette « à plusieurs »
  const visBase = (l) => (l.visibility === 'private' ? 'Privée' : l.visibility === 'group' ? `${l.grpNames?.length > 1 ? 'Groupes' : 'Groupe'} : ${l.grp?.name || '?'}` : 'Personnes choisies');
  const visLabel = (l) => (l.for_user_id ? `Pour ${l.subj?.first_name || '?'}${l.grp ? ' · ' + l.grp.name : ''}` : l.for_name ? `Pour ${l.for_name} · ${visBase(l)}` : visBase(l));
  const listCard = (l, own) => {
    const owner = l.owner?.first_name || (own ? profile?.first_name : '') || '?';
    const who = isFor(l) ? forWho(l) || '?' : owner;
    const parts = [l.title && l.title !== who ? esc(l.title) : '', own ? esc(isFor(l) ? visBase(l) : visLabel(l)) : `${isFor(l) ? 'par ' + esc(owner) : ''}${l.grp ? (isFor(l) ? ' · ' : '') + esc(l.grp.name) : ''}`, l.occasion ? esc(l.occasion) : ''].filter(Boolean);
    return `<a class="tile" href="#/list/${l.id}">
      <b class="n">${l.items?.[0]?.count ?? 0}</b>
      <span class="t"><strong>${esc(who)}</strong><small>${parts.join(' · ')}</small></span></a>`;
  };
  const WAVE = '<img class="wave" src="hand.png" alt="" width="20" height="20">';
  const wavePill = (n) => `<span class="wpill">${WAVE}${n > 1 ? n + ' demandes de cagnotte' : '1 demande de cagnotte'}</span>`;
  const grpBadges = (l) => (l.grpNames || []).map((g) => `<i class="gb">${esc(g)}</i>`).join('') || `<i class="gb off">${l.visibility === 'private' ? 'Privée' : 'Choisis'}</i>`;
  const bigSize = (n) => (n >= 20 ? 'l' : 's');
  const bigTile = (l, pend) => `<div class="bigtile sz-${bigSize(l.items?.[0]?.count ?? 0)}"><a class="tile t-l" href="#/list/${l.id}"><b class="n">${l.items?.[0]?.count ?? 0}</b><span class="t"><strong>${esc(l.title)}</strong><small>${esc(visLabel(l))}${l.occasion ? ' · ' + esc(l.occasion) : ''}</small></span></a><button class="pinbtn on" data-act="pin" data-id="${l.id}" data-v="0" aria-label="Désépingler">${ICONS.pin}</button>${pend ? wavePill(pend) : ''}</div>`;
  const band = (l, pend) => `<div class="band"><a href="#/list/${l.id}"><strong>${esc(l.title)}</strong><span class="gbs">${grpBadges(l)}${sharedSet.has(l.id) ? '<i class="gb sh">à plusieurs</i>' : ''}</span>${pend ? `<span class="wmini">${WAVE}</span>` : ''}<b class="count">${l.items?.[0]?.count ?? 0}</b></a><button class="pinbtn" data-act="pin" data-id="${l.id}" data-v="1" aria-label="Épingler en grande tuile">${ICONS.pin}</button></div>`;
  async function pendingPots() {
    const pots = await q(sb.from('pots').select('item_id, by_user, it:item_id(list_id)').eq('state', 'open').neq('by_user', me.id)).catch(() => []);
    if (!pots.length) return { byList: new Map(), byItem: new Set(), total: 0 };
    const ids = pots.map((p) => p.item_id);
    const [c, d, pa] = await Promise.all([
      q(sb.from('contributions').select('item_id').eq('user_id', me.id).in('item_id', ids)).catch(() => []),
      q(sb.from('pot_declines').select('item_id').eq('user_id', me.id).in('item_id', ids)).catch(() => []),
      q(sb.from('pot_partants').select('item_id').eq('user_id', me.id).in('item_id', ids)).catch(() => [])
    ]);
    const done = new Set([...c, ...d, ...pa].map((r) => r.item_id));
    const byList = new Map(), byItem = new Set();
    pots.filter((p) => !done.has(p.item_id) && p.it?.list_id).forEach((p) => { byList.set(p.it.list_id, (byList.get(p.it.list_id) || 0) + 1); byItem.add(p.item_id); });
    return { byList, byItem, total: byItem.size };
  }
  const newTile = '<button class="tile new" data-act="new-list">' + ICONS.plus + 'Nouvelle liste</button>';

  /* accueil : sections rangées dans des tiroirs, ouverts ou fermés comme on les a laissés */
  const homeDrawerState = () => { try { return JSON.parse(localStorage.getItem('homeDrawers') || '{}'); } catch { return {}; } };
  const homeDrawerSave = (k, open) => { try { localStorage.setItem('homeDrawers', JSON.stringify({ ...homeDrawerState(), [k]: open })); } catch { /* ignoré */ } };
  const homeDrawer = (k, title, n, inner) => `<details class="drawer hd" data-hd="${k}" ${homeDrawerState()[k] ? 'open' : ''}><summary><span>${title}</span><em>${n}</em></summary><div class="dbody">${inner}</div></details>`;
  /* Chez mes proches : une carte par personne (prénom en grand, groupes dessous, listes en pastilles) */
  function peopleHtml(lists, pend = new Map()) {
    const by = new Map();
    lists.forEach((l) => {
      const k = l.for_user_id || l.owner_id;
      const who = l.for_user_id ? l.subj : l.owner;
      if (!by.has(k)) by.set(k, { id: k, name: who?.first_name || '?', avatar: who?.avatar_url, groups: new Set(), lists: [] });
      const p = by.get(k);
      (l.grpNames || []).forEach((g) => p.groups.add(g));
      p.lists.push(l);
    });
    const cnt = (p) => p.lists.reduce((s, l) => s + (l.items?.[0]?.count ?? 0), 0);
    return `<div class="people">${[...by.values()].sort((a, b) => cnt(b) - cnt(a) || a.name.localeCompare(b.name, 'fr')).map((p) => {
      const n = p.lists.reduce((s, l) => s + (l.items?.[0]?.count ?? 0), 0);
      return `<div class="person go" data-go="#/list/${p.lists[0].id}" role="link" tabindex="0"><div class="row">${avatarHtml({ first_name: p.name, avatar_url: p.avatar })}<div class="grow"><strong class="pname">${esc(p.name)}</strong><small class="pgroups">${p.groups.size ? [...p.groups].slice(0, 2).map(esc).join(' · ') + (p.groups.size > 2 ? ' · +' + (p.groups.size - 2) : '') : 'Liste partagée'}</small></div><a class="icon-btn pfiche" href="#/person/${p.id}" aria-label="Fiche de ${esc(p.name)}">${ICONS.card}</a><span class="count">${n}</span></div>
        <div class="plists">${p.lists.map((l) => `<a class="pl" href="#/list/${l.id}">${pend.get(l.id) ? WAVE : ''}${esc(l.title)}${l.occasion ? ' · ' + esc(l.occasion) : ''} <b>${l.items?.[0]?.count ?? 0}</b></a>`).join('')}</div>${p.lists.some((l) => pend.get(l.id)) ? wavePill(p.lists.reduce((t, l) => t + (pend.get(l.id) || 0), 0)) : ''}</div>`;
    }).join('')}</div>`;
  }

  /* ------------------------------------------------------------ listes secrètes (code à 6 chiffres vérifié côté serveur) */
  const secretCodes = {}; // codes gardés en mémoire seulement, effacés à la fermeture de l'appli
  const secretSaved = () => { try { return JSON.parse(localStorage.getItem('secretSaved') || '[]'); } catch { return []; } };
  const secretRemember = (id, title) => { try { const l = secretSaved().filter((s) => s.id !== id); l.push({ id, title }); localStorage.setItem('secretSaved', JSON.stringify(l)); } catch { /* ignoré */ } };
  const secretForget = (id) => { try { localStorage.setItem('secretSaved', JSON.stringify(secretSaved().filter((s) => s.id !== id))); } catch { /* ignoré */ } };
  const secretErr = (r) => r.error === 'locked' ? `Trop d’essais. Réessaie dans ${r.minutes} min.` : r.error === 'bad' ? `Code incorrect (${r.left} essai${r.left > 1 ? 's' : ''} restant${r.left > 1 ? 's' : ''}).` : r.error === 'none' ? 'Liste introuvable.' : r.error === 'format' ? 'Le code doit faire 6 chiffres.' : r.error === 'title' ? 'Donne un nom à la liste.' : 'Action impossible.';
  const secretRpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data || {}; };
  const secretCard = (s, mine) => `<a class="band secret" href="#/secret/${s.id}"><span class="sl">${ICONS.lock}<strong>${esc(s.title)}</strong></span><small>${mine ? 'Créée par toi' : 'Partagée'}</small></a>`;
  async function secretDrawerHtml() {
    const mine = await secretRpc('secret_mine', {}).then((r) => (Array.isArray(r) ? r : [])).catch(() => []);
    const ids = new Set(mine.map((m) => m.id));
    const other = secretSaved().filter((s) => !ids.has(s.id));
    return homeDrawer('secret', 'Listes secrètes', mine.length + other.length, `<div class="bands">${mine.map((s) => secretCard(s, true)).join('')}${other.map((s) => secretCard(s, false)).join('')}<button class="band new" data-act="secret-new">${ICONS.plus}<span>Nouvelle liste secrète</span></button></div><p class="hint">Pour tes envies secrètes : chaque liste est fermée par un code à 6 chiffres. Personne ne peut la lire sans lui.</p>`);
  }
  async function viewSecret(id, quiet) {
    const gen = ++renderGen;
    const v = shell({ title: 'Liste secrète', back: '#/profile', tab: 'profile' });
    const code = secretCodes[id];
    if (!code) {
      v.innerHTML = `<form class="card secretgate" id="sgForm"><div class="lockbig">${ICONS.lock}</div><h2>Liste secrète</h2><p>Entre le code à 6 chiffres pour l’ouvrir.</p>
        <input name="code" class="codein" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" placeholder="••••••" required>
        <p class="spinner" id="sgErr"></p><button class="btn primary block" type="submit">Ouvrir</button></form>`;
      const f = $('#sgForm', v);
      setTimeout(() => f.elements.code.focus(), 150);
      f.onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button[type=submit]', f); busy(btn);
        try {
          const r = await secretRpc('secret_open', { p_id: id, p_code: f.elements.code.value.trim() });
          if (!r.ok) { $('#sgErr', f).textContent = secretErr(r); f.elements.code.value = ''; idle(btn); return; }
          secretCodes[id] = f.elements.code.value.trim();
          secretRemember(id, r.title);
          route();
        } catch (er) { fail(er); idle(btn); }
      };
      return;
    }
    if (!quiet) v.innerHTML = loading;
    try {
      const r = await secretRpc('secret_open', { p_id: id, p_code: code });
      if (gen !== renderGen) return;
      if (!r.ok) { delete secretCodes[id]; if (r.error === 'none') { secretForget(id); } toast(secretErr(r)); return route(); }
      const owner = !!r.owner;
      const url = location.origin + location.pathname + '#/secret/' + id;
      const items = r.items || [];
      $('.top h1').textContent = r.title;
      v.innerHTML = `<div class="card"><p class="lockline">${ICONS.lock} <span>Liste protégée · ${items.filter((i) => !i.done).length} idée${items.filter((i) => !i.done).length > 1 ? 's' : ''}</span></p>
        <form id="sgAdd" class="row"><input name="title" maxlength="160" placeholder="Ajouter une idée…" autocomplete="off" required><button class="btn primary" type="submit">${ICONS.plus}</button></form></div>
        <div class="items">${items.map((i) => `<div class="card secitem ${i.done ? 'done' : ''}"><button class="chk" data-act="secret-done" data-id="${i.id}" data-done="${i.done ? 0 : 1}" aria-label="Fait">${i.done ? '✓' : ''}</button><div class="grow"><strong>${esc(i.title)}</strong>${i.note ? `<small>${esc(i.note)}</small>` : ''}${i.price != null ? `<small>${esc(String(i.price))} €</small>` : ''}${i.url && safeUrl(i.url) ? `<small><a href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener">Voir le lien</a></small>` : ''}</div><button class="icon-btn" data-act="secret-del" data-id="${i.id}" aria-label="Supprimer">✕</button></div>`).join('') || '<p class="empty">Rien pour l’instant. Ajoute ta première idée ci-dessus.</p>'}</div>
        <div class="card"><button class="btn block" data-act="secret-share" data-url="${esc(url)}">Partager (lien + code)</button>
        ${owner ? `<button class="btn block" data-act="secret-code">Changer le code</button><button class="btn block danger" data-act="secret-delete">Supprimer la liste</button>` : `<button class="btn block" data-act="secret-leave">Retirer de mon écran</button>`}
        <button class="btn block" data-act="secret-lock">Verrouiller maintenant</button></div>`;
      cur = { secret: id };
      $('#sgAdd', v).onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target, t = f.elements.title.value.trim(); if (!t) return;
        const rr = await secretRpc('secret_add', { p_id: id, p_code: code, p_title: t, p_note: null, p_url: null, p_price: null });
        if (!rr.ok) { toast(secretErr(rr)); return; }
        route();
      };
    } catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }
  const secretAsk = (title, label, cb) => {
    const body = openModal(title, `<form id="sqForm"><label>${label}<input name="code" class="codein" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" required></label><p class="spinner" id="sqErr"></p><button class="btn primary block" type="submit">Valider</button></form>`);
    const f = $('#sqForm', body); setTimeout(() => f.elements.code.focus(), 150);
    f.onsubmit = async (e) => { e.preventDefault(); const btn = $('button[type=submit]', f); busy(btn); try { const m = await cb(f.elements.code.value.trim()); if (m) { $('#sqErr', f).textContent = m; idle(btn); } } catch (er) { fail(er); idle(btn); } };
  };

  // Carte « Pour bien démarrer » : trois étapes qui se cochent toutes seules, puis la carte disparaît.
  function startCard(mine, people, pushSt) {
    try { if (localStorage.getItem('startHide') === '1') return ''; } catch { /* sans effet */ }
    const first = mine[0];
    const steps = [
      { done: mine.some((l) => (l.items?.[0]?.count ?? 0) > 0), t: 'Ajoute ton premier cadeau', sub: 'Colle un lien, prends une photo ou écris une idée.', href: first ? '#/list/' + first.id : '', act: first ? '' : 'new-list' },
      { done: people.some((r) => r.user_id === me.id), t: 'Rejoins ou crée un groupe', sub: 'Famille, amis : c’est là que vos listes se retrouvent.', href: '#/groups' },
      { done: mine.some((l) => (l.grpNames || []).length || l.group_id), t: 'Partage une liste avec ton groupe', sub: 'Pour que tes proches voient tes envies.', href: first ? '#/list/' + first.id : '', act: first ? '' : 'new-list' }
    ];
    if (pushSt && pushSt !== 'unsupported') steps.push({ done: pushSt === 'on', t: 'Active les notifications', sub: 'Pour être prévenu même quand l’appli est fermée.', href: '#/settings', act: pushSt === 'off' ? 'push-start' : '' });
    const n = steps.filter((x) => x.done).length;
    if (n === steps.length) return '';
    const row = (x) => {
      const inner = `<span class="schk">${x.done ? '✓' : ''}</span><span class="stx"><strong>${esc(x.t)}</strong><small>${esc(x.sub)}</small></span>`;
      return x.act && !x.done ? `<button class="srow" data-act="${x.act}">${inner}</button>` : `<a class="srow ${x.done ? 'done' : ''}" href="${x.done ? '#/' : x.href}">${inner}</a>`;
    };
    return `<section class="card startcard"><div class="sthead"><strong>Pour bien démarrer</strong><span class="stn">${n}/${steps.length}</span><button class="stx-close" data-act="start-hide" aria-label="Masquer ce guide">×</button></div>${steps.map(row).join('')}</section>`;
  }
  /* ------------------------------------------------------------ flèche guidée sur la vraie accueil (nouveaux arrivants)
     Un cercle + une phrase sur le prochain geste à faire. Ne bloque rien, disparaît au toucher, 3 apparitions maximum par étape. */
  let coachEl = null, coachOff = null;
  function coachClear() { if (coachOff) coachOff(); coachEl?.remove(); coachEl = null; coachOff = null; }
  function coachShow(key, sel, text) {
    coachClear();
    if (window.GPREVIEW || document.querySelector('.modal')) return;
    let n = 0; try { n = Number(localStorage.getItem('coach:' + key) || 0); } catch { /* sans effet */ }
    if (n >= 3) return;
    const target = document.querySelector(sel);
    const ok = (t) => { if (!t) return false; const r = t.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    if (!ok(target)) return;
    try { localStorage.setItem('coach:' + key, String(n + 1)); } catch { /* sans effet */ }
    const wrap = document.createElement('div');
    wrap.id = 'coach';
    wrap.innerHTML = `<i class="coach-ring"></i><div class="coach-bub" role="status"><span>${text}</span><button type="button" class="btn small">OK</button></div>`;
    document.body.appendChild(wrap);
    coachEl = wrap;
    try { target.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch { /* sans effet */ }
    const ring = wrap.querySelector('.coach-ring'), bub = wrap.querySelector('.coach-bub');
    const place = () => {
      if (!ok(target)) { coachClear(); return; }
      const r = target.getBoundingClientRect(), pad = 5, H = innerHeight;
      ring.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
      const below = r.top < H * 0.5;
      bub.style.cssText = below ? `top:${r.bottom + 16}px` : `bottom:${H - r.top + 16}px`;
    };
    const finir = () => { try { localStorage.setItem('coach:' + key, '9'); } catch { /* sans effet */ } coachClear(); };
    wrap.querySelector('button').onclick = finir;
    target.addEventListener('click', finir, { once: true });
    addEventListener('resize', place);
    document.addEventListener('scroll', place, true);
    coachOff = () => { removeEventListener('resize', place); document.removeEventListener('scroll', place, true); target.removeEventListener('click', finir); };
    place();
  }
  // Prochain geste pour un nouvel arrivant : créer une liste, y mettre une idée, puis rejoindre un groupe.
  function coachHome(mine, people) {
    if (!mine.length) return coachShow('list', '#topbar [data-act="new-list"]', 'Touchez le <b>+</b> pour créer votre première liste.');
    if (!mine.some((l) => (l.items?.[0]?.count ?? 0) > 0)) {
      // Cible uniquement SES listes (pas les événements ni « Chez mes proches ») ; tiroir fermé → on vise son en-tête.
      const vis = (sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const sel = vis('#view .bigs a.tile') ? '#view .bigs a.tile' : vis('#view [data-hd="mine"] .band:not(.new) a') ? '#view [data-hd="mine"] .band:not(.new) a' : '#view [data-hd="mine"] summary';
      return coachShow('idee', sel, sel.endsWith('summary') ? 'Ouvrez <b>Mes listes</b>, puis votre liste, pour y ajouter une première idée.' : 'Ouvrez votre liste pour y ajouter une première idée.');
    }
    if (!people.some((r) => r.user_id === me.id)) return coachShow('groupe', '#tabbar a[href="#/groups"]', 'Créez ou rejoignez un <b>groupe</b> : c’est là que vos proches voient vos listes.');
  }

  const ficheCard = (d) => (d === 'err' || ficheFilled(d) ? '' : `<a class="card fichecard" href="#/profile" data-act="fiche-go"><div class="grow"><strong>Ta fiche perso est vide</strong><small>Tes proches ne savent pas quelle taille, quels goûts, quelles allergies : un seul champ suffit pour commencer.</small></div><span class="btn small primary">Remplir</span></a>`);
  async function viewHome(quiet) {
    const gen = ++renderGen;
    const v = shell({ title: 'Mes listes', tab: 'home', actions: `<button class="icon-btn" data-act="new-list" aria-label="Nouvelle liste">${ICONS.plus}</button>` });
    if (!quiet) v.innerHTML = loading;
    try {
      const [mine, others, people, evs, pend, myFiche, pushSt, invs, eds] = await Promise.all([
        q(sb.from('lists').select(`*, items(count), subj:for_user_id(first_name), ${LG}`).eq('owner_id', me.id).order('created_at', { ascending: false })).then(withGroups),
        q(sb.from('lists').select(`*, items(count), owner:owner_id(first_name, avatar_url), subj:for_user_id(first_name, avatar_url), ${LG}`).neq('owner_id', me.id).order('created_at', { ascending: false })).then(withGroups),
        q(sb.from('group_members').select('user_id, p:user_id(first_name, birthday)')).catch(() => []),
        q(sb.from('events').select('id, title, event_date, grp:group_id(id,name)').gte('event_date', new Date(Date.now() - 864e5).toISOString().slice(0, 10)).order('event_date').limit(12)).catch(() => []),
        pendingPots(),
        q(sb.from('profile_details').select('shoe_size, tastes, hobbies, allergies, dislikes, measurements, sizes, home, extra').eq('user_id', me.id).maybeSingle()).catch(() => 'err'),
        pushState().catch(() => 'unsupported'),
        q(sb.rpc('my_list_invites')).catch(() => []),
        q(sb.from('list_editors').select('list_id,user_id,status')).catch(() => [])
      ]);
      if (gen !== renderGen) return;
      sharedSet = new Set(eds.filter((e) => e.status === 'accepted').map((e) => e.list_id));
      const withMe = new Set(eds.filter((e) => e.user_id === me.id && e.status === 'accepted').map((e) => e.list_id));
      const coLists = others.filter((l) => withMe.has(l.id));
      const others2 = others.filter((l) => !withMe.has(l.id));
      const invHtml = (invs || []).map((i) => `<div class="invcard">${ICONS.users}<div class="grow"><strong>${esc(i.inviter)} t’invite à remplir « ${esc(i.title)} »</strong><small>Vous l’ajoutez et la modifiez ensemble.</small></div><div class="btns"><button class="btn small primary" data-act="inv-accept" data-id="${i.list_id}">Accepter</button><button class="btn small" data-act="inv-decline" data-id="${i.list_id}">Refuser</button></div></div>`).join('');
      const coHtml = coLists.length ? homeDrawer('co', 'Listes à plusieurs', coLists.length, `<div class="bands">${coLists.map((l) => `<div class="band"><a href="#/list/${l.id}"><strong>${esc(l.title)}</strong><span class="gbs"><i class="gb sh">avec ${esc(l.owner?.first_name || '?')}</i></span><b class="count">${l.items?.[0]?.count ?? 0}</b></a></div>`).join('')}</div>`) : '';
      const seen = new Set();
      const bdays = people
        .filter((r) => r.user_id !== me.id && r.p?.birthday && !seen.has(r.user_id) && seen.add(r.user_id))
        .map((r) => ({ name: r.p.first_name, day: r.p.birthday, n: daysToBirthday(r.p.birthday) }))
        .filter((b) => b.n != null && b.n <= 45)
        .sort((a, b) => a.n - b.n);
      const today0 = new Date(); today0.setHours(0, 0, 0, 0);
      const inDays = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Math.round((new Date(y, m - 1, d) - today0) / 864e5); };
      let xmas = new Date(today0.getFullYear(), 11, 25); if (xmas < today0) xmas = new Date(today0.getFullYear() + 1, 11, 25);
      const xn = Math.round((xmas - today0) / 864e5);
      const evRows = [
        ...(xn <= 75 ? [{ t: 'Noël', sub: '25 décembre', n: xn }] : []),
        ...bdays.map((b) => ({ t: 'Anniversaire de ' + b.name, sub: fmtDay(b.day), n: b.n })),
        ...evs.map((e) => ({ t: e.title, sub: fmtDay(e.event_date) + (e.grp?.name ? ' · ' + gn(e.grp.id, e.grp.name) : ''), n: inDays(e.event_date) })).filter((e) => e.n >= 0 && e.n <= 90)
      ].sort((x, y) => x.n - y.n).slice(0, 6);
      const bdayHtml = evRows.length ? homeDrawer('ev', 'Prochains événements', evRows.length, `<div class="bdays">${evRows.map((b) => `<div class="bday ${b.n <= 7 ? 'soon' : ''}"><div class="grow"><strong>${esc(b.t)}</strong><small>${esc(b.sub)}</small></div><span class="j">${b.n === 0 ? 'Jour J' : 'J-' + b.n}</span></div>`).join('')}</div>`) : '';
      v.innerHTML = quickBar('inbox') + startCard(mine, people, pushSt) + ficheCard(myFiche) + recvCard(mine) + invHtml + bdayHtml + `
        ${pend.total ? `<a class="wbanner" href="#/list/${[...pend.byList.keys()][0]}">${WAVE}<span><strong>${pend.total} demande${pend.total > 1 ? 's' : ''} de cagnotte</strong><small>en attente de ta réponse</small></span></a>` : ''}
        <div class="bigs">${mine.filter((l) => l.pinned).sort((a, b) => (bigSize(b.items?.[0]?.count ?? 0) === 'l') - (bigSize(a.items?.[0]?.count ?? 0) === 'l')).map((l) => bigTile(l, 0)).join('')}</div>
        ${homeDrawer('mine', 'Mes listes', mine.filter((l) => !l.pinned).length, `<div class="bands">${mine.filter((l) => !l.pinned).map((l) => band(l, 0)).join('')}<button class="band new" data-act="new-list">${ICONS.plus}<span>Nouvelle liste</span></button></div>`)}
        ${coHtml}
        ${homeDrawer('others', 'Chez mes proches', new Set(others2.map((l) => l.for_user_id || l.owner_id)).size, others2.length ? peopleHtml(others2, pend.byList) : '<div class="card empty"><p>Les listes partagées avec toi apparaîtront ici.<br>Rejoins un groupe dans l’onglet Groupes.</p></div>')}`;
      v.querySelectorAll('details[data-hd]').forEach((d) => d.addEventListener('toggle', () => homeDrawerSave(d.dataset.hd, d.open)));
      setTimeout(() => { if (gen === renderGen && me) coachHome(mine, people); }, 600);   // laisse l'écran s'afficher d'abord
    } catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }


  /* ------------------------------------------------------------ classement automatique */
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
  const CATS = [
    ['beaute', 'Beauté', 'parfum maquillage rouge a levres mascara fond de teint vernis creme serum soin shampoing masque savon gel douche eau de toilette eau de parfum lotion gommage demaquillant palette gloss blush fard lisseur seche cheveux brosse a cheveux', 'sephora nocibe yves rocher kiko rituals occitane clarins lancome nuxe caudalie typology weleda'],
    ['mode', 'Mode', 'pantalon jean pull t-shirt tee-shirt tshirt robe jupe veste manteau blouson chemise short legging sweat hoodie gilet top debardeur chaussettes        echarpe bonnet gants ceinture combinaison jogging bermuda doudoune parka blazer maillot polo blouse', 'zara h&m kiabi uniqlo mango shein bershka pimkie jennyfer celio vinted promod camaieu'],
    ['chaussures', 'Chaussures', 'chaussures baskets basket sneakers bottes bottines sandales mocassins ballerines escarpins claquettes chaussons tongs derbies boots', 'nike adidas asics new balance mizuno converse vans puma salomon timberland birkenstock dr martens geox minelli'],
    ['tech', 'High-tech', 'casque ecouteurs airpods telephone smartphone iphone coque chargeur enceinte ordinateur pc tablette clavier souris ecran montre connectee camera gopro appareil photo liseuse kindle powerbank batterie externe cable drone imprimante tv television ipad macbook', 'apple samsung boulanger darty fnac ldlc cdiscount sony bose jbl xiaomi huawei logitech razer'],
    ['bijoux', 'Bijoux & accessoires', 'bague collier bracelet boucles d oreilles pendentif montre sac a main sac portefeuille lunettes foulard broche chaine alliance parure porte-monnaie trousse', 'pandora swarovski histoire d or nereides claire s agatha apm fossil'],
    ['jeux', 'Jeux & jouets', 'jeu jeux lego puzzle playmobil console switch ps5 ps4 playstation xbox nintendo jeu de societe cartes magic pokemon steam figurine poupee peluche jouet mtg commander deck booster dixit catan', 'ludum philibert'],
    ['culture', 'Livres & culture', 'livre roman manga bd bande dessinee album  cd dvd blu-ray film biographie guide   magazine abonnement', 'fnac cultura decitre babelio furet'],
    ['sorties', 'Concerts & sorties', 'concert billet billets place spectacle festival theatre cinema parc zoo beauval escape game atelier cours stage   restaurant sejour week-end weekend hotel nuit croisiere vol voyage musee exposition karting bowling activite experience cirque opera', 'ticketmaster billetreduc wonderbox smartbox dakotabox weezevent digitick seetickets booking airbnb'],
    ['cagnotte', 'Cagnotte & bons cadeaux', 'cagnotte carte cadeau carte-cadeau bon cadeau cheque cadeau argent virement participation enveloppe bon d achat', 'leetchi lydia paypal pot commun'],
    ['maison', 'Maison & déco', 'bougie plaid coussin vase cadre lampe deco decoration linge serviette           diffuseur encens tapis rideau miroir etagere     aspirateur drap couette oreiller photophore horloge', 'ikea maisons du monde zara home casa alinea conforama leroy merlin nature et decouvertes'],
    ['sport', 'Sport & plein air', 'sport course a pied randonnee yoga fitness haltere velo ski baton gourde raquette ballon natation musculation elastique kettlebell corde a sauter escalade surf snowboard pilates', 'running trail gravel decathlon glisshop intersport go sport snowleader alltricks rossignol garmin'],
    ['gourmand', 'Gourmandises', 'chocolat the vert the noir infusion tisane cafe coffret gourmand vin champagne epicerie biscuit bonbon fromage miel confiture bouteille whisky rhum biere foie gras panier garni macaron patisserie caramel', 'nespresso nicolas lindt laduree pierre herme jeff de bruges kusmi fauchon'],
    ['creatif', 'Loisirs créatifs', 'peinture dessin crayon feutres couture tricot laine broderie kit aquarelle scrapbooking pinceau toile perles crochet diamond painting argile machine a coudre cricut gravure tampon', 'creavea rougier sennelier rayher droguerie'],
    ['lingerie', 'Lingerie & nuit', 'soutien-gorge soutien gorge brassiere culotte lingerie pyjama nuisette collant collants string boxer slip peignoir', 'etam intimissimi chantelle triumph'],
    ['bienetre', 'Bien-être & spa', 'massage spa hammam aromatherapie relaxation meditation sophrologie thalasso balneo', 'sothys'],
    ['cuisine', 'Cuisine & art de la table', 'cuisine ustensile casserole poele couteau theiere cafetiere bouilloire robot blender mixeur batteur cocotte moule friteuse airfryer air-fryer thermomix kitchenaid saladier assiette assiettes verres couverts mug mugs tasse tasses vaisselle', 'creuset staub tefal moulinex seb lagostina'],
    ['jardin', 'Jardin & plantes', 'plante plantes jardin jardinage graines semis jardiniere arrosoir secateur terreau bulbes orchidee bonsai terrarium fleurs bouquet cactus succulente', 'truffaut botanic jardiland'],
    ['bricolage', 'Bricolage & outils', 'perceuse visseuse tournevis marteau scie outils outil meuleuse ponceuse', 'leroy merlin castorama bricorama makita bosch dewalt'],
    ['papeterie', 'Papeterie & bureau', 'stylo stylos cahier bloc-notes classeur trieur agenda carnet planner sticker stickers surligneur marqueur calendrier', 'muji paperblanks leuchtturm moleskine'],
    ['musique', 'Musique', 'guitare ukulele piano violon flute batterie ampli instrument partition platine vinyle vinyles tourne-disque harmonica accordeon', 'yamaha fender'],
    ['voyage', 'Voyage & bagages', 'valise bagage bagages cabine adaptateur bagagerie', 'samsonite delsey eastpak'],
    ['bebe', 'Bébé & enfant', 'bebe bebes enfant enfants naissance doudou biberon poussette tetine hochet couffin bavoir gigoteuse puericulture', 'vertbaudet okaidi kiabi'],
    ['animaux', 'Animaux', 'chien chat laisse croquettes gamelle harnais friandises litiere aquarium cage border collie', 'zooplus wanimo maxi zoo']
  ];
  CATS.push(['autre', 'Autre', '', '']);
  const CAT_LABEL = Object.fromEntries(CATS.map(([k, l]) => [k, l]));
  const kwRe = (w) => new RegExp('(?:^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:s|x)?(?![a-z0-9])');
  // les mots-clés sont séparés par des espaces dans la liste, sauf les expressions connues : on les redécoupe en groupes
  const splitKw = (str) => {
    const phrases = str.split(' ');
    const out = []; let i = 0;
    const multi = ['rouge a levres', 'fond de teint', 'gel douche', 'eau de toilette', 'eau de parfum', 'brosse a cheveux', 'seche cheveux', 'soutien gorge', 'montre connectee', 'appareil photo', 'batterie externe', 'sac a main', 'boucles d oreilles', 'jeu de societe', 'escape game', 'bande dessinee', 'cheque cadeau', 'carte cadeau', 'bon cadeau', 'bon d achat', 'pot commun', 'eau', 'course a pied', 'corde a sauter', 'machine a coudre', 'diamond painting', 'foie gras', 'panier garni', 'the vert', 'the noir', 'border collie', 'new balance', 'dr martens', 'yves rocher', 'histoire d or', 'claire s', 'maisons du monde', 'zara home', 'leroy merlin', 'nature et decouvertes', 'go sport', 'jeff de bruges', 'pierre herme', 'maxi zoo', 'nicolas', 'maison'];
    const ms = multi.filter((m) => m.includes(' ')).sort((a, b) => b.length - a.length);
    let t = ' ' + str + ' ';
    ms.forEach((m) => { if (t.includes(' ' + m + ' ')) { out.push(m); t = t.split(' ' + m + ' ').join(' '); } });
    t.trim().split(/\s+/).filter(Boolean).forEach((w) => out.push(w));
    return out;
  };
  const CATS_RE = CATS.map(([k, l, p, b]) => ({ k, p: splitKw(p).map(kwRe), b: splitKw(b).map(kwRe) }));
  function autoCategory(it) {
    const tp = norm((it.title || '') + ' ' + (it.note || ''));
    const tb = norm((it.title || '') + ' ' + (it.store || '') + ' ' + (it.url || ''));
    let best = 'autre', score = 0;
    for (const c of CATS_RE) {
      const sc = c.p.filter((r) => r.test(tp)).length * 4 + c.b.filter((r) => r.test(tb)).length;
      if (sc > score) { score = sc; best = c.k; }
    }
    return best;
  }
  const catOf = (it) => it.category || autoCategory(it);

  /* ------------------------------------------------------------ tailles du profil dans les listes */
  const SIZE_TYPES = [
    ['jacket', 'veste manteau blouson blazer doudoune parka trench perfecto'],
    ['bra', 'soutien-gorge soutien gorge brassiere'],
    ['dress', 'robe'], ['skirt', 'jupe'],
    ['bottom', 'pantalon jean legging short jogging bermuda survetement cargo chino'],
    ['top', 'pull t-shirt tee-shirt tshirt chemise top sweat hoodie gilet debardeur blouse polo'],
    ['shoe_size', 'chaussures baskets basket sneakers bottes bottines sandales mocassins ballerines escarpins boots claquettes'],
    ['wrist', 'bracelet montre'], ['ring', 'bague']
  ].map(([k, w]) => [k, splitKw(w).map(kwRe)]); // splitKw garde « soutien gorge » en un seul mot-clé (sinon « Gorges du Fier » déclenchait la taille de soutien-gorge)
  function sizeHint(title) {
    if (!mySizesCache) return null;
    const t = norm(title);
    for (const [k, res] of SIZE_TYPES) {
      if (res.some((r) => r.test(t))) {
        if (!mySizesCache[k]) return null;
        let v = String(mySizesCache[k]);
        if (k === 'bottom') v = v.split('·')[0].trim();
        return v;
      }
    }
    return null;
  }
  const sizeKeyOf = (title) => { const t = norm(title); const f = SIZE_TYPES.find(([, res]) => res.some((r) => r.test(t))); return f ? f[0] : null; };
  /* Fiche d'un proche, telle qu'il l'a partagée */
  const copyBtn = (v) => `<button type="button" class="cp" data-act="copy-val" data-v="${esc(v)}" aria-label="Copier ${esc(v)}">${ICONS.copy}</button>`;
  function ficheBody(d, name, focus) {
    const sz = d?.sizes || {}, hm = d?.home || {}, ex = d?.extra || {};
    const rows = d ? ROWS.filter(([k]) => (k === 'shoe_size' ? d.shoe_size : sz[k])).map(([k, l]) => `<div class="frow ${k === focus ? 'focus' : ''}"><span>${esc(l)}</span><b>${esc(k === 'shoe_size' ? d.shoe_size : sz[k])}</b></div>`).join('') : '';
    const lines = d ? [['tastes', 'Goûts'], ['hobbies', 'Hobbies'], ['allergies', 'Allergies'], ['dislikes', 'À éviter']].filter(([k]) => d[k]).map(([k, l]) => `<div class="fline ${k === 'dislikes' || k === 'allergies' ? 'warn' : ''}"><b>${l}</b><span>${esc(d[k])}</span></div>`).join('') : '';
    const maison = HOME_ROWS.filter(([k]) => hm[k]).map(([k, l]) => `<div class="frow"><span>${esc(l)}</span><b>${esc(hm[k])}</b>${copyBtn(hm[k])}</div>`).join('');
    const basics = [['phone', 'Téléphone', 1], ['colors_like', 'Couleurs aimées'], ['colors_avoid', 'Couleurs à éviter', 0, 1], ['brands', 'Marques et boutiques']].filter(([k]) => ex[k]).map(([k, l, cp, warn]) => `<div class="fline ${warn ? 'warn' : ''}"><b>${l}</b><span>${esc(ex[k])}</span>${cp ? copyBtn(ex[k]) : ''}</div>`).join('');
    if (!rows && !lines && !maison && !basics) return `<p class="muted">${esc(name)} n’a pas (encore) partagé sa fiche avec toi, ou ne l’a pas remplie.</p>`;
    return `${rows ? `<div class="fsizes">${rows}</div>` : ''}${lines}${basics}${maison ? `<h3 class="fsub">Maison</h3><div class="fsizes">${maison}</div>` : ''}`;
  }
  async function ownerFiche() {
    if (cur.det === undefined) cur.det = await q(sb.from('profile_details').select('*').eq('user_id', cur.list.owner_id).maybeSingle()).catch(() => null);
    return cur.det;
  }
  async function ensureSizes() {
    if (mySizesCache) return;
    try {
      const d = await q(sb.from('profile_details').select('sizes, shoe_size').eq('user_id', me.id).maybeSingle());
      mySizesCache = { ...(d?.sizes || {}), ...(d?.shoe_size ? { shoe_size: d.shoe_size } : {}) };
    } catch (_) { mySizesCache = {}; }
  }

  /* ------------------------------------------------------------ une liste */
  const num = (p) => (p == null ? null : Number(p));
  /* Suivi des prix : la nuit, le serveur relit les liens et note le prix du site, le prix barré et la rupture (colonnes live_*). */
  const liveOf = (it) => {
    const out = it.live_stock === 'out', lp = it.live_price != null ? Number(it.live_price) : null, own = num(it.price);
    let was = null;
    if (lp != null) { if (it.live_was != null && Number(it.live_was) > lp) was = Number(it.live_was); else if (own != null && lp < own * 0.98) was = own; }
    return { out, cur: lp != null ? lp : own, was: out ? null : was };
  };
  const px = (it) => liveOf(it).cur;
  const BUCKETS = [
    ['all', 'Tous', () => true],
    ['res', 'Réservés', (i, taken) => taken.has(i.id)],
    ['fav', '♥ Priorités', (i) => prio(i) > 0],
    ['top', '♥♥♥ Indispensables', (i) => prio(i) === 3],
    ['u20', '< 20 €', (i) => px(i) != null && px(i) < 20],
    ['b20', '20–50 €', (i) => px(i) != null && px(i) >= 20 && px(i) < 50],
    ['b50', '50–100 €', (i) => px(i) != null && px(i) >= 50 && px(i) < 100],
    ['o100', '100 € et +', (i) => px(i) != null && px(i) >= 100],
    ['none', 'Sans prix', (i) => px(i) == null]
  ];
  const prio = (i) => (i.priority != null ? i.priority : i.favorite ? 3 : 0);
  const PRIO_LABEL = ['', 'J’aime bien', 'J’aimerais vraiment', 'Je ne peux pas vivre sans'];
  const PRIO_SHORT = ['', 'J’aime bien', 'Vraiment', 'Indispensable'];
  const hearts = (n) => ICONS.heart.repeat(n);
  const SORTS = { fav: 'Priorités d’abord', asc: 'Prix croissant', desc: 'Prix décroissant', new: 'Plus récents', broken: 'Liens à remplacer d’abord' };

  function sortItems(arr) {
    const byNew = (a, b) => (a.created_at < b.created_at ? 1 : -1);
    const price = (a, b, dir) => {
      const pa = px(a), pb = px(b);
      if (pa == null && pb == null) return byNew(a, b);
      if (pa == null) return 1;
      if (pb == null) return -1;
      return pa === pb ? byNew(a, b) : (pa - pb) * dir;
    };
    const out = [...arr];
    if (ui.sort === 'asc') return out.sort((a, b) => price(a, b, 1));
    if (ui.sort === 'desc') return out.sort((a, b) => price(a, b, -1));
    if (ui.sort === 'new') return out.sort(byNew);
    if (ui.sort === 'broken') return out.sort((a, b) => ((b.link_state === 'broken') - (a.link_state === 'broken')) || (prio(a) === prio(b) ? byNew(a, b) : prio(b) - prio(a)));
    return out.sort((a, b) => (prio(a) === prio(b) ? byNew(a, b) : prio(b) - prio(a)));
  }

  function itemCard(it, r, isOwner, canEdit, lot, sel) {
    const img = safeUrl(it.image_url) ? `<img class="pimg" src="${esc(it.image_url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ICONS.gift;
    const href = safeUrl(it.url);
    const lv = liveOf(it);
    const inFold = !!it.folder_id && !ui.folder && (cur?.folders || []).some((f) => f.id === it.folder_id);
    const selc = '';
    const inner = `<div class="pic ${selc ? 'hs' : ''}">${selc}${inFold ? `<span class="infold" title="Dans un dossier">${ICONS.folder}</span>` : ''}${img}${lv.out ? '<span class="soldout">Pas disponible pour le moment</span>' : ''}${lv.was != null ? '<span class="salebadge">Solde</span>' : ''}${lv.cur != null ? `<span class="pill">${eur(lv.cur)}${lv.was != null ? `<s>${eur(lv.was)}</s>` : ''}</span>` : ''}${isOwner && !prio(it) ? `<span class="fav-flag tap empty" role="button" tabindex="0" data-act="prio-menu" data-id="${it.id}" title="Ajouter une priorité">${ICONS.heart}</span>` : ''}${prio(it) ? (isOwner ? `<span class="fav-flag p${prio(it)} tap" role="button" tabindex="0" data-act="prio-menu" data-id="${it.id}" title="Changer la priorité">${hearts(prio(it))}</span>` : `<span class="fav-flag p${prio(it)}" title="${PRIO_LABEL[prio(it)]}">${hearts(prio(it))}</span>`) : ''}${href ? `<span class="ext">${ICONS.ext}</span>` : ''}</div>
      <div class="body">${(() => { const bits = [it.store, it.concert_place === 'fosse' ? 'Fosse' : it.concert_place === 'gradin' ? 'Gradin' : ''].filter(Boolean); const by = (cur?.editors || []).some((e) => e.status === 'accepted') && it.added_by && (it.added_by === me.id ? profile?.first_name : cur.names?.[it.added_by]) ? 'Ajouté par ' + (it.added_by === me.id ? profile.first_name : cur.names[it.added_by]) : ''; return (bits.length ? `<div class="meta">${bits.map(esc).join(' · ')}</div>` : '') + (by ? `<div class="meta by">${esc(by)}</div>` : ''); })()}<h3>${esc(it.title)}</h3>${canEdit && it.link_state === 'broken' ? `<button class="lftag" data-act="edit-item" data-id="${it.id}">Lien à remplacer</button>` : ''}${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}</div>`;
    const open = href ? `<a class="open" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<div class="open">${inner}</div>`;
    const potRow = (cur?.pots || []).find((p) => p.item_id === it.id);
    const potOpen = potRow?.state === 'open';
    const slot = (html) => html || '<span></span>';
    const coinB = `<button class="icon-btn" data-act="pot" data-id="${it.id}" aria-label="Proposer une cagnotte">${ICONS.coins}</button>`;
    const chatB = `<button class="icon-btn" data-act="thread" data-id="${it.id}" aria-label="Discuter de ce cadeau">${ICONS.chat}${cur?.unreadMsg?.has(it.id) ? '<b class="dot"></b>' : ''}</button>`;
    const menuB = canEdit ? `<button class="icon-btn" data-act="item-menu" data-id="${it.id}" aria-label="Plus d’options">${ICONS.more}</button>` : '';
    let top, icons;
    if (isOwner && cur?.secretRes) {
      top = r
        ? `<div class="rline"><span class="who">Réservé en secret · toi seul le vois</span><span class="rbtns"><button class="btn small" data-act="unreserve" data-id="${it.id}">Annuler</button></span></div>`
        : `<button class="btn small primary block" data-act="reserve" data-id="${it.id}">Je le prends en secret</button>`;
      icons = slot('') + slot('') + slot(menuB);
    } else if (isOwner) {
      top = '';
      icons = slot('') + slot('') + slot(menuB);
    } else if (!r && potOpen) {
      top = `<button class="btn small primary block" data-act="pot" data-id="${it.id}">Cagnotte en cours</button>`;
      icons = slot('') + slot(chatB) + slot(menuB);
    } else if (!r) {
      top = `<button class="btn small primary block" data-act="reserve" data-id="${it.id}">Je le prends</button>`;
      icons = slot(coinB) + slot(chatB) + slot(menuB);
    } else if (r.user_id === me.id) {
      top = `<div class="rline"><span class="who">Réservé par toi</span><span class="rbtns"><button class="btn small primary" data-act="gave" data-id="${it.id}">Offert</button><button class="btn small" data-act="unreserve" data-id="${it.id}">Annuler</button></span></div>`;
      icons = slot('') + slot(chatB) + slot(menuB);
    } else {
      top = `<div class="rline"><span class="who">${r.who?.first_name ? 'Réservé par ' + esc(r.who.first_name) : 'Réservé'}</span></div>`;
      icons = slot('') + slot(chatB) + slot(menuB);
    }
    const lotable = !!lot && !isOwner && !r && !potOpen;
    const selable = !!sel && canEdit;
    const foot = lotable
      ? `<button class="btn small block lotbtn" data-act="lot-toggle" data-id="${it.id}">Ajouter au lot</button>`
      : `${top}<div class="icons">${icons}</div>`;
    const cs = isOwner || (r && !potRow) || !potRow ? [] : (cur?.con || []).filter((c) => c.item_id === it.id);
    const got = cs.reduce((t, c) => t + Number(c.amount), 0), pr = px(it);
    const pot = !cs.length ? '' : potRow.state === 'closed'
      ? `<button class="pot done" data-act="pot" data-id="${it.id}"><small>Cagnotte clôturée · ${eur(got)} réunis${pr && got < pr ? `<br>Reste ${eur(pr - got)} à la charge de celui qui achète` : ''}</small></button>`
      : `<button class="pot" data-act="pot" data-id="${it.id}"><span class="bar"><i style="width:${Math.min(100, pr ? (got / pr) * 100 : 100)}%"></i></span><small>${eur(got)}${pr ? ' / ' + eur(pr) : ''} · cagnotte</small></button>`;
    const waiting = potOpen && !isOwner && potRow.by_user !== me.id && !(cur.myResp?.has(it.id)) && !(cur.con || []).some((c) => c.item_id === it.id && c.user_id === me.id);
    const wv = waiting ? `<button class="wpill on-card" data-act="pot" data-id="${it.id}">${WAVE}Demande de cagnotte : réponds</button>` : '';
    return `<article class="item ${!it.image_url && !it.url ? 'note' : ''} ${lv.out ? 'out' : lv.was != null ? 'sale' : ''} ${r && !isOwner ? 'taken' : ''} ${ui.hlItem === it.id ? 'bhl' : ''}" data-id="${it.id}" ${selable ? 'data-act="sel-toggle"' : ''} data-price="${lv.cur != null ? lv.cur : ''}">${open}${wv}${pot}<div class="foot">${foot}</div></article>`;
  }

  async function viewList(id, quiet) {
    const gen = ++renderGen;
    if (!quiet) shell({ title: '…', back: '#/' }).innerHTML = loading;
    try {
      const list = withGroups(await q(sb.from('lists').select(`*, owner:owner_id(first_name), subj:for_user_id(first_name), ${LG}`).eq('id', id).maybeSingle()))[0];
      if (gen !== renderGen) return;
      if (!list) { shell({ title: 'Liste', back: '#/' }).innerHTML = '<div class="card empty"><p>Cette liste n’existe pas, ou elle n’est pas partagée avec toi.</p></div>'; return; }
      let editors = [];
      try { editors = await q(sb.from('list_editors').select('user_id,status').eq('list_id', id)); } catch { editors = []; }
      const isCreator = list.owner_id === me.id;
      const canEdit = isCreator || editors.some((e) => e.user_id === me.id && e.status === 'accepted'); // créateur ou co-éditeur
      const isOwner = canEdit && !isFor(list); // la personne dont c'est la liste ne voit pas les réservations (liste pour un proche : on les voit)
      const items = await q(sb.from('items').select('*').eq('list_id', id).order('created_at', { ascending: false }));
      const secretRes = isOwner && editors.some((e) => e.status === 'accepted'); // liste à plusieurs : on peut réserver, et seul soi-même le voit
      let res = [];
      if ((!isOwner || secretRes) && items.length) res = await q(sb.from('reservations').select('item_id, user_id, who:user_id(first_name)').in('item_id', items.map((i) => i.id)));
      let con = [];
      if (!isOwner && items.length) con = await q(sb.from('contributions').select('item_id, user_id, amount, who:user_id(first_name)').in('item_id', items.map((i) => i.id))).catch(() => []);
      let myResp = new Set();
      if (!isOwner && items.length) { const ids = items.map((i) => i.id); const [d, pa] = await Promise.all([q(sb.from('pot_declines').select('item_id').eq('user_id', me.id).in('item_id', ids)).catch(() => []), q(sb.from('pot_partants').select('item_id').eq('user_id', me.id).in('item_id', ids)).catch(() => [])]); myResp = new Set([...d, ...pa].map((r) => r.item_id)); }
      let unreadMsg = new Set();
      if (!isOwner) unreadMsg = new Set((await q(sb.from('notifications').select('item_id').eq('list_id', id).eq('kind', 'msg').is('read_at', null)).catch(() => [])).map((r) => r.item_id));
      let pots = [];
      if (!isOwner && items.length) pots = await q(sb.from('pots').select('*').in('item_id', items.map((i) => i.id))).catch(() => []);
      const folders = await q(sb.from('folders').select('id, title, created_at').eq('list_id', id).order('created_at', { ascending: true })).catch(() => []);
      const names = {};
      const nameIds = [...new Set([...editors.map((e) => e.user_id), ...items.map((i) => i.added_by).filter(Boolean)])].filter((x) => x !== me.id);
      if (nameIds.length) { try { (await q(sb.from('profiles').select('id, first_name').in('id', nameIds))).forEach((r) => { names[r.id] = r.first_name; }); } catch { /* noms facultatifs */ } }
      if (gen !== renderGen) return;
      cur = { list, items, res, con, pots, myResp, unreadMsg, isOwner, canEdit, folders, isCreator, editors, names, secretRes };
      paintList();
      applyFocus(id);
    } catch (e) { fail(e); if (gen === renderGen) shell({ title: 'Liste', back: '#/' }).innerHTML = errBox; }
  }

  let focusReq = null;
  function matchQ(i, q) {
    const w = norm(q).split(/\s+/).filter(Boolean); if (!w.length) return true;
    const hay = norm([i.title, i.store, i.note].join(' '));
    return w.every((x) => hay.includes(x));
  }
  function applyFocus(listId) {
    const req = focusReq; if (!req || req.list !== listId || !cur) return;
    focusReq = null;
    try { history.replaceState(null, '', '#/list/' + listId); } catch { /* sans effet */ }
    const it = cur.items.find((i) => i.id === req.item); if (!it) return;
    ui.bucket = 'all'; ui.q = ''; ui.limit = 9999;
    paintList();
    const t = new Date(it.created_at).getTime();
    const only = ui.hlItem === it.id; // venu de la sélection du Budget : on n'éclaire que ce cadeau
    const ids = only ? [it.id] : cur.items.filter((i) => Math.abs(new Date(i.created_at).getTime() - t) < 10 * 60000).map((i) => i.id);
    let first = null;
    ids.forEach((x) => { const el = document.querySelector(`.item[data-id="${x}"]`); if (el) { if (!only) el.classList.add('fresh'); first = first || el; } });
    const main = document.querySelector(`.item[data-id="${it.id}"]`) || first;
    if (main) setTimeout(() => main.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
    setTimeout(() => document.querySelectorAll('.item.fresh').forEach((e) => e.classList.remove('fresh')), 6000);
  }
  function paintList() {
    if (!cur) return;
    const { list, items, res, isOwner, canEdit, isCreator } = cur;
    const flScroll = ui.limitFor === list.id ? (document.querySelector('.filters')?.scrollLeft || 0) : 0; // la rangée de filtres reste là où on l'a mise
    if (ui.limitFor !== list.id) { ui.limitFor = list.id; ui.limit = 30; ui.lot = null; ui.sel = null; }
    // Les dossiers sont de vraies pages : #/list/<id>/dossiers (les tuiles) et #/list/<id>/dossiers/<dossier> (son contenu, ses filtres)
    const fm = location.hash.match(/^#\/list\/[^/]+\/dossiers(?:\/([^/?#]+))?/);
    const folders = cur.folders || [], fold = fm && fm[1] ? folders.find((f) => f.id === fm[1]) || null : null, inF = new Set(folders.map((f) => f.id));
    if (fm && fm[1] && !fold) { location.replace('#/list/' + list.id + '/dossiers'); return; }
    ui.folder = fold ? fold.id : null;
    const base = '#/list/' + list.id;
    // Ce qu'on voit ici : la liste sans les cadeaux rangés en dossier, ou le contenu d'un dossier ; une recherche regarde partout.
    const fview = !!fm && !fold; // page « Dossiers » : seulement les tuiles
    const scoped = fold ? items.filter((i) => i.folder_id === fold.id) : items;
    const resBy = new Map(res.map((r) => [r.item_id, r]));
    const lotOn = !isOwner && !!ui.lot && ui.lot.listId === list.id;
    const selOn = canEdit && !!ui.sel && ui.sel.listId === list.id;
    if (selOn) { const have = new Set(items.map((i) => i.id)); ui.sel.ids = new Set([...ui.sel.ids].filter((id) => have.has(id))); }
    if (lotOn) { const free = new Set(items.filter((i) => !resBy.has(i.id) && !(cur.pots || []).some((p) => p.item_id === i.id && p.state === 'open')).map((i) => i.id)); ui.lot.ids = new Set([...ui.lot.ids].filter((id) => free.has(id))); }
    const topActs = fold ? (isCreator ? `<button class="icon-btn" data-act="fold-menu" data-id="${fold.id}" aria-label="Options du dossier">${ICONS.more}</button>` : '')
      : fview ? ''
      : (canEdit && !isFor(list) ? `<button class="icon-btn" data-act="share" aria-label="Partager la liste">${ICONS.users}</button>` : '') + (isCreator ? `<button class="icon-btn" data-act="edit-list" aria-label="Réglages">${ICONS.edit}</button>` : '');
    const v = shell({ title: fold ? fold.title : fview ? 'Dossiers' : list.title, back: fold ? base + '/dossiers' : fview ? base : '#/', actions: topActs });
    const taken = new Set([...resBy.keys(), ...(cur.pots || []).filter((p) => p.state === 'open').map((p) => p.item_id)]);
    const bucket = BUCKETS.find((b) => b[0] === ui.bucket) || BUCKETS[0];
    const shown = fview ? [] : sortItems(scoped.filter((i) => bucket[2](i, taken)).filter((i) => matchQ(i, ui.q))); // vue « Dossiers » : seulement les dossiers
    const chips = BUCKETS.map(([k, label, fn]) => ({ k, label, n: scoped.filter((i) => fn(i, taken)).length }))
      .filter((c) => c.k === 'all' || c.k === ui.bucket || c.n > 0)
      .map((c) => c.k === 'all'
        ? `<button class="chip ${ui.bucket === 'all' ? 'on' : ''}" data-act="chip" data-b="all">Tous · ${scoped.length}</button>`
        : `<button class="chip ${ui.bucket === c.k ? 'on' : ''}" data-act="chip" data-b="${c.k}">${c.label} · ${c.n}</button>`).join('');
    // Les dossiers ont leur propre pastille, sur une ligne à part ; dans la vue « Dossiers », pas de filtres de priorité ou de prix (ils reviennent dans un dossier).
    const foldRow = folders.length && !fold && !fview ? `<a class="foldlink" href="${base}/dossiers">${ICONS.folder}<span>Dossiers</span><small>${folders.length}</small><i aria-hidden="true">›</i></a>` : '';
        const sub = fold || fview ? '' : isOwner
      ? `${!isCreator || list.occasion ? `<div class="row">${!isCreator ? `<span class="badge">${ICONS.user}Liste de ${esc(list.owner?.first_name || '?')}</span>` : ''}${list.occasion ? `<small>${esc(list.occasion)}</small>` : ''}</div>` : ''}${(() => {
        const acc = (cur.editors || []).filter((e) => e.status === 'accepted'), pen = (cur.editors || []).filter((e) => e.status === 'pending');
        const nm = (id) => (id === me.id ? 'toi' : cur.names[id] || '…');
        if (!acc.length && !pen.length) return '';
        const who = [...(isCreator ? [] : [list.owner?.first_name || '?']), ...acc.map((e) => e.user_id).filter((x) => x !== me.id).map(nm)];
        return `<p class="hint">${who.length ? 'Liste à plusieurs : tu la remplis avec ' + esc(who.join(', ')) + '.' : ''}${pen.length ? ' Invitation en attente : ' + esc(pen.map((e) => nm(e.user_id)).join(', ')) + '.' : ''}</p>`;
      })()}`
      : `<div class="row"><span class="badge">${ICONS.user}${isFor(list) ? `Pour ${esc(forWho(list) || '?')}${canEdit ? '' : ' · par ' + esc(list.owner?.first_name || '?')}` : 'Liste de ' + esc(list.owner?.first_name || '?')}</span>${list.occasion ? `<small>${esc(list.occasion)}</small>` : ''}${isFor(list) ? '' : `<button class="btn small fiche-btn" data-act="fiche">${ICONS.card} Voir sa fiche</button>`}</div>${isFor(list) ? `<p class="hint">${list.for_user_id ? `${esc(list.subj?.first_name || 'La personne')} ne voit pas cette liste. Les réservations sont visibles par tous les invités.` : `Liste pour ${esc(list.for_name)}, qui n’a pas de compte. ${list.visibility === 'private' ? 'Toi seul(e) la vois et tes réservations comptent dans ton budget.' : 'Les réservations sont visibles par tous ceux qui voient la liste : ne la partage pas avec ' + esc(list.for_name) + '.'}`}</p>` : ''}${(() => {
        const taken = res.filter((r) => r.user_id === me.id).map((r) => items.find((i) => i.id === r.item_id)).filter(Boolean);
        if (!taken.length) return '';
        const total = taken.reduce((s, i) => s + (px(i) || 0), 0);
        const noPrice = taken.filter((i) => px(i) == null).length;
        return `<p class="hint">Ton budget sur cette liste : <b>${eur(total)}</b> pour ${taken.length} cadeau${taken.length > 1 ? 'x' : ''} réservé${taken.length > 1 ? 's' : ''}${noPrice ? ` (${noPrice} sans prix)` : ''}.</p>`;
      })()}`;
    const lfProp = canEdit && !fold && !fview && !selOn ? items.filter((i) => i.link_state === 'proposal' && i.link_fix) : [];
    const lfBroke = canEdit && !fold && !fview && !selOn ? items.filter((i) => i.link_state === 'broken').length : 0;
    const lfBar = lfProp.length || lfBroke ? `<div class="lfbar">${lfProp.length ? `<p><b>${lfProp.length} lien${lfProp.length > 1 ? 's' : ''} Youpili</b> ${lfProp.length > 1 ? 'peuvent' : 'peut'} être remplacé${lfProp.length > 1 ? 's' : ''} par ${lfProp.length > 1 ? 'ceux' : 'celui'} de la boutique. Le produit reste le même.</p><button class="btn small primary" data-act="linkfix-apply">Remplacer</button>` : ''}${lfBroke ? `<p class="lfbroke">${lfBroke} cadeau${lfBroke > 1 ? 'x ont' : ' a'} un lien qui ne marche plus : cherche « Lien à remplacer » sur les cartes.</p>` : ''}</div>` : '';
    v.innerHTML = `${ui.fromBudget ? `<a class="bback" href="#/budget">${ICONS.wallet}<span>← Retour à ma sélection</span></a>` : ''}${sub}${lfBar}
      ${items.length > 1 && !fview ? `<label class="searchbar">${ICONS.search}<input id="itemSearch" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Rechercher un cadeau…" aria-label="Rechercher un cadeau" value="${esc(ui.q || '')}"></label>` : ''}
      ${items.length && !fview ? `${foldRow}<div class="filters">${chips}</div>
      <div class="sortbar">${!isOwner && !lotOn ? '<button class="btn small" data-act="lot-start" style="margin-right:auto">Composer un lot</button>' : ''}<select id="sortSel" aria-label="Trier">${Object.entries(SORTS).filter(([k]) => k !== 'broken' || ui.sort === 'broken' || (canEdit && items.some((i) => i.link_state === 'broken'))).map(([k, l]) => `<option value="${k}" ${ui.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
      ${shown.length || fview && folders.length ? `<div class="items">${fview ? folders.map((f) => foldTile(f, items, resBy, isOwner)).join('') : ''}${shown.slice(0, ui.limit).map((it) => itemCard(it, resBy.get(it.id), isOwner, canEdit, lotOn, selOn)).join('')}</div>${shown.length > ui.limit ? `<button class="btn block" data-act="more-items" style="margin:12px 0">Voir plus (${shown.length - ui.limit} autres)</button>` : ''}`
        : `<div class="card empty">${ICONS.gift}<p>${fview ? 'Aucun dossier pour l’instant.<br>Dans la liste, ouvre le « … » d’un cadeau, choisis « Sélectionner », coche-en plusieurs, puis « Dossier… ».' : fold ? 'Ce dossier est vide. Dans la liste, ouvre le « … » d’un cadeau, choisis « Sélectionner », coche des cadeaux puis « Dossier… ».' : items.length ? (ui.q ? 'Aucun cadeau ne correspond à « ' + esc(ui.q) + ' ».' : 'Aucun cadeau dans cette catégorie.') : canEdit ? 'Aucun cadeau pour l’instant.<br>Appuie sur + et colle un lien : l’image se remplit toute seule.' : 'Cette liste est vide pour l’instant.'}</p></div>`}
      ${canEdit && !lotOn && !selOn ? `<button class="fab add" data-act="add-menu" aria-label="Ajouter : photo, lien ou note">${ICONS.plus}<span>Ajouter</span></button>` : ''}
      ${selOn ? `<div class="lotbar" id="selbar"><div class="lt"><b id="selN"></b></div><div class="lr"><span style="margin-right:auto"></span><button class="btn small" data-act="sel-stop">Quitter</button>${isCreator ? '<button class="btn small" id="selFold" data-act="fold-pick">Dossier…</button>' : ''}<button class="btn small primary" id="selGo" data-act="sel-move">Déplacer…</button></div></div>` : ''}
      ${lotOn ? `<div class="lotbar" id="lotbar"><div class="lt"><b id="lotN"></b><span id="lotLeft"></span></div>
        <div class="lr"><label>Budget <input id="lotBudget" type="number" inputmode="decimal" min="0" step="5" value="${ui.lot.budget != null ? esc(ui.lot.budget) : ''}" placeholder="—"> €</label><button class="btn small" data-act="lot-stop">Quitter</button><button class="btn small primary" id="lotGo" data-act="lot-go">Je prends ce lot</button></div></div>` : ''}`;
    if (ui.openAdd) { const pre = ui.openAdd; ui.openAdd = null; if (canEdit) setTimeout(() => openItemForm(null, pre), 200); }
    if (ui.openEdit) { const ne = cur.items.find((i) => i.id === ui.openEdit); ui.openEdit = null; if (ne && canEdit) setTimeout(() => openItemForm(ne), 200); }
    if (flScroll) { const fl = v.querySelector('.filters'); if (fl) fl.scrollLeft = flScroll; }
    if (lotOn) lotSync();
    if (selOn) selSync();
  }

  /* ---- Dossiers : on range des cadeaux d'une même liste (parfums, PC…) sous une tuile avec les images empilées ---- */
  function foldTile(f, items, resBy, isOwner) {
    const inside = items.filter((i) => i.folder_id === f.id);
    const rank = (i) => (prio(i) || 0);
    const top = [...inside].sort((a, b) => rank(b) - rank(a)).slice(0, 3);
    const img = (i, k) => safeUrl(i.image_url) ? `<span class="fimg f${k}"><img src="${esc(i.image_url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>` : `<span class="fimg f${k} fnone">${ICONS.gift}</span>`;
    const stack = top.length ? top.map(img).reverse().join('') : `<span class="fempty">${ICONS.gift}</span>`;
    const taken = !isOwner ? inside.filter((i) => resBy.has(i.id)).length : 0;
    return `<button class="item fold" data-act="fold-open" data-id="${f.id}" aria-label="Dossier ${esc(f.title)}"><div class="fpic"><div class="fback"></div>${stack}</div><div class="fbody"><strong>${esc(f.title)}</strong><small>${inside.length} cadeau${inside.length > 1 ? 'x' : ''}${!isOwner && inside.length ? ` · ${taken}/${inside.length} pris` : ''}</small></div></button>`;
  }
  function foldHead(f, canEdit) {
    return `<div class="fhead"><button class="btn small" data-act="fold-close">‹ Dossiers</button><strong>${esc(f.title)}</strong>${canEdit ? `<button class="icon-btn" data-act="fold-menu" data-id="${f.id}" aria-label="Options du dossier">${ICONS.more}</button>` : ''}</div>`;
  }
  /* Choix facultatif d'un dossier (ou création d'un nouveau) dans les formulaires d'ajout */
  const folderPickHtml = (folders, current) => `<label>Dossier (facultatif)<select name="folder"><option value="">Aucun dossier</option>${(folders || []).map((f) => `<option value="${f.id}" ${f.id === current ? 'selected' : ''}>${esc(f.title)}</option>`).join('')}<option value="__new">+ Nouveau dossier…</option></select></label><input name="folderNew" class="fnew" maxlength="60" placeholder="Nom du nouveau dossier" hidden>`;
  function folderPickBind(root) {
    const sel = root.querySelector('select[name=folder]'), inp = root.querySelector('input[name=folderNew]');
    if (!sel || !inp) return;
    sel.addEventListener('change', () => { inp.hidden = sel.value !== '__new'; if (!inp.hidden) inp.focus(); });
  }
  async function folderPickResolve(root, listId) {
    const sel = root.querySelector('select[name=folder]'), inp = root.querySelector('input[name=folderNew]');
    if (!sel || !sel.value) return null;
    if (sel.value !== '__new') return sel.value;
    const name = (inp?.value || '').trim();
    if (!name) return null;
    const f = await q(sb.from('folders').insert({ list_id: listId, title: name }).select('id, title, created_at').single());
    if (cur?.list?.id === listId) cur.folders = [...(cur.folders || []), f];
    return f.id;
  }
  async function foldCreate(name, ids, el) {
    if (!ids.length) return;
    busy(el);
    try {
      const f = await q(sb.from('folders').insert({ list_id: cur.list.id, title: name }).select('id, title, created_at').single());
      await q(sb.from('items').update({ folder_id: f.id }).in('id', ids));
      cur.folders = [...(cur.folders || []), f];
      cur.items.forEach((i) => { if (ids.includes(i.id)) i.folder_id = f.id; });
      ui.sel = null; closeModal(); toast(`Dossier « ${name.length > 18 ? name.slice(0, 17) + '…' : name} » créé`); paintList();
    } catch (e) { idle(el); fail(e); }
  }
  async function foldMove(ids, folderId, el) {
    if (!ids.length) return;
    busy(el);
    try {
      await q(sb.from('items').update({ folder_id: folderId }).in('id', ids));
      cur.items.forEach((i) => { if (ids.includes(i.id)) i.folder_id = folderId; });
      ui.sel = null; closeModal(); toast(folderId ? 'Rangé dans le dossier' : 'Sorti du dossier'); paintList();
    } catch (e) { idle(el); fail(e); }
  }

  /* Sélection : on coche des cadeaux de sa liste pour les déplacer dans une autre liste */
  function selSync() {
    const S = ui.sel;
    if (!S) return;
    $$('.item[data-id]').forEach((a) => {
      const on = S.ids.has(a.dataset.id), bt = $('.lotbtn', a);
      a.classList.toggle('inlot', on);
      const sc = $('.selc', a); if (sc) sc.classList.toggle('on', on);
      if (bt) { bt.classList.toggle('primary', on); bt.textContent = on ? 'Sélectionné ✓' : 'Sélectionner'; }
    });
    const n = S.ids.size;
    const nEl = $('#selN'), go = $('#selGo');
    if (nEl) nEl.textContent = n ? `${n} cadeau${n > 1 ? 'x' : ''} sélectionné${n > 1 ? 's' : ''}` : 'Coche les cadeaux à déplacer';
    if (go) go.disabled = !n;
    const fb = $('#selFold'); if (fb) fb.disabled = !n;
  }
  const VIS_RANK = { private: 0, restricted: 1, group: 2 };
  async function movePick(ids) {
    const here = cur.list;
    let lists;
    try { lists = (await q(sb.from('lists').select('id,title,visibility,for_user_id,for_name,occasion').eq('owner_id', me.id).order('created_at', { ascending: false }))).filter((l) => l.id !== here.id); }
    catch (e) { return fail(e); }
    if (!lists.length) return toast('Tu n’as pas d’autre liste : crées-en une d’abord.');
    const lab = (l) => (l.visibility === 'private' ? 'Privée' : l.visibility === 'group' ? 'Groupe' : 'Personnes choisies');
    const body = openModal(`Déplacer ${ids.length > 1 ? ids.length + ' cadeaux' : 'ce cadeau'} vers…`, lists.map((l) => `<button class="btn block" style="margin-top:8px;text-align:left" data-act="move-go" data-to="${l.id}">${esc(l.title)} <small style="opacity:.7">· ${lab(l)}${forWho(l) ? ' · pour ' + esc(forWho(l)) : ''}</small></button>`).join(''));
    body.dataset.ids = ids.join(',');
    body.__lists = lists;
  }

  /* Lot : on coche plusieurs cadeaux pour rester dans un montant, puis on les réserve d'un coup */
  const lotBudget0 = () => {
    const l = cur.list;
    try { const sv = localStorage.getItem('lot:' + l.id); if (sv != null && sv !== '') return Number(sv); } catch (e) { /* pas de stockage */ }
    const c = bud.cfg.sets?.[bud.cfg.key]?.people?.[pKey(l)];
    return c && c.on ? Number(c.max) : null;
  };
  function lotSync() {
    const L = ui.lot;
    if (!L || !cur) return;
    const by = new Map(cur.items.map((i) => [i.id, i]));
    let total = 0, noPrice = 0;
    L.ids.forEach((id) => { const p = num(by.get(id)?.price); if (p == null) noPrice++; else total += p; });
    const b = L.budget, left = b != null ? b - total : null;
    $$('.item[data-id]').forEach((a) => {
      const inl = L.ids.has(a.dataset.id), pr = a.dataset.price === '' ? null : Number(a.dataset.price);
      const costly = !inl && left != null && pr != null && pr > left + 1e-9;
      a.classList.toggle('inlot', inl);
      a.classList.toggle('costly', costly);
      const bt = $('.lotbtn', a);
      if (bt) { bt.disabled = costly; bt.classList.toggle('primary', inl); bt.textContent = inl ? 'Dans le lot ✓' : costly ? 'Trop cher pour le reste' : 'Ajouter au lot'; }
    });
    const n = L.ids.size;
    const nEl = $('#lotN'), lEl = $('#lotLeft'), go = $('#lotGo');
    if (!nEl) return;
    nEl.textContent = `${n} cadeau${n > 1 ? 'x' : ''} · ${eur(total)}${b != null ? ' sur ' + eur(b) : ''}`;
    lEl.textContent = (left != null ? (left < 0 ? `Dépasse de ${eur(-left)}` : `Reste ${eur(left)}`) : '') + (noPrice ? `${left != null ? ' · ' : ''}${noPrice} sans prix` : '');
    lEl.classList.toggle('over', left != null && left < 0);
    go.disabled = !n;
  }

  function openItemForm(item, pre) {
    const listId = cur.list.id;
    const st = { image: item?.image_url || '', file: null };
    const CO = cur.list.kind === 'concerts';
    const place0 = item?.concert_place || '';
    const body = openModal(CO ? (item ? 'Modifier le concert' : 'Ajouter un concert') : item ? 'Modifier le cadeau' : 'Ajouter un cadeau', `
      <form id="itemForm">
        <label>${CO ? 'Lien du concert (billetterie)' : 'Lien du produit'}<input name="url" type="url" inputmode="url" placeholder="Colle l’adresse de la page ici" value="${esc(item?.url || pre?.url || '')}"></label>
        <p class="spinner" id="metaState"></p>
        <div class="preview" id="pv"></div>
        <div class="btn-row">
          <button type="button" class="btn small" id="pickPhoto">${ICONS.camera} Photo</button>
          <button type="button" class="btn small" id="noImage">Retirer l’image</button>
          <input type="file" id="photoIn" accept="image/*" hidden>
        </div>
        <label>${CO ? 'Groupe ou événement' : 'Nom du cadeau'}<input name="title" required maxlength="160" value="${esc(item?.title || (pre?.url ? '' : pre?.title) || '')}"></label>
        <div class="two">
          <label>${CO ? 'Prix de la place (€)' : 'Prix (€)'}<input name="price" inputmode="decimal" placeholder="25" value="${item?.price ?? ''}"></label>
          <label>${CO ? 'Ville' : 'Magasin'}<input name="store" ${CO ? 'placeholder="Lyon, Nantes…"' : ''} value="${esc(item?.store || '')}"></label>
        </div>
        ${CO ? `<div class="prio-pick"><small>Placement</small><input type="hidden" name="place" value="${esc(place0)}">${[['', 'Peu importe'], ['fosse', 'Fosse'], ['gradin', 'Gradin']].map(([v, l]) => `<button type="button" class="chip ${place0 === v ? 'on' : ''}" data-pl="${v}">${l}</button>`).join('')}</div>` : ''}
        <div class="prio-pick"><small>Priorité</small><input type="hidden" name="priority" value="${item ? prio(item) : 0}">${[0, 1, 2, 3].map((n) => `<button type="button" class="chip ${(item ? prio(item) : 0) === n ? 'on' : ''}" data-pp="${n}">${n ? hearts(n) : 'Aucune'}</button>`).join('')}</div>
        ${folderPickHtml(cur.folders, item?.folder_id)}
        <label>Note (taille, couleur…)<textarea name="note">${esc(item?.note || '')}</textarea></label>
        <p class="spinner" id="sizeState"></p>
        <label>Adresse de l’image<input name="image" type="url" placeholder="Remplie automatiquement" value="${esc(item?.image_url || '')}"></label>
        <button class="btn primary block" type="submit">Enregistrer</button>
      </form>`);
    body.querySelectorAll('[data-pl]').forEach((b) => { b.onclick = () => { body.querySelector('input[name=place]').value = b.dataset.pl; body.querySelectorAll('[data-pl]').forEach((x) => x.classList.toggle('on', x === b)); }; });
    body.querySelectorAll('[data-pp]').forEach((b) => { b.onclick = () => { body.querySelector('input[name=priority]').value = b.dataset.pp; body.querySelectorAll('[data-pp]').forEach((x) => x.classList.toggle('on', x === b)); }; });
    const f = $('#itemForm', body), pv = $('#pv', body), ms = $('#metaState', body), file = $('#photoIn', body);
    folderPickBind(f);
    let autoNote = '';
    const trySize = () => {
      const h = sizeHint(f.elements.title.value);
      const cur = f.elements.note.value.trim();
      const ss = $('#sizeState', body);
      if (!h) { if (cur && cur === autoNote) { f.elements.note.value = ''; autoNote = ''; } ss.textContent = ''; return; }
      if (!cur || cur === autoNote) { autoNote = 'Taille : ' + h; f.elements.note.value = autoNote; ss.textContent = 'Taille ajoutée depuis ton profil ✓ (modifiable)'; }
    };
    ensureSizes().then(trySize); // le profil peut arriver après la saisie du titre
    f.elements.title.addEventListener('input', trySize);
    f.elements.title.addEventListener('change', trySize);
    const drawPv = (src) => { pv.innerHTML = safeUrl(src) || (src || '').startsWith('blob:') ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : 'Pas d’image'; };
    drawPv(st.image);
    let last = item?.url || '';
    const doMeta = async () => {
      const u = normUrl(f.elements.url.value);
      if (!u || u === last) return;
      last = u; ms.innerHTML = SPIN + ' Recherche de l’image, du nom et du prix…';
      const hadImg = !!(st.image || st.file);
      if (!hadImg) pv.innerHTML = SPIN_BIG;
      try {
        let m = await fetchMeta(u);
        if (CO) { // billetteries : la page lue est souvent un écran anti-robot (mauvais logo, nom de site) → on ne garde que ce qui est fiable
          const real = !!m.title && /\s/.test(m.title.trim());
          if (!real) {
            const slug = (() => { try { return decodeURIComponent(new URL(u).pathname.split('/').filter(Boolean).pop() || ''); } catch { return ''; } })().replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[-_]+/g, ' ').replace(/\b\d{5,}\b/g, '').trim();
            m = { title: slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : '', store: null, image: null, price: m.price };
          } else m = { ...m, store: null };
        }
        if (!f.elements.title.value.trim() && m.title) { f.elements.title.value = m.title.slice(0, 160); trySize(); } // le titre trouvé par le lien déclenche aussi la taille
        if (!f.elements.store.value.trim() && m.store) f.elements.store.value = m.store;
        if (!f.elements.price.value.trim() && m.price != null) f.elements.price.value = String(m.price).replace('.', ',');
        if (!st.image && !st.file && m.image) { st.image = m.image; f.elements.image.value = m.image; drawPv(m.image); }
        ms.textContent = m.image ? 'Image trouvée ✓' + (m.price != null ? ' · Prix trouvé ✓' : '') : (m.price != null ? 'Prix trouvé ✓ · pas d’image sur cette page : ajoute une photo.' : 'Pas d’image sur cette page : ajoute une photo.');
      } catch (_) { ms.textContent = 'Le site ne se laisse pas lire (ou quota atteint) : ajoute une photo ou l’adresse de l’image.'; if (!f.elements.title.value.trim() && pre?.title) { f.elements.title.value = pre.title.slice(0, 160); trySize(); } }
      if (!st.image && !st.file) drawPv('');
    };
    if (pre?.url) doMeta(); // lien venu de « Partager » : on lit la page tout de suite
    f.elements.url.addEventListener('change', doMeta);
    f.elements.url.addEventListener('paste', () => setTimeout(doMeta, 60));
    f.elements.image.addEventListener('input', () => { st.image = f.elements.image.value.trim(); st.file = null; drawPv(st.image); });
    $('#pickPhoto', body).onclick = () => file.click();
    file.onchange = () => { if (file.files[0]) { st.file = file.files[0]; drawPv(URL.createObjectURL(st.file)); } };
    $('#noImage', body).onclick = () => { st.image = ''; st.file = null; f.elements.image.value = ''; drawPv(''); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('button[type=submit]', f); busy(btn);
      try {
        let image = safeUrl(st.image) || null;
        if (st.file) image = await uploadPhoto(st.file);
        if (!item && !(await confirmDup(f.elements.title.value, normUrl(f.elements.url.value)))) { btn.disabled = false; return; }
        const row = {
          title: f.elements.title.value.trim(), url: normUrl(f.elements.url.value), image_url: image,
          price: parsePrice(f.elements.price.value), store: f.elements.store.value.trim() || null, note: f.elements.note.value.trim() || null,
          category: item?.category ?? null,
          ...(CO ? { concert_place: f.elements.place.value || null } : {}),
          folder_id: await folderPickResolve(f, listId),
          priority: Number(f.elements.priority.value) || 0,
          favorite: (Number(f.elements.priority.value) || 0) > 0
        };
        if (item) await q(sb.from('items').update(row).eq('id', item.id));
        else { await q(sb.from('items').insert({ ...row, list_id: listId })); if (pre) { ui.bucket = 'all'; ui.sort = 'new'; ui.q = ''; toast('Ajouté 🎁'); } }
        closeModal(); refresh();
      } catch (err) { fail(err); btn.disabled = false; }
    };
  }

  async function openListForm(list) {
    const groups = (await q(sb.from('group_members').select('group:group_id(id,name)').eq('user_id', me.id))).map((r) => gnObj(r.group)).filter(Boolean);
    const gset = new Set(list ? (await q(sb.from('list_groups').select('group_id').eq('list_id', list.id))).map((r) => r.group_id) : []);
    const people = new Map();
    if (groups.length) (await q(sb.from('group_members').select('user_id, p:user_id(first_name)').in('group_id', groups.map((g) => g.id)).neq('user_id', me.id))).forEach((m) => people.set(m.user_id, m.p?.first_name || '?'));
    let viewers = new Set();
    if (list) viewers = new Set((await q(sb.from('list_viewers').select('user_id').eq('list_id', list.id))).map((r) => r.user_id));
    const vis0 = list?.visibility || 'private';
    const body = openModal(list ? 'Réglages de la liste' : 'Nouvelle liste', `
      <form id="listForm">
        <label>Nom de la liste<input name="title" required maxlength="80" placeholder="Noël 2026, Anniversaire…" value="${esc(list?.title || '')}"></label>
        <label>Occasion (facultatif)<input name="occasion" maxlength="80" value="${esc(list?.occasion || '')}"></label>
        <label>Pour qui ?
          <select name="for_user">
            <option value="">Pour moi (mes souhaits)</option>
            ${[...people].map(([id, n]) => `<option value="${id}" ${list?.for_user_id === id ? 'selected' : ''}>Pour ${esc(n)} (ne la voit pas)</option>`).join('')}
            <option value="__name" ${list?.for_name ? 'selected' : ''}>Pour un proche sans compte (Papa, un ami…)</option>
          </select></label>
        <label id="nameWrap" style="display:none">Son prénom<input name="for_name" maxlength="60" placeholder="Papa" value="${esc(list?.for_name || '')}"></label>
        <label>Qui peut la voir ?
          <select name="visibility">
            <option value="private" ${vis0 === 'private' ? 'selected' : ''}>Privée : juste moi</option>
            <option value="group" ${vis0 === 'group' ? 'selected' : ''}>Visible dans un ou plusieurs groupes</option>
            <option value="restricted" ${vis0 === 'restricted' ? 'selected' : ''}>Seulement les personnes que je choisis</option>
          </select></label>
        <label class="check"><input type="checkbox" name="pinned" ${list?.pinned ? 'checked' : ''}> Épingler en grande tuile sur l’accueil</label>
        <div id="grpWrap" class="checks"><span class="section-title">Visible dans</span>${groups.length ? groups.map((g) => `<label class="check"><input type="checkbox" name="g" value="${g.id}" ${gset.has(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('') : '<p class="hint">Crée d’abord un groupe dans l’onglet Groupes.</p>'}</div>
        <div id="viewersWrap"></div>
        <button class="btn primary block" type="submit">Enregistrer</button>
        ${list ? '<button type="button" class="btn danger block" data-act="del-list">Supprimer la liste</button>' : ''}
      </form>`);
    const f = $('#listForm', body), gw = $('#grpWrap', body), vw = $('#viewersWrap', body);
    const sync = () => {
      $('#nameWrap', body).style.display = f.elements.for_user.value === '__name' ? '' : 'none';
      const vis = f.elements.visibility.value;
      gw.style.display = vis === 'group' ? '' : 'none';
      if (vis !== 'restricted') { vw.innerHTML = ''; return; }
      const sel = new Set($$('input[name=g]:checked', body).map((i) => i.value));
      const pool = [...people].filter(([id]) => true);
      vw.innerHTML = `<div class="checks"><span class="section-title">Qui peut la voir ?</span>${pool.map(([id, n]) => `<label class="check"><input type="checkbox" value="${id}" ${viewers.has(id) ? 'checked' : ''}> ${esc(n)}</label>`).join('') || '<p class="hint">Rejoins un groupe pour pouvoir choisir des personnes.</p>'}</div>`;
    };
    vw.addEventListener('change', (e) => { if (e.target.type === 'checkbox') e.target.checked ? viewers.add(e.target.value) : viewers.delete(e.target.value); });
    f.elements.visibility.onchange = sync;
    f.elements.for_user.onchange = sync;
    sync();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const vis = f.elements.visibility.value;
      const gids = vis === 'group' ? $$('input[name=g]:checked', body).map((i) => i.value) : [];
      if (vis === 'group' && !gids.length) return toast('Coche au moins un groupe.');
      const fu = f.elements.for_user.value, fname = f.elements.for_name.value.trim();
      if (fu === '__name' && !fname) return toast('Écris son prénom.');
      const btn = $('button[type=submit]', f); busy(btn);
      try {
        const row = { title: f.elements.title.value.trim(), occasion: f.elements.occasion.value.trim() || null, visibility: vis, group_id: gids[0] || null, for_user_id: fu && fu !== '__name' ? fu : null, for_name: fu === '__name' ? fname : null, pinned: f.elements.pinned.checked };
        if (!list && f.elements.kind) row.kind = f.elements.kind.value;
        let id = list?.id;
        if (list) await q(sb.from('lists').update(row).eq('id', id));
        else id = (await q(sb.from('lists').insert({ ...row, owner_id: me.id }).select('id').single())).id;
        await q(sb.from('list_groups').delete().eq('list_id', id));
        if (gids.length) await q(sb.from('list_groups').insert(gids.map((g) => ({ list_id: id, group_id: g }))));
        await q(sb.from('list_viewers').delete().eq('list_id', id));
        if (vis === 'restricted') {
          const ids = $$('#viewersWrap input:checked', body).map((i) => i.value);
          if (ids.length) await q(sb.from('list_viewers').insert(ids.map((u) => ({ list_id: id, user_id: u }))));
        }
        closeModal();
        if (list) refresh(); else location.hash = '#/list/' + id;
      } catch (err) { fail(err); btn.disabled = false; }
    };
  }

  /* ------------------------------------------------------------ groupes */
  async function viewGroups(quiet) {
    const gen = ++renderGen;
    const v = shell({ title: 'Groupes', tab: 'groups', actions: `<button class="icon-btn" data-act="new-group" aria-label="Créer un groupe">${ICONS.plus}</button>` });
    if (!quiet) v.innerHTML = loading;
    try {
      const [rows, invites] = await Promise.all([q(sb.from('group_members').select('group:group_id(id,name,owner_id)').eq('user_id', me.id)), q(sb.rpc('my_invites')).catch(() => []), loadAliases()]);
      if (gen !== renderGen) return;
      const groups = rows.map((r) => gnObj(r.group)).filter((g) => g && !goneIds.has(g.id));
      v.innerHTML = `
        ${invites.map((i) => `<div class="card invite"><strong>${esc(i.inviter_name)} t’invite à rejoindre « ${esc(i.group_name)} »</strong><small>Tu verras les listes partagées dans ce groupe, et les membres verront les tiennes si tu les partages.</small><div class="btn-row"><button class="btn primary" data-act="inv-yes" data-id="${i.id}">Accepter</button><button class="btn" data-act="inv-no" data-id="${i.id}">Refuser</button></div></div>`).join('')}
        ${groups.length ? groups.map((g) => `<a class="card list-card" href="#/group/${g.id}"><div class="ic">${ICONS.users}</div><div class="grow"><strong>${esc(g.name)}</strong><small>${g.owner_id === me.id ? 'Tu l’as créé' : 'Membre'}${aliasMap[g.id] ? ' · ton surnom' : ''}</small></div></a>`).join('')
          : `<div class="card empty">${ICONS.users}<p>Tu n’as pas encore de groupe.<br>Crée « Famille de maman », « Amis »… ou rejoins-en un avec un code.</p></div>`}
        <div class="btn-row"><button class="btn primary" data-act="new-group">${ICONS.plus} Créer un groupe</button><button class="btn" data-act="join-group">Rejoindre avec un code</button></div>`;
    } catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }

  async function viewGroup(id, quiet) {
    const gen = ++renderGen;
    if (!quiet) shell({ title: '…', back: '#/groups', tab: 'groups' }).innerHTML = loading;
    try {
      const grp = await q(sb.from('groups').select('*').eq('id', id).maybeSingle());
      if (gen !== renderGen) return;
      if (!grp) { shell({ title: 'Groupe', back: '#/groups', tab: 'groups' }).innerHTML = '<div class="card empty"><p>Groupe introuvable.</p></div>'; return; }
      const yr = new Date().getFullYear();
      const [, mem, lists, gevs, santa] = await Promise.all([
        loadAliases(),
        q(sb.from('group_members').select('user_id, share_details, p:user_id(first_name, avatar_url, birthday)').eq('group_id', id)),
        q(sb.from('list_groups').select('list_id').eq('group_id', id)).then((r) => (r.length ? q(sb.from('lists').select(`*, items(count), owner:owner_id(first_name), subj:for_user_id(first_name), ${LG}`).in('id', r.map((x) => x.list_id)).order('created_at', { ascending: false })).then(withGroups) : [])),
        q(sb.from('events').select('id, title, event_date, created_by').eq('group_id', id).order('event_date')).catch(() => []),
        q(sb.from('secret_santa').select('receiver_id, r:receiver_id(first_name)').eq('group_id', id).eq('year', yr).maybeSingle()).catch(() => null)
      ]);
      const shared = mem.filter((m) => m.share_details).map((m) => m.user_id);
      const det = shared.length ? await q(sb.from('profile_details').select('*').in('user_id', shared)) : [];
      if (gen !== renderGen) return;
      const mine = mem.find((m) => m.user_id === me.id);
      const pendInv = await sb.rpc('group_invites_pending', { p_group: id }).then((r) => r.data || [], () => []);
      const link = `${location.origin}${location.pathname}#/join/${grp.invite_code}`;
      const labels = { measurements: 'Tailles', shoe_size: 'Pointure', tastes: 'Goûts', hobbies: 'Hobbies', allergies: 'Allergies', dislikes: 'À éviter' };
      const memberHtml = (m) => {
        const d = det.find((x) => x.user_id === m.user_id);
        const lines = d ? Object.keys(labels).filter((k) => d[k]).map((k) => `<div><b>${labels[k]} :</b> ${esc(d[k])}</div>`).join('') : '';
        return `<div class="card"><div class="row">${avatarHtml(m.p)}<div class="grow"><strong>${esc(m.p?.first_name || '?')}${m.user_id === me.id ? ' (toi)' : ''}</strong>${m.p?.birthday ? `<br><small>Anniversaire : ${fmtDay(m.p.birthday)}</small>` : ''}</div></div>${lines ? `<details><summary>Voir sa fiche</summary><div class="member-details">${lines}</div></details>` : ''}</div>`;
      };
      const v = shell({ title: gn(grp.id, grp.name), back: '#/groups', tab: 'groups', actions: `<button class="icon-btn" data-act="rename-group" aria-label="Renommer le groupe pour moi">${ICONS.edit}</button>` });
      v.innerHTML = `
        <details class="drawer grpd" data-gd="inv" ${ui.gd?.inv ? 'open' : ''}><summary><span>Inviter quelqu’un</span>${pendInv.length ? `<em>${pendInv.length}</em>` : ''}</summary><div class="dbody"><div style="display:grid;gap:10px">
          <button class="btn primary block" data-act="group-invite" data-gid="${grp.id}">Inviter quelqu’un de l’appli</button>
          ${pendInv.length ? `<small>Invitation${pendInv.length > 1 ? 's' : ''} en attente : ${pendInv.map((p) => esc(p.first_name)).join(', ')}</small>` : ''}
          <div class="rrow"><span class="grow">Code d’invitation<br><small>À taper dans Groupes → « Rejoindre avec un code »</small></span><b class="codebig">${esc(grp.invite_code)}</b><button class="icon-btn" data-act="copy-link" data-link="${esc(grp.invite_code)}" data-msg="Code copié" aria-label="Copier le code">${ICONS.copy}</button></div>
          <small>Ou envoie ce lien : la personne crée son profil puis rejoint le groupe.</small>
          <div class="invite"><input readonly value="${esc(link)}" onfocus="this.select()"><button class="icon-btn" data-act="copy-link" data-link="${esc(link)}" aria-label="Copier">${ICONS.copy}</button><button class="icon-btn" data-act="share-link" data-link="${esc(link)}" data-name="${esc(grp.name)}" aria-label="Partager">${ICONS.share}</button></div>
        </div></div></details>
        <label class="card check"><input type="checkbox" id="shareDetails" ${mine?.share_details ? 'checked' : ''}> Montrer ma fiche (mensurations, pointure, goûts…) à ce groupe</label>
        <details class="drawer grpd" data-gd="ev" ${ui.gd?.ev ? 'open' : ''}><summary><span>Événements</span>${gevs.length ? `<em>${gevs.length}</em>` : ''}</summary><div class="dbody">
          ${gevs.length ? gevs.map((e) => { const n = Math.round((new Date(e.event_date + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5); return `<div class="rrow ${n < 0 ? 'past' : ''}"><div class="grow"><strong>${esc(e.title)}</strong><br><small>${fmtDay(e.event_date)}</small></div><b>${n < 0 ? 'passé' : n === 0 ? 'Jour J' : 'J-' + n}</b>${e.created_by === me.id || grp.owner_id === me.id ? `<button class="icon-btn" data-act="ev-del" data-id="${e.id}" aria-label="Supprimer">×</button>` : ''}</div>`; }).join('') : '<p class="muted">Aucun événement. Noël et les anniversaires s’affichent déjà sur l’accueil.</p>'}
          <form id="evForm" class="two" style="margin-top:10px"><label>Événement<input name="t" required maxlength="80" placeholder="Repas de famille, mariage…"></label><label>Date<input name="d" type="date" required></label><button class="btn primary" type="submit" style="grid-column:1/-1">Ajouter</button></form>
        </div></details>
        ${santa || grp.owner_id === me.id ? `<details class="card ss-opt" ${santa ? 'open' : ''}><summary><strong>Secret Santa ${yr}</strong> <em>facultatif</em></summary>
          <p class="hint">Entièrement optionnel : ça n’a aucun effet sur les listes et les réservations, qui fonctionnent normalement avec ou sans. Si tu l’utilises, l’appli tire au sort qui offre à qui, et chacun ne voit que sa personne.</p>
          ${santa ? `<p>Le tirage est fait. Chacun ne connaît que la personne à qui il offre.</p><details class="more"><summary>Voir qui j’ai tiré</summary><p class="santa">Tu offres un cadeau à <strong>${esc(santa.r?.first_name || '?')}</strong> <a class="pl" href="#/person/${santa.receiver_id}">Sa fiche</a></p></details>` : '<p class="muted">Pas de tirage cette année. Ce n’est pas obligatoire : lance-le seulement si le groupe veut jouer (minimum 3 membres).</p>'}
          ${grp.owner_id === me.id ? `<button class="btn ${santa ? '' : 'primary'} block" data-act="ss-draw" ${santa ? 'data-again="1"' : ''} style="margin-top:8px">${santa ? 'Refaire le tirage' : 'Proposer un Secret Santa'}</button>` : ''}
        </details>` : ''}
        <h2 class="section-title">Listes du groupe</h2>
        <button class="btn block" data-act="group-share" data-gid="${grp.id}" style="margin-bottom:10px">Partager mes listes ici</button>
        ${lists.length ? lists.map((l) => listCard(l, l.owner_id === me.id)).join('') : '<div class="card empty"><p>Aucune liste partagée ici pour l’instant.<br>Crée une liste puis choisis ce groupe.</p></div>'}
        <h2 class="section-title">Membres (${mem.length})</h2>
        ${mem.map(memberHtml).join('')}
        <div class="btn-row">${grp.owner_id === me.id ? '<button class="btn danger" data-act="del-group">Supprimer le groupe</button>' : '<button class="btn danger" data-act="leave-group">Quitter le groupe</button>'}</div>`;
      $$('.grpd', v).forEach((dd) => dd.addEventListener('toggle', () => { ui.gd = { ...(ui.gd || {}), [dd.dataset.gd]: dd.open }; }));
      $('#shareDetails').onchange = async (e) => {
        try { await q(sb.from('group_members').update({ share_details: e.target.checked }).eq('group_id', id).eq('user_id', me.id)); toast(e.target.checked ? 'Ta fiche est visible dans ce groupe' : 'Ta fiche est cachée dans ce groupe'); refresh(); } catch (err) { fail(err); }
      };
      $('#evForm', v).onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;
        try { await q(sb.from('events').insert({ group_id: id, title: f.elements.t.value.trim(), event_date: f.elements.d.value })); toast('Événement ajouté'); refresh(); } catch (er) { fail(er); }
      };
      cur = { group: grp };
    } catch (e) { fail(e); if (gen === renderGen) shell({ title: 'Groupe', back: '#/groups', tab: 'groups' }).innerHTML = errBox; }
  }

  /* inviter des gens qui ont déjà l'appli */
  async function inviteModal(gid, thenShare) {
    const done = () => { closeModal(); refresh(); if (thenShare) setTimeout(() => shareListsModal(gid), 300); };
    const body = openModal('Inviter dans le groupe', `<p class="hint">Tape un prénom : la personne reçoit une notification et choisit d’accepter ou de refuser. Quelqu’un n’a pas encore l’appli ? Envoie-lui plutôt le lien ou le code du groupe.</p>
      <label>Prénom<input id="invQ" autocomplete="off" maxlength="40" placeholder="Owen, Lucie…"></label><div id="invRes"></div>
      <button class="btn block" type="button" id="invGrp" style="margin-top:10px">Inviter tout un groupe</button>
      <button class="btn primary block" type="button" id="invDone" style="margin-top:8px">Terminé</button>`);
    $('#invDone', body).onclick = done;
    const res = $('#invRes', body); let tm = 0, seq = 0;
    const sendInv = async (uid) => { const r = await q(sb.rpc('group_invite', { p_group: gid, p_user: uid })); return r; };
    const rowHtml = (u) => `<div class="rrow">${avatarHtml({ first_name: u.first_name, avatar_url: u.avatar_url })}<span class="grow"><strong>${esc(u.first_name)}</strong></span>${u.state === 'member' ? '<small>Déjà dans le groupe</small>' : u.state === 'pending' ? '<small>Invitation envoyée</small>' : `<button class="btn small primary" type="button" data-u="${u.id}">Inviter</button>`}</div>`;
    $('#invQ', body).oninput = (e) => {
      clearTimeout(tm); const t = e.target.value.trim();
      if (t.length < 2) { res.innerHTML = ''; return; }
      tm = setTimeout(async () => {
        const my = ++seq;
        try { const list = await q(sb.rpc('search_users', { p_q: t, p_group: gid })); if (my !== seq) return; res.innerHTML = list.length ? list.map(rowHtml).join('') : '<p class="hint">Personne avec ce prénom dans l’appli.</p>'; } catch (err) { fail(err); }
      }, 300);
    };
    res.onclick = async (e) => {
      const b = e.target.closest('[data-u]'); if (!b) return; busy(b);
      try { await sendInv(b.dataset.u); b.replaceWith(Object.assign(document.createElement('small'), { textContent: 'Invitation envoyée' })); toast('Invitation envoyée'); } catch (err) { fail(err); idle(b); }
    };
    $('#invGrp', body).onclick = async () => {
      try {
        const rows = await q(sb.from('group_members').select('group:group_id(id,name)').eq('user_id', me.id));
        const gs = rows.map((r) => gnObj(r.group)).filter((g) => g && g.id !== gid);
        if (!gs.length) return toast('Tu n’as pas d’autre groupe.');
        res.innerHTML = `<p class="hint">Inviter tous les membres de :</p>${gs.map((g) => `<button class="btn block" type="button" data-src="${g.id}" style="margin-top:6px">${esc(g.name)}</button>`).join('')}`;
        res.onclick = async (e) => {
          const b = e.target.closest('[data-src]'); if (!b) return; busy(b);
          try {
            const ms = await q(sb.from('group_members').select('user_id').eq('group_id', b.dataset.src).neq('user_id', me.id));
            let n = 0; for (const m of ms) { if ((await sendInv(m.user_id)) === 'ok') n++; }
            toast(n ? n + ' invitation' + (n > 1 ? 's' : '') + ' envoyée' + (n > 1 ? 's' : '') : 'Tout le monde est déjà dans le groupe ou invité.'); done();
          } catch (err) { fail(err); idle(b); }
        };
      } catch (err) { fail(err); }
    };
  }

  /* choisir tout de suite quelles listes partager avec un groupe */
  async function shareListsModal(gid) {
    try {
      const [mine, have] = await Promise.all([
        q(sb.from('lists').select('id,title,occasion,visibility,group_id,for_name').eq('owner_id', me.id).in('visibility', ['private', 'group']).order('created_at')),
        q(sb.from('list_groups').select('list_id').eq('group_id', gid))]);
      const done = new Set(have.map((r) => r.list_id));
      const todo = mine.filter((l) => !done.has(l.id) && l.title !== INBOX);
      if (!todo.length) { toast('Toutes tes listes sont déjà partagées avec ce groupe.'); return; }
      const body = openModal('Quelles listes partager avec ce groupe ?', `<form id="shForm"><p class="hint">Coche celles que les membres pourront voir. Tu pourras toujours changer ça dans les paramètres d’une liste.</p>${todo.map((l) => `<label class="check"><input type="checkbox" name="l" value="${l.id}"> ${esc(l.title)}${l.occasion ? ' · ' + esc(l.occasion) : ''}${l.visibility === 'group' ? ' <small>(déjà partagée avec un autre groupe)</small>' : ''}</label>`).join('')}<button class="btn primary block" type="submit" style="margin-top:12px">Partager</button><button class="btn block" type="button" data-act="close-modal" style="margin-top:8px">Plus tard</button></form>`);
      $('#shForm', body).onsubmit = async (e) => {
        e.preventDefault();
        const ids = $$('input[name=l]:checked', body).map((i) => i.value);
        if (!ids.length) return toast('Coche au moins une liste, ou touche « Plus tard ».');
        const btn = $('button[type=submit]', e.target); busy(btn);
        try {
          await q(sb.from('list_groups').insert(ids.map((id) => ({ list_id: id, group_id: gid }))));
          for (const id of ids) { const l = todo.find((x) => x.id === id); await q(sb.from('lists').update({ visibility: 'group', group_id: l.group_id || gid }).eq('id', id)); }
          closeModal(); toast(ids.length + ' liste' + (ids.length > 1 ? 's' : '') + ' partagée' + (ids.length > 1 ? 's' : '')); refresh();
        } catch (err) { fail(err); btn.disabled = false; }
      };
    } catch (e) { fail(e); }
  }

  async function doJoin(code) {
    try {
      const gid = await q(sb.rpc('join_group', { p_code: code }));
      toast('Groupe rejoint 🎉');
      location.replace('#/group/' + gid);
      setTimeout(() => shareListsModal(gid), 700);
    } catch (e) { fail(e); location.replace('#/groups'); }
  }


  /* ------------------------------------------------------------ budget cadeaux */
  const BKEYS = { noel: 'Noël', anniv: 'Anniversaires', autre: 'Autre' };
  const bud = { cfg: (() => {
    const c = JSON.parse(localStorage.getItem('budgetCfg') || '{}');
    if (!c.sets) return { key: 'noel', sets: { noel: { total: c.total ?? 150, people: c.people || {} } } };
    return c;
  })(), data: null, res: null, events: [] };
  const saveBud = () => localStorage.setItem('budgetCfg', JSON.stringify(bud.cfg));
  const banned = (() => { try { return new Set(JSON.parse(localStorage.getItem('budBan') || '[]')); } catch (e) { return new Set(); } })();
  const saveBan = () => { try { localStorage.setItem('budBan', JSON.stringify([...banned])); } catch (e) { /* pas de stockage */ } };
  const bset = () => (bud.cfg.sets[bud.cfg.key] = bud.cfg.sets[bud.cfg.key] || { total: 100, people: {} });
  const BMAX = 500;
  /* tranches de prix (budget total pour une personne) */
  const BT = [{ lo: 0, hi: 10, l: '0–10 €' }, { lo: 10, hi: 50, l: '10–50 €' }, { lo: 50, hi: 100, l: '50–100 €' }, { lo: 100, hi: BMAX, l: '100 €+' }];
  const BTARGET = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>';
  // anciens réglages (plafond seul) : on les garde comme « budget précis »
  const bnorm = (c) => {
    if (!c) return c;
    // les tranches de la 0.68 sont retirées : on garde leur plafond comme budget précis
    if (c.tiers && c.tiers.length && !c.precise) c.max = Math.min(BT[Math.max(...c.tiers)].hi, BMAX);
    c.tiers = []; c.precise = true;
    return c;
  };
  const bperson = (id) => bnorm((bset().people[id] = bset().people[id] || { on: false, max: 50, n: 0, tiers: [], precise: false, manual: false }));
  /* Répartition du budget global : parts égales entre les personnes cochées (par pas de 5 €).
     Une personne « ajustée » à la main garde sa part, les autres se partagent le reste. */
  function bredistribute() {
    if (!bud.data) return;
    const st = bset();
    const on = bud.data.people.filter((p) => st.people[p.id]?.on).map((p) => bnorm(st.people[p.id]));
    const auto = on.filter((c) => !c.manual);
    if (!auto.length) return;
    const left = Math.max(0, Number(st.total || 0) - on.filter((c) => c.manual).reduce((a, c) => a + c.max, 0));
    const base = Math.floor(left / auto.length / 5) * 5;
    let extra = Math.floor((left - base * auto.length) / 5); // les pas de 5 € qui restent vont aux premiers
    auto.forEach((c) => { c.max = Math.min(BMAX, base + (extra-- > 0 ? 5 : 0)); });
  }
  const bsplitHtml = () => {
    const st = bset(), on = bud.data.people.filter((p) => st.people[p.id]?.on).map((p) => bnorm(st.people[p.id]));
    if (!on.length) return '';
    const sum = on.reduce((a, c) => a + c.max, 0), total = Number(st.total || 0), over = sum - total;
    return `<span>Réparti : <b>${eur(sum)}</b> sur ${eur(total)}${over > 0 ? ` · <b class="over">${eur(over)} de trop</b>` : ''}</span>${on.some((c) => c.manual) ? '<button type="button" class="btn small" data-act="bequal">Répartir à parts égales</button>' : ''}`;
  };
  const rangeOf = (c) => (c.precise ? { lo: 0, hi: c.max }
    : c.tiers.length ? { lo: BT[Math.min(...c.tiers)].lo, hi: BT[Math.max(...c.tiers)].hi } : { lo: 0, hi: BMAX });
  const rangeLabel = (c) => {
    if (c.precise) return 'jusqu’à ' + (c.max >= BMAX ? BMAX + ' €+' : c.max + ' €');
    if (!c.tiers.length) return 'sans limite';
    const r = rangeOf(c);
    return r.hi >= BMAX ? r.lo + ' € et +' : r.lo + ' à ' + r.hi + ' €';
  };

  /* sac à dos : meilleure combinaison de prix qui tient dans le budget (favoris privilégiés) */
  function knap(cands, cap) {
    cap = Math.max(0, Math.floor(cap));
    const n = cands.length;
    if (!n || !cap) return [];
    const w = cands.map((c) => Math.max(1, Math.round(c.price)));
    const v = cands.map((c) => c.price * (prio(c) ? 1 + prio(c) * 0.2 : 1) - 0.5);
    const dp = Array.from({ length: n + 1 }, () => new Float64Array(cap + 1));
    for (let i = 1; i <= n; i++) for (let c = 0; c <= cap; c++) {
      dp[i][c] = dp[i - 1][c];
      if (w[i - 1] <= c) { const t = dp[i - 1][c - w[i - 1]] + v[i - 1]; if (t > dp[i][c]) dp[i][c] = t; }
    }
    const out = []; let c = cap;
    for (let i = n; i >= 1; i--) if (dp[i][c] !== dp[i - 1][c]) { out.push(cands[i - 1]); c -= w[i - 1]; }
    return out;
  }
  /* nombre exact de cadeaux : la combinaison de k cadeaux la plus proche du plafond */
  function knapK(cands, cap, k) {
    cap = Math.floor(cap);
    const n = cands.length;
    if (!n || k < 1 || k > n || cap < 1) return null;
    const w = cands.map((c) => Math.max(1, Math.round(c.price)));
    const NEG = -1;
    // best[j][c] = plus grande somme exacte atteignable avec j cadeaux et un poids c (tableau d'indices pour retrouver la combinaison)
    const reach = Array.from({ length: k + 1 }, () => new Map());
    reach[0].set(0, []);
    for (let i = 0; i < n; i++) for (let j = Math.min(k, i + 1); j >= 1; j--) {
      for (const [c, set] of [...reach[j - 1]]) {
        const nc = c + w[i];
        if (nc <= cap && !reach[j].has(nc)) reach[j].set(nc, [...set, i]);
      }
    }
    let best = NEG;
    for (const c of reach[k].keys()) if (c > best) best = c;
    return best < 0 ? null : reach[k].get(best).map((i) => cands[i]);
  }
  const rngOf = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sumOf = (a) => a.reduce((t, i) => t + i.price, 0);
  const keyOf = (a) => a.map((i) => i.id).sort().join('|');

  /* 3 propositions pour une personne : haut de budget, équilibrée, économique */
  function proposalsFor(cands, cap, n, rnd, avoid, floor = 0) {
    const sizes = n === 0 ? [1, 2, 3, 4, 5] : n === 4 ? [4, 5, 6] : [n];
    const pool = new Map();
    const add = (a) => { if (a && a.length && sumOf(a) <= cap && sumOf(a) >= floor) pool.set(keyOf(a), a); };
    for (let t = 0; t < 400; t++) {
      const k = sizes[Math.floor(rnd() * sizes.length)];
      const sh = [...cands].sort((a, b) => prio(b) - prio(a) || rnd() - 0.5);
      const pick = []; let tot = 0;
      for (const c of sh) { if (pick.length < k && tot + c.price <= cap) { pick.push(c); tot += c.price; } }
      if (pick.length === k) add(pick);
    }
    (n === 0 ? [1, 2, 3, 4] : [sizes[0]]).forEach((k) => { add(knapK(cands, cap, k)); [3, 2, 1].forEach((lv) => add(knapK(cands.filter((c) => prio(c) >= lv), cap, k))); });
    // les cœurs d'abord : on ne garde que les combinaisons qui ont le plus de ♥♥♥, puis de ♥♥, puis de ♥
    const heartsOf = (a) => [3, 2, 1].map((lv) => a.filter((i) => prio(i) === lv).length);
    const cmpH = (x, y) => { for (let j = 0; j < 3; j++) if (x[j] !== y[j]) return x[j] - y[j]; return 0; };
    let all = [...pool.values()];
    if (all.length) { const top = all.map(heartsOf).sort(cmpH).pop(); all = all.filter((a) => cmpH(heartsOf(a), top) === 0); }
    if (!all.length) return { tiers: [null, null, null], none: true };
    const used = new Set();
    const best = Math.max(...all.map(sumOf));
    const choose = (target, spread, floor) => {
      const free = all.filter((a) => !used.has(keyOf(a)));
      let src = free.length ? free : all;
      const hi = src.filter((a) => sumOf(a) >= (floor || 0));
      if (hi.length) src = hi;
      let ranked = [...src].sort((a, b) => Math.abs(sumOf(a) - target) - Math.abs(sumOf(b) - target));
      const fresh = ranked.filter((a) => !avoid.has(keyOf(a)));
      if (fresh.length) ranked = fresh;
      const top = ranked.slice(0, Math.min(spread, ranked.length));
      const got = top[Math.floor(rnd() * top.length)];
      used.add(keyOf(got));
      return got;
    };
    const high = choose(best, 3, best * 0.9);
    const mid = choose(cap * 0.7, 3);
    const eco = choose(cap * 0.45, 3);
    const t = [eco, mid, high].sort((a, b) => sumOf(a) - sumOf(b));
    return { tiers: t, none: false };
  }
  const TIERS = ['Économique', 'Équilibrée', 'Haut de budget'];
  function planBudget(seed) {
    seed = seed || Date.now();
    const { people } = bud.data;
    const chosen = people.filter((p) => bset().people[p.id]?.on);
    const rnd = rngOf(seed);
    bud.seen = bud.seen || {};
    const base = chosen.map((p) => {
      const c = bnorm(bset().people[p.id]);
      const rg = rangeOf(c);
      const already = p.mine.reduce((a, i) => a + (px(i) || 0), 0);
      const cap = rg.hi - already;
      const floor = Math.max(0, rg.lo - already);
      const cands = p.cands.filter((i) => i.price <= cap && !banned.has(i.id));
      const pr = cap > 0 ? proposalsFor(cands, cap, c.n || 0, rnd, bud.seen[p.id] || new Set(), floor) : { tiers: [null, null, null], none: true };
      return { p, max: rg.hi, lo: rg.lo, label: rangeLabel(c), n: c.n || 0, already, pr };
    });
    const total = Number(bset().total || 0);
    const tiers = [0, 1, 2].map((t) => {
      const out = base.map((b) => {
        const picks = b.pr.tiers[t] ? [...b.pr.tiers[t]] : [];
        return { p: b.p, max: b.max, lo: b.lo, label: b.label, n: b.n, already: b.already, picks, spent: sumOf(picks), none: b.pr.none };
      });
      const planned = () => out.reduce((x, o) => x + o.already + o.spent, 0);
      // budget global insuffisant : on retire le cadeau le plus cher, chez la personne qui en a le plus dépensé
      const dropped = [];
      while (planned() > total) {
        const o = out.filter((x) => x.picks.length).sort((a, b) => b.spent - a.spent)[0];
        if (!o) break;
        const worst = [...o.picks].sort((a, b) => b.price - a.price)[0];
        o.picks = o.picks.filter((i) => i !== worst); o.spent -= worst.price; dropped.push(worst);
      }
      return { name: TIERS[t], out, total, planned: planned(), dropped, spent: out.reduce((x, o) => x + o.spent, 0), already: out.reduce((x, o) => x + o.already, 0) };
    });
    // on retient ce qu'on a montré pour éviter de le reproposer au prochain tirage
    base.forEach((b) => { const set = bud.seen[b.p.id] = new Set(); b.pr.tiers.forEach((a) => a && set.add(keyOf(a))); });
    return { tiers };
  }

  const pKey = (l) => l.for_user_id || (l.for_name ? 'n:' + l.owner_id + ':' + l.for_name.toLowerCase() : l.owner_id);
  async function loadBudget() {
    const lists = withGroups(await q(sb.from('lists').select(`id, title, owner_id, for_user_id, for_name, owner:owner_id(first_name, avatar_url), subj:for_user_id(first_name, avatar_url), ${LG}`).or(`owner_id.neq.${me.id},for_user_id.not.is.null,for_name.not.is.null`)));
    const ids = lists.map((l) => l.id);
    const items = ids.length ? await q(sb.from('items').select('*').in('list_id', ids)) : [];
    const res = items.length ? await q(sb.from('reservations').select('item_id, user_id').in('item_id', items.map((i) => i.id))) : [];
    const byItem = new Map(res.map((r) => [r.item_id, r.user_id]));
    const ppl = new Map();
    lists.forEach((l) => {
      const k = pKey(l), who = l.for_user_id ? l.subj : l.for_name ? { first_name: l.for_name } : l.owner;
      if (!ppl.has(k)) ppl.set(k, { id: k, name: who?.first_name || '?', avatar: who?.avatar_url, groups: new Set(), cands: [], mine: [], noPrice: 0 });
      (l.grpNames || []).forEach((g) => ppl.get(k).groups.add(g));
    });
    const ownerOf = new Map(lists.map((l) => [l.id, pKey(l)]));
    items.forEach((i) => {
      const p = ppl.get(ownerOf.get(i.list_id));
      const by = byItem.get(i.id);
      if (by === me.id) { p.mine.push(i); return; }
      if (by) return;
      if (px(i) > 0) p.cands.push({ ...i, price: px(i) }); else p.noPrice++;
    });
    // suivi : mes réservations (+ étape enregistrée pour chacune)
    const mineRes = await q(sb.from('reservations').select('item_id, it:item_id(id, title, price, image_url, store, list:list_id(id, title, for_name, subj:for_user_id(first_name), owner:owner_id(first_name)))').eq('user_id', me.id)).catch(() => []);
    const gts = await q(sb.from('gift_tracking').select('*').eq('user_id', me.id)).catch(() => []);
    // cadeaux réservés puis retirés de la liste par leur propriétaire : on les garde dans le suivi
    const gone = await q(sb.rpc('my_removed_reserved')).catch(() => []);
    lockSt.has = await q(sb.rpc('suivi_code_status')).catch(() => lockSt.has);
    gone.forEach((g) => mineRes.push({ item_id: g.item_id, it: { id: g.item_id, title: g.title, price: g.price, image_url: g.image_url, removed: true, list: { id: g.list_id, for_name: g.for_name, subj: g.subj_first_name ? { first_name: g.subj_first_name } : null, owner: { first_name: g.owner_first_name } } } }));
    const cust = await q(sb.from('gift_custom').select('*').eq('user_id', me.id).order('created_at')).catch(() => []);
    bud.track = { rows: mineRes.filter((r) => r.it), gt: new Map(gts.map((g) => [g.item_id, g])), custom: cust };
    bud.events = await q(sb.from('events').select('id, title, event_date').gte('event_date', new Date().toISOString().slice(0, 10)).order('event_date').limit(6)).catch(() => []);
    bud.data = { people: [...ppl.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')) };
  }

  /* ---- Suivi des cadeaux que j'offre (privé : seule la personne qui a réservé le voit) ---- */
  const TRK = [['reserve', 'Réservé'], ['paye', 'Payé'], ['livraison', 'En livraison'], ['livre', 'Livré'], ['emballe', 'Emballé']];
  const trkLabel = (k) => (TRK.find((t) => t[0] === k) || TRK[0])[1];
  const shortDay = (s) => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', ''); };
  const etaText = (g) => (g?.eta_from && g?.eta_to ? `arrive du ${shortDay(g.eta_from)} au ${shortDay(g.eta_to)}` : g?.eta_to ? `arrive avant le ${shortDay(g.eta_to)}` : g?.eta_from ? `arrive à partir du ${shortDay(g.eta_from)}` : '');
  const trkWho = (it) => it.list?.subj?.first_name || it.list?.for_name || it.list?.owner?.first_name || '?';
  /* ---- Suivi : code à 4 chiffres (sur le compte) + mode flou (mémorisé sur cet appareil) ---- */
  const lockSt = { has: null, ok: false, pin: '', msg: '' };
  const isBlur = () => { try { return localStorage.getItem('suiviBlur') === '1'; } catch (e) { return false; } };
  window.addEventListener('hashchange', () => { if (!/^#\/suivi/.test(location.hash)) { lockSt.ok = false; lockSt.pin = ''; lockSt.msg = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) lockSt.hiddenAt = Date.now(); else if (lockSt.hiddenAt && Date.now() - lockSt.hiddenAt > 120000) { lockSt.ok = false; lockSt.hiddenAt = 0; if (/^#\/suivi/.test(location.hash)) viewSuivi(true); } });
  function pinHtml() {
    const dots = [0, 1, 2, 3].map((i) => `<i class="${i < lockSt.pin.length ? 'on' : ''}"></i>`).join('');
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) => (k ? `<button type="button" class="pk" data-act="trk-pin" data-k="${k}" aria-label="${k === '⌫' ? 'Effacer' : k}">${k}</button>` : '<span></span>')).join('');
    return `<div class="pinpage"><div class="pinic">${ICONS.lock || '🔒'}</div><h2>Suivi des cadeaux</h2><p class="muted">Entre ton code pour l’ouvrir</p><div class="pindots" id="pinDots">${dots}</div><p class="pinmsg" id="pinMsg" role="alert">${esc(lockSt.msg)}</p><div class="pinpad">${keys}</div></div>`;
  }
  async function pinPress(k) {
    if (k === '⌫') lockSt.pin = lockSt.pin.slice(0, -1); else if (lockSt.pin.length < 4) lockSt.pin += k;
    lockSt.msg = '';
    const v = $('#view'); if (v) v.innerHTML = pinHtml();
    if (lockSt.pin.length < 4) return;
    let r = 'bad';
    try { r = await q(sb.rpc('suivi_code_check', { p_code: lockSt.pin })); } catch (e) { fail(e); r = 'err'; }
    lockSt.pin = '';
    if (r === 'ok' || r === 'none') { lockSt.ok = true; viewSuivi(); return; }
    lockSt.msg = r === 'wait' ? 'Trop d’essais. Réessaie dans 5 minutes.' : r === 'err' ? 'Impossible de vérifier, réessaie.' : 'Code incorrect';
    const v2 = $('#view'); if (v2) { v2.innerHTML = pinHtml(); const d = $('#pinDots'); if (d && r === 'bad') { d.classList.add('shake'); if (navigator.vibrate) navigator.vibrate(60); } }
  }
  function openCodeForm() {
    const has = lockSt.has;
    const body = openModal('Code du suivi', `<p class="muted" style="margin-top:0">${has ? 'Change ou retire le code de la page « Suivi des cadeaux ».' : 'Choisis un code à 4 chiffres : la page Suivi le demandera à chaque ouverture, sur tous tes appareils.'}</p>
      ${has ? '<label>Code actuel<input name="old" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"></label>' : ''}
      <label>${has ? 'Nouveau code' : 'Code à 4 chiffres'}<input name="n1" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"></label>
      <label>Confirme le code<input name="n2" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"></label>
      <button class="btn primary block" id="cdSave" style="margin-top:10px">${has ? 'Changer le code' : 'Activer le code'}</button>
      ${has ? '<button class="btn danger block" id="cdOff" style="margin-top:8px">Retirer le code</button>' : ''}`);
    const val = (n) => (body.querySelector(`[name=${n}]`)?.value || '').trim();
    const say = { bad: 'Code actuel incorrect', wait: 'Trop d’essais, réessaie dans 5 minutes', format: 'Le code doit faire 4 chiffres' };
    $('#cdSave', body).onclick = async (e) => {
      if (!/^\d{4}$/.test(val('n1'))) { toast('Le code doit faire 4 chiffres'); return; }
      if (val('n1') !== val('n2')) { toast('Les deux codes sont différents'); return; }
      const btn = e.currentTarget; busy(btn);
      try {
        const r = await q(sb.rpc('suivi_code_set', { p_new: val('n1'), p_old: has ? val('old') : null }));
        if (r !== 'ok') { idle(btn); toast(say[r] || 'Impossible'); return; }
        lockSt.has = true; lockSt.ok = true; closeModal(); toast(has ? 'Code changé' : 'Code activé'); paintSuivi();
      } catch (err) { idle(btn); fail(err); }
    };
    const off = $('#cdOff', body);
    if (off) off.onclick = async () => {
      try {
        const r = await q(sb.rpc('suivi_code_clear', { p_code: val('old') }));
        if (r !== 'ok') { toast(say[r] || 'Code actuel incorrect'); return; }
        lockSt.has = false; closeModal(); toast('Code retiré'); paintSuivi();
      } catch (err) { fail(err); }
    };
  }
  function trackRows() {
    const T = bud.track || { rows: [], gt: new Map(), custom: [] };
    return [
      ...T.rows.map((r) => ({ key: r.it.id, who: trkWho(r.it), title: r.it.title, img: r.it.image_url, gone: !!r.it.removed, store: r.it.store, price: r.it.price, st: T.gt.get(r.item_id)?.stage || 'reserve', g: T.gt.get(r.item_id) })),
      ...(T.custom || []).map((c) => ({ key: 'c:' + c.id, who: c.person, title: c.title, img: null, st: c.stage, g: c, custom: true })),
    ];
  }
  function trackHtml() {
    const rows = trackRows();
    const f = ui.trkF || 'all';
    const shown = rows.filter((r) => f === 'all' || r.st === f);
    const by = new Map();
    shown.forEach((r) => { (by.get(r.who) || by.set(r.who, []).get(r.who)).push(r); });
    const chips = [['all', 'Tous', rows.length], ...TRK.map(([k, l]) => [k, l, rows.filter((r) => r.st === k).length])].filter(([k, , n]) => k === 'all' || n || f === k);
    const band = (r) => `<i class="tv"></i><span class="tb">${trkLabel(r.st)}${r.st === 'livraison' && etaText(r.g) ? `<small>${esc(etaText(r.g))}</small>` : ''}</span>`;
    // cadeau de l'appli : même carte que dans les listes, en plus petit ; cadeau saisi à la main : pastille
    const tile = (r) => r.custom
      ? `<button type="button" class="tpill st-${r.st}" data-act="trk-open" data-id="${esc(r.key)}" aria-label="${esc(r.title)} : ${trkLabel(r.st)}"><span class="tpn">${esc(r.title)}</span><em>${trkLabel(r.st)}${r.st === 'livraison' && etaText(r.g) ? ' · ' + esc(etaText(r.g).replace('arrive ', '')) : ''}</em></button>`
      : `<button type="button" class="item tcard st-${r.st}${r.gone ? ' gone' : ''}" data-act="trk-open" data-id="${esc(r.key)}" aria-label="${esc(r.title)} : ${trkLabel(r.st)}"><span class="pic">${r.img && safeUrl(r.img) ? `<img src="${esc(r.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}${r.gone ? '<span class="tgone">Retiré de la liste</span>' : ''}${band(r)}${r.price ? `<span class="pill">${eur(r.price)}</span>` : ''}</span><span class="body">${r.store ? `<span class="meta">${esc(r.store)}</span>` : ''}<h3>${esc(r.title)}</h3></span></button>`;
    const add = '<button type="button" class="btn small" data-act="trk-add" style="margin-bottom:12px">+ Ajouter un cadeau (hors appli)</button>';
    const body = !rows.length ? `${add}<p class="muted">Quand tu réserves un cadeau (« Je le prends »), il apparaît ici. Tu peux aussi ajouter à la main un cadeau pour quelqu’un qui n’a pas l’appli. Seule toi le vois.</p>`
      : `${add}<div class="trk-chips">${chips.map(([k, l, n]) => `<button type="button" class="chip ${f === k ? 'on' : ''}" data-act="trk-chip" data-k="${k}">${l} ${n}</button>`).join('')}</div>
      ${[...by.entries()].map(([name, rs]) => { const ok = rs.filter((r) => r.st === 'livre' || r.st === 'emballe').length; return `<div class="trk-who"><strong>${esc(name)}</strong>${ok ? `<span class="trk-ok">✓ ${ok} livré${ok > 1 ? 's' : ''}</span>` : ''}</div><div class="trk-grid">${rs.filter((r) => !r.custom).map(tile).join('')}</div>${rs.some((r) => r.custom) ? `<div class="trk-pills">${rs.filter((r) => r.custom).map(tile).join('')}</div>` : ''}`; }).join('') || '<p class="muted">Rien à cette étape.</p>'}`;
    const bar = `<div class="trkbar"><button type="button" class="btn small ${isBlur() ? 'on' : ''}" data-act="trk-blur" aria-pressed="${isBlur()}">${isBlur() ? 'Afficher' : 'Flouter'}</button><button type="button" class="btn small" data-act="trk-code">${lockSt.has ? 'Code : activé' : 'Mettre un code'}</button></div>`;
    return `${bar}${body}<p class="hint" style="margin-top:14px">🔒 Privé : seule toi vois cette page.</p>`;
  }
  // carte d'entrée dans l'onglet Budget : ouvre la page dédiée
  function trackLink() {
    const all = trackRows(); const todo = all.filter((r) => !['livre', 'emballe'].includes(r.st)).length;
    if (lockSt.has || isBlur()) return '<a class="card bilan-link" href="#/suivi"><strong>Suivi des cadeaux</strong><small>🔒 Privé · appuie pour ouvrir</small></a>';
    return `<a class="card bilan-link" href="#/suivi"><strong>Suivi des cadeaux</strong><small>${all.length ? `${todo} à faire · ${all.length - todo} livré${all.length - todo > 1 ? 's' : ''} ou emballé${all.length - todo > 1 ? 's' : ''}` : 'Réservé, payé, en livraison, livré…'} · privé</small></a>`;
  }
  function paintSuivi() { const v = $('#view'); if (v && bud.track) v.innerHTML = `<div class="trkpage${isBlur() ? ' blur' : ''}">${trackHtml()}</div>`; }
  async function viewSuivi(quiet) {
    const gen = ++renderGen;
    const v = shell({ title: 'Suivi des cadeaux', back: '#/budget', tab: 'budget' });
    if (!quiet) v.innerHTML = loading;
    try {
      if (!lockSt.ok) {
        try { lockSt.has = await q(sb.rpc('suivi_code_status')); } catch (e) { lockSt.has = !!lockSt.has; }
        if (gen !== renderGen) return;
        if (lockSt.has) { v.innerHTML = pinHtml(); return; }
      }
    } catch (e) { /* on affiche la page si le statut est illisible */ }
    try { await loadBudget(); if (gen !== renderGen) return; paintSuivi(); }
    catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }
  function openTrack(key, isNew) {
    const T = bud.track; T.custom = T.custom || [];
    const custom = isNew || String(key).startsWith('c:');
    let it, g, cu;
    if (custom) { cu = isNew ? {} : T.custom.find((c) => 'c:' + c.id === key); if (!cu) return; g = cu; }
    else { const row = T.rows.find((r) => r.it?.id === key); if (!row) return; it = row.it; g = T.gt.get(it.id) || {}; }
    let stage = g.stage || 'reserve';
    const known = [...new Set(trackRows().map((r) => r.who))].filter((x) => x && x !== '?');
    const head = custom ? `<label>Pour qui ?<input name="who" maxlength="60" list="trkPeople" value="${esc(cu.person || '')}" placeholder="Papi, Mamie…" autocomplete="off"></label><datalist id="trkPeople">${known.map((k) => `<option value="${esc(k)}">`).join('')}</datalist><label>Cadeau<input name="ttl" maxlength="120" value="${esc(cu.title || '')}" placeholder="Nom du cadeau"></label>` : `<p class="muted" style="margin-top:0">Pour ${esc(trkWho(it))}</p>`;
    const title = custom ? (isNew ? 'Ajouter un cadeau' : 'Modifier le cadeau') : (it.title.length > 48 ? it.title.slice(0, 47) + '…' : it.title);
    const body = openModal(title, `${head}
      <div class="trk-chips" id="trkSt">${TRK.map(([k, l]) => `<button type="button" class="chip st-${k} ${stage === k ? 'on' : ''}" data-st="${k}">${l}</button>`).join('')}</div>
      <div id="trkEta" ${stage === 'livraison' ? '' : 'hidden'}><div class="two"><label>Arrive à partir du<input type="date" name="from" value="${esc(g.eta_from || '')}"></label><label>Au plus tard le<input type="date" name="to" value="${esc(g.eta_to || '')}"></label></div></div>
      <label>Numéro de suivi (facultatif)<input name="trk" maxlength="80" value="${esc(g.tracking || '')}" placeholder="Colissimo, Chronopost, Amazon…"></label>
      <a class="btn small" id="trkLink" target="_blank" rel="noopener" ${g.tracking ? '' : 'hidden'} href="https://www.17track.net/fr/track?nums=${encodeURIComponent(g.tracking || '')}">Suivre mon colis ↗</a>
      <button class="btn primary block" id="trkSave" style="margin-top:10px">${isNew ? 'Ajouter' : 'Enregistrer'}</button>
      ${custom ? (isNew ? '' : '<button class="btn small block" id="trkDel" style="margin-top:8px">Supprimer ce cadeau</button>') : (it.removed ? '<p class="hint" style="margin-top:10px">Ce cadeau a été retiré de la liste. Ton suivi est conservé.</p>' : `<a class="btn small block" href="#/list/${it.list?.id}" id="trkList" style="margin-top:8px">Ouvrir dans la liste</a>`)}`);
    $$('#trkSt .chip', body).forEach((b) => { b.onclick = () => { stage = b.dataset.st; $$('#trkSt .chip', body).forEach((x) => x.classList.toggle('on', x === b)); $('#trkEta', body).hidden = stage !== 'livraison'; }; });
    const trk = body.querySelector('[name=trk]'), link = $('#trkLink', body);
    trk.addEventListener('input', () => { const v = trk.value.trim(); link.hidden = !v; link.href = 'https://www.17track.net/fr/track?nums=' + encodeURIComponent(v); });
    if (!custom && $('#trkList', body)) $('#trkList', body).onclick = () => closeModal();
    const del = $('#trkDel', body);
    if (del) del.onclick = async () => {
      if (!confirm('Supprimer ce cadeau du suivi ?')) return;
      try { await q(sb.from('gift_custom').delete().eq('id', cu.id)); T.custom = T.custom.filter((c) => c.id !== cu.id); closeModal(); paintSuivi(); toast('Cadeau supprimé'); } catch (err) { fail(err); }
    };
    $('#trkSave', body).onclick = async (e) => {
      const btn = e.currentTarget;
      const f = { stage, eta_from: stage === 'livraison' ? body.querySelector('[name=from]').value || null : null, eta_to: stage === 'livraison' ? body.querySelector('[name=to]').value || null : null, tracking: trk.value.trim() || null, updated_at: new Date().toISOString() };
      if (f.eta_from && f.eta_to && f.eta_from > f.eta_to) { toast('La date de fin doit être après le début'); return; }
      if (custom) {
        f.person = body.querySelector('[name=who]').value.trim(); f.title = body.querySelector('[name=ttl]').value.trim();
        if (!f.person || !f.title) { toast('Indique pour qui et quel cadeau'); return; }
      }
      busy(btn);
      try {
        if (custom && isNew) { const r = await q(sb.from('gift_custom').insert({ ...f, user_id: me.id }).select().single()); T.custom.push(r); }
        else if (custom) { await q(sb.from('gift_custom').update(f).eq('id', cu.id)); Object.assign(cu, f); }
        else { const row2 = { item_id: it.id, user_id: me.id, ...f }; await q(sb.from('gift_tracking').upsert(row2, { onConflict: 'item_id,user_id' })); T.gt.set(it.id, row2); }
        closeModal(); paintSuivi(); toast(isNew ? 'Cadeau ajouté 🎁' : 'Étape enregistrée');
      } catch (err) { idle(btn); fail(err); }
    };
  }
  function paintBudget() {
    const v = $('#view');
    if (!v || !bud.data) return;
    bredistribute(); saveBud();
    const { people } = bud.data;
    const plan = bud.res;
    const keys = [...Object.entries(BKEYS), ...bud.events.map((e) => ['ev:' + e.id, e.title])];
    v.innerHTML = `
      ${trackLink()}
      <div class="seg" style="margin-bottom:10px;flex-wrap:wrap">${keys.map(([k, n]) => `<button type="button" class="chip ${bud.cfg.key === k ? 'on' : ''}" data-act="bkey" data-k="${esc(k)}">${esc(n)}</button>`).join('')}</div>
      <div class="card" style="display:grid;gap:10px">
        <label>Budget global (€)<input id="budTotal" type="number" inputmode="decimal" min="0" step="5" value="${esc(bset().total)}"></label>
        <div id="bsplit" class="bsplit">${bsplitHtml()}</div>
        <p class="muted" style="font-size:.88rem">Le budget global est réparti à parts égales entre les personnes cochées : ajuste ensuite le curseur de chacune.</p>
        <p class="muted" style="font-size:.88rem;display:none">Pour chaque personne, règle un budget et, si tu veux, un nombre de cadeaux. Règle un budget au curseur et, si tu veux, un nombre de cadeaux. L’appli te propose 3 sélections prises dans ses listes.</p>
      </div>
      <h2 class="section-title">À qui offrir ?</h2>
      ${people.length ? people.map((p) => {
        const c = bnorm(bset().people[p.id] || {});
        return `<div class="person ${c.on ? 'sel' : ''}"><label class="row pick-row"><input type="checkbox" data-bp="${p.id}" ${c.on ? 'checked' : ''}>${avatarHtml({ first_name: p.name, avatar_url: p.avatar })}<div class="grow"><strong class="pname">${esc(p.name)}</strong><small class="pgroups">${[...p.groups].map(esc).join(' · ') || 'Liste partagée'}</small></div><span class="count">${p.cands.length}</span></label>
          ${c.on ? `<small class="blabel bt">${BTARGET} Budget pour ${esc(p.name)}${c.manual ? ' <em class="adj">ajusté</em>' : ''}</small>
          <div class="range2" data-p="${p.id}"><div class="rv"><b>${c.max >= BMAX ? BMAX + ' €+' : c.max + ' €'}</b></div>
            <div class="rwrap"><div class="rtrack"><i></i></div><input type="range" class="hi" min="0" max="${BMAX}" step="5" value="${c.max}" aria-label="Budget pour ${esc(p.name)}"></div></div>
          <div class="seg"><small style="align-self:center">Nombre de cadeaux</small>${[[0, 'Peu importe'], [1, '1'], [2, '2'], [3, '3'], [4, '4+']].map(([n, l]) => `<button type="button" class="chip ${(c.n || 0) === n ? 'on' : ''}" data-act="bcount" data-p="${p.id}" data-n="${n}">${l}</button>`).join('')}</div></div>` : ''}
          ${p.noPrice ? `<small>${p.noPrice} cadeau${p.noPrice > 1 ? 'x' : ''} sans prix : ignoré${p.noPrice > 1 ? 's' : ''}.</small>` : ''}
        </div>`;
      }).join('') : '<div class="card empty"><p>Aucune liste de proche pour l’instant.<br>Rejoins un groupe pour voir leurs listes.</p></div>'}
      <button class="btn primary block" data-act="bplan" ${people.some((p) => bset().people[p.id]?.on) ? '' : 'disabled'}>Proposer une sélection</button>
      ${plan ? (() => { const t = plan.tiers[bud.tier ?? 2]; return `<h2 class="section-title" id="bsel">Ma sélection</h2>
        <div class="seg" style="margin-bottom:10px">${plan.tiers.map((x, i) => `<button type="button" class="chip ${(bud.tier ?? 2) === i ? 'on' : ''}" data-act="btier" data-i="${i}">${x.name} · ${eur(x.planned)}</button>`).join('')}</div>
        <div class="card bsum"><div><small>Total prévu</small><strong class="${t.planned > t.total ? 'over' : ''}">${eur(t.planned)}</strong></div><div><small>Budget global</small><strong>${eur(t.total)}</strong></div></div>
        ${t.already ? `<p class="hint">Dont ${eur(t.already)} déjà réservés pour ces personnes.</p>` : ''}
        ${t.dropped.length ? `<p class="hint">Le budget global ne suffit pas pour tout le monde : j’ai retiré ${t.dropped.length} cadeau${t.dropped.length > 1 ? 'x' : ''}, en commençant par les plus chers.</p>` : ''}
        ${t.out.map((o) => `<div class="card"><div class="rgroup"><strong>${esc(o.p.name)}</strong><span>${eur(o.already + o.spent)} · budget ${esc(o.label)}${o.n ? ' · ' + (o.n === 4 ? '4 cadeaux ou plus' : o.n + ' cadeau' + (o.n > 1 ? 'x' : '')) : ''}</span></div>
          ${o.picks.length || o.already ? `<small class="bcalc">${eur(o.spent)} proposés${o.already ? ` + ${eur(o.already)} déjà réservés` : ''} = <b>${eur(o.already + o.spent)}</b>${o.max < BMAX ? ` · reste ${eur(Math.max(0, o.max - o.already - o.spent))} sur ${eur(o.max)}` : ''}</small>` : ''}
          ${o.picks.length ? `<div class="thumbs">${o.picks.map((i) => `<div class="tw"><a class="thumb" href="#/list/${i.list_id}/${i.id}" data-act="bopen" data-list="${i.list_id}" data-id="${i.id}" aria-label="${esc(i.title)}"><span class="timg">${safeUrl(i.image_url) ? `<img src="${esc(i.image_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ICONS.gift}<b class="tprice">${eur(i.price)}</b>${prio(i) ? `<b class="thearts">${hearts(prio(i))}</b>` : ''}</span><small>${esc(i.title)}</small></a><button type="button" class="tx" data-act="bban" data-p="${o.p.id}" data-id="${i.id}" aria-label="Pas d’inspiration : remplacer ce cadeau">×</button></div>`).join('')}</div>` + (o.nomore ? (t.total - t.planned < o.max - o.already - o.spent ? `<p class="hint">Ton <b>budget global</b> est presque atteint (il reste ${eur(Math.max(0, t.total - t.planned))} sur ${eur(t.total)}) : aucun autre cadeau ne rentre. Augmente-le en haut de la page pour en proposer d’autres.</p>` : `<p class="hint">Aucun autre cadeau ne rentre dans ce budget${o.max < BMAX ? ` (il reste ${eur(Math.max(0, o.max - o.already - o.spent))})` : ''}. Change de tranche ou ajoute une idée à sa liste.</p>`) : '') + `<button class="btn small primary" data-act="breserve" data-p="${o.p.id}" style="margin-top:8px">Réserver ces ${o.picks.length} cadeau${o.picks.length > 1 ? 'x' : ''}</button>`
            : `<small>${o.done ? 'Tout est déjà réservé pour cette personne. Relance une proposition pour en avoir d’autres.' : o.none ? (o.n ? `Impossible de trouver ${o.n === 4 ? '4 cadeaux ou plus' : o.n + ' cadeau' + (o.n > 1 ? 'x' : '')} dans ce budget. Augmente le budget, change le nombre de cadeaux ou ajoute des idées à sa liste.` : 'Rien ne rentre dans ce budget. Augmente-le ou ajoute une idée à sa liste.') : 'Retiré pour rester dans ton budget global.'}</small>`}</div>`).join('')}
        <button class="btn block" data-act="bplan">Une autre proposition</button>
        ${banned.size ? `<button class="btn small block" data-act="bban-reset" style="margin-top:8px">Remettre les ${banned.size} cadeau${banned.size > 1 ? 'x' : ''} écarté${banned.size > 1 ? 's' : ''} dans les propositions</button>` : ''}`; })() : ''}`;
    $$('.range2', v).forEach(syncRange);
  }
  function syncRange(w) {
    const hi = $('.hi', w), c = bset().people[w.dataset.p];
    const mx = Number(hi.value);
    $('.rtrack i', w).style.cssText = `left:0;right:${100 - (mx / BMAX) * 100}%`;
    $('.rv b', w).textContent = mx >= BMAX ? BMAX + ' €+' : mx + ' €';
    return [0, mx, c];
  }

  function pruneRes() {
    const byId = new Map(bud.data.people.map((p) => [p.id, p]));
    bud.res.tiers.forEach((t) => {
      t.out.forEach((o) => {
        const np = byId.get(o.p.id); if (!np) return;
        const ok = new Set(np.cands.map((i) => i.id)), before = o.picks.length;
        o.p = np; o.picks = o.picks.filter((i) => ok.has(i.id));
        if (before && !o.picks.length) o.done = true;
        o.already = np.mine.reduce((a, i) => a + (px(i) || 0), 0); o.spent = sumOf(o.picks);
      });
      t.planned = t.out.reduce((x, o) => x + o.already + o.spent, 0);
      t.spent = t.out.reduce((x, o) => x + o.spent, 0); t.already = t.out.reduce((x, o) => x + o.already, 0);
    });
  }

  async function viewBudget(quiet) {
    const gen = ++renderGen;
    const v = shell({ title: 'Budget et suivi', tab: 'budget' });
    if (!quiet) v.innerHTML = loading;
    try {
      await loadBudget();
      if (gen !== renderGen) return;
      let keep = false;
      if (!quiet) {
        // retour depuis une liste : on garde la sélection (30 min), mise à jour des cadeaux déjà réservés
        if (bud.res && Date.now() - (bud.resAt || 0) < 30 * 60000) { pruneRes(); keep = true; } else bud.res = null;
      }
      paintBudget();
      if (keep) setTimeout(() => document.getElementById('bsel')?.scrollIntoView({ block: 'start' }), 60);
    } catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }


  /* ------------------------------------------------------------ fiche « avant d'acheter » d'un proche */
  async function viewPerson(uid, quiet) {
    const gen = ++renderGen;
    if (!quiet) shell({ title: '…', back: '#/' }).innerHTML = loading;
    try {
      const [pr, det, lists, hist, resv] = await Promise.all([
        q(sb.from('profiles').select('id, first_name, avatar_url, birthday').eq('id', uid).maybeSingle()),
        q(sb.from('profile_details').select('*').eq('user_id', uid).maybeSingle()).catch(() => null),
        q(sb.from('lists').select(`id, title, occasion, items(count), ${LG}`).or(`owner_id.eq.${uid},for_user_id.eq.${uid}`).order('created_at', { ascending: false })).then(withGroups),
        q(sb.from('gift_history').select('*').eq('giver_id', me.id).eq('recipient_id', uid).order('year', { ascending: false }).order('created_at', { ascending: false })).catch(() => []),
        q(sb.from('reservations').select('item_id, it:item_id(id, title, price, image_url, list_id, list:list_id(owner_id))').eq('user_id', me.id)).catch(() => [])
      ]);
      if (gen !== renderGen) return;
      if (!pr) { shell({ title: 'Fiche', back: '#/' }).innerHTML = '<div class="card empty"><p>Cette personne n’existe pas, ou ne partage rien avec toi.</p></div>'; return; }
      const ids = lists.map((l) => l.id);
      const ideas = ids.length ? await q(sb.from('items').select('id, title, price, image_url, list_id').in('list_id', ids).order('created_at', { ascending: false }).limit(8)).catch(() => []) : [];
      if (gen !== renderGen) return;
      const mine = resv.filter((r) => r.it && r.it.list?.owner_id === uid).map((r) => r.it);
      const done = new Set(hist.map((h) => h.title.toLowerCase()));
      const todo = mine.filter((i) => !done.has(String(i.title).toLowerCase()));
      const total = todo.reduce((t, i) => t + (px(i) || 0), 0);
      const dd = pr.birthday ? daysToBirthday(pr.birthday) : null;
      const name = pr.first_name || '?';
      const thumbs = (arr) => `<div class="thumbs">${arr.map((i) => `<a class="thumb" href="#/list/${i.list_id}" aria-label="${esc(i.title)}"><span class="timg">${safeUrl(i.image_url) ? `<img src="${esc(i.image_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ICONS.gift}${px(i) != null ? `<b class="tprice">${eur(i.price)}</b>` : ''}</span><small>${esc(i.title)}</small></a>`).join('')}</div>`;
      const v = shell({ title: name, back: '#/' });
      v.innerHTML = `
        <div class="card"><div class="row">${avatarHtml({ first_name: name, avatar_url: pr.avatar_url })}<div class="grow"><strong class="pname">${esc(name)}</strong>${pr.birthday ? `<small class="pgroups">Anniversaire : ${fmtDay(pr.birthday)}${dd != null ? ` · dans ${dd} jour${dd > 1 ? 's' : ''}` : ''}</small>` : ''}</div></div></div>

        <h2 class="section-title">À vérifier avant de payer</h2>
        <div class="card checklist">
          ${['Taille et pointure relues ci-dessous', 'Allergies et « à éviter » relus', 'Pas déjà offert (historique plus bas)', 'Prix et option retour vérifiés'].map((t) => `<label class="check"><input type="checkbox"> ${t}</label>`).join('')}
          <details class="more"><summary>Conseils avant de payer</summary><ul>${BEFORE_PAY.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>
        </div>

        <h2 class="section-title">Sa fiche</h2>
        <div class="card">${ficheBody(det, name)}</div>

        <h2 class="section-title">Ses idées</h2>
        ${lists.length ? `<div class="plists" style="margin-bottom:10px">${lists.map((l) => `<a class="pl" href="#/list/${l.id}">${esc(l.title)}${l.grp?.name ? ' · ' + esc(l.grp.name) : ''} <b>${l.items?.[0]?.count ?? 0}</b></a>`).join('')}</div>${ideas.length ? thumbs(ideas) : ''}` : '<div class="card empty"><p>Aucune liste partagée avec toi.</p></div>'}

        ${todo.length ? `<h2 class="section-title">Ce que tu as réservé pour ${esc(name)}</h2>
        <div class="card">${todo.map((i) => `<div class="rrow"><a href="#/list/${i.list_id}">${esc(i.title)}</a><b>${px(i) != null ? eur(i.price) : '—'}</b><button class="btn small" data-act="gh-done" data-id="${i.id}" data-t="${esc(i.title)}" data-price="${px(i) ?? ''}" data-occ="${esc(i.list?.title || '')}">Offert</button></div>`).join('')}
        <div class="rtotal"><span>Total</span><strong>${eur(total)}</strong></div></div>` : ''}

        <h2 class="section-title">Déjà offert par toi</h2>
        <div class="card">
          ${hist.length ? hist.map((h) => `<div class="rrow"><span class="hy">${h.year}</span><span class="grow">${esc(h.title)}</span><button class="icon-btn" data-act="gh-del" data-id="${h.id}" aria-label="Retirer">×</button></div>`).join('') : '<p class="muted">Rien d’enregistré. Note ici ce que tu as déjà offert pour ne pas le refaire.</p>'}
          <form id="ghForm" class="two" style="margin-top:10px"><label>Cadeau<input name="t" required maxlength="160" placeholder="Ex : plaid gris"></label><label>Année<input name="y" type="number" inputmode="numeric" min="2000" max="2100" value="${new Date().getFullYear()}"></label><button class="btn primary" type="submit" style="grid-column:1/-1">Ajouter à l’historique</button></form>
        </div>`;
      $('#ghForm', v).onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target, t = f.elements.t.value.trim();
        if (!t) return;
        try { await q(sb.from('gift_history').insert({ recipient_id: uid, title: t, year: Number(f.elements.y.value) || new Date().getFullYear() })); refresh(); } catch (er) { fail(er); }
      };
    } catch (e) { fail(e); if (gen === renderGen) shell({ title: 'Fiche', back: '#/' }).innerHTML = errBox; }
  }

  /* ------------------------------------------------------------ profil */
  const PICKS = {
    tastes: ['Bleu', 'Vert', 'Rose', 'Noir', 'Blanc', 'Beige', 'Rouge', 'Jaune', 'Violet', 'Pastel', 'Casual', 'Chic', 'Streetwear', 'Sportswear', 'Vintage', 'Minimaliste', 'Bohème', 'Gothique', 'Kawaii'],
    hobbies: ['Lecture', 'Écriture', 'Jeux vidéo', 'Jeux de société', 'Cuisine', 'Pâtisserie', 'Sport', 'Salle de sport', 'Course à pied', 'Randonnée', 'Yoga', 'Danse', 'Musique', 'Chant', 'Cinéma', 'Séries', 'Dessin', 'Peinture', 'Photo', 'Couture', 'Tricot', 'Bricolage', 'Jardinage', 'Plantes', 'Voyages', 'Animaux', 'Mode', 'Beauté', 'Collections'],
    allergies: ['Gluten', 'Lactose', 'Fruits à coque', 'Arachides', 'Œufs', 'Fruits de mer', 'Nickel', 'Parfums', 'Latex', 'Laine'],
    dislikes: ['Parfum', 'Bijoux fantaisie', 'Vêtements', 'Peluches', 'Bougies', 'Cartes cadeaux', 'Chocolat', 'Alcool', 'Objets de déco', 'Gadgets', 'Doublons']
  };
  /* ---- Maison et fondamentaux : suggestions toutes prêtes ---- */
  const SZ_COUETTE = ['140×200', '200×200', '220×240', '240×260', '260×240', '260×300'];
  const HOME_ONE = {
    bed: ['90 cm', '120 cm', '140 cm', '160 cm', '180 cm', '200 cm'],
    duvet: SZ_COUETTE,
    duvet_thick: ['Été', 'Mi-saison', 'Hiver', '4 saisons'],
    cover: SZ_COUETTE,
    fitted: ['90×190', '90×200', '120×190', '140×190', '140×200', '160×200', '180×200', '200×200'],
    pillow: ['40×60', '50×70', '60×60', '65×65', '40×40'],
    pillowcase: ['40×60', '50×70', '60×60', '65×65', '40×40'],
    cushion_size: ['30×50', '40×40', '45×45', '50×50', '60×60'],
    throw: ['130×170', '150×200', '180×220', '200×220'],
    sofa: ['Fauteuil', '2 places', '3 places', '4 places', 'Angle'],
    curtains: ['80 cm', '100 cm', '140 cm', '180 cm', '240 cm'],
    phone: ['iPhone 17', 'iPhone 16', 'iPhone 15', 'iPhone 14', 'Galaxy S26', 'Galaxy S25', 'Pixel 10', 'Xiaomi']
  };
  Object.assign(PICKS, {
    cushion_style: ['Neutre', 'Pastel', 'Coloré', 'Velours', 'Lin', 'Imprimé', 'Bohème', 'Scandinave'],
    bath: ['Serviette 50×100', 'Serviette 70×140', 'Drap de bain 100×150', 'Gant de toilette', 'Peignoir'],
    colors_like: ['Bleu', 'Vert', 'Rose', 'Noir', 'Blanc', 'Beige', 'Rouge', 'Jaune', 'Violet', 'Gris', 'Marron', 'Orange', 'Pastel'],
    colors_avoid: ['Bleu', 'Vert', 'Rose', 'Noir', 'Blanc', 'Beige', 'Rouge', 'Jaune', 'Violet', 'Gris', 'Marron', 'Orange', 'Fluo'],
    brands: ['Zara', 'H&M', 'Kiabi', 'Decathlon', 'Sephora', 'Fnac', 'Amazon', 'IKEA', 'Maisons du Monde', 'Nature & Découvertes', 'Leroy Merlin', 'Action']
  });
  /* taille du lit → tailles de linge couramment associées (indicatif, modifiable) */
  const BED_AUTO = {
    '90 cm': { duvet: '140×200', cover: '140×200', fitted: '90×190' },
    '120 cm': { duvet: '200×200', cover: '200×200', fitted: '120×190' },
    '140 cm': { duvet: '220×240', cover: '220×240', fitted: '140×190' },
    '160 cm': { duvet: '240×260', cover: '240×260', fitted: '160×200' },
    '180 cm': { duvet: '260×240', cover: '260×240', fitted: '180×200' },
    '200 cm': { duvet: '260×240', cover: '260×240', fitted: '200×200' }
  };
  const HOME_ROWS = [['bed', 'Lit'], ['duvet', 'Couette'], ['duvet_thick', 'Épaisseur de la couette'], ['cover', 'Housse de couette'], ['fitted', 'Drap-housse'], ['pillow', 'Oreiller'], ['pillowcase', 'Taie d’oreiller'], ['cushion_size', 'Coussins'], ['cushion_style', 'Style des coussins'], ['throw', 'Plaid'], ['sofa', 'Canapé'], ['curtains', 'Rideaux (largeur de la fenêtre)'], ['bath', 'Linge de bain']];
  const oneChips = (name, value, auto) => {
    const v = String(value || '').trim(), has = HOME_ONE[name].includes(v);
    return `<div class="picks one" data-one="${name}" ${auto ? 'data-auto="1"' : ''}>${HOME_ONE[name].map((o) => `<button type="button" class="chip ${o === v ? 'on' : ''}" data-ov="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      <input name="${name}_x" placeholder="Autre…" value="${esc(has ? '' : v)}">`;
  };
  const oneValue = (f, name) => ($(`[data-one="${name}"] .chip.on`, f)?.dataset.ov) || f.elements[name + '_x'].value.trim() || null;
  const splitList = (t) => String(t || '').split(/\s*[,;]\s*/).filter(Boolean);
  const picker = (name, value) => {
    const cur = splitList(value);
    const low = PICKS[name].map((o) => o.toLowerCase());
    const extra = cur.filter((c) => !low.includes(c.toLowerCase())).join(', ');
    return `<div class="picks" data-pick="${name}">${PICKS[name].map((o) => `<button type="button" class="chip ${cur.some((c) => c.toLowerCase() === o.toLowerCase()) ? 'on' : ''}" data-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      <input name="${name}_x" placeholder="Autre… (sépare par des virgules)" value="${esc(extra)}">`;
  };
  const pickValue = (f, name) => {
    const on = $$('[data-pick="' + name + '"] .chip.on', f).map((c) => c.dataset.opt);
    return [...on, ...splitList(f.elements[name + '_x'].value)].join(', ') || null;
  };

  /* ---- Ma fiche : mesures → tailles par vêtement (indicatif, ça varie selon les marques) ---- */
  const LETTERS = { 32: 'XXS', 34: 'XXS', 36: 'XS', 38: 'S', 40: 'M', 42: 'L', 44: 'XL', 46: 'XXL', 48: '3XL', 50: '4XL', 52: '5XL' };
  const frFrom = (cm, base, step) => Math.min(52, Math.max(32, 34 + Math.round((cm - base) / step) * 2));
  const L2 = (n) => (LETTERS[n] ? `${LETTERS[n]} (${n})` : String(n));
  const CUPS = [[12, 'A'], [14, 'B'], [16, 'C'], [18, 'D'], [20, 'E'], [22, 'F'], [24, 'G'], [26, 'H']];
  const CM_MAIN = [['height', 'Taille debout'], ['chest', 'Tour de poitrine'], ['under', 'Sous la poitrine'], ['waist', 'Taille naturelle'], ['hips', 'Hanches'], ['inseam', 'Entrejambe (au sol)'], ['calf', 'Tour de mollet'], ['wristcm', 'Tour de poignet'], ['finger', 'Doigt (mm)'], ['foot', 'Pied (longueur)']];
  const CM_MORE = [['shoulders', 'Épaules'], ['arm', 'Tour de bras'], ['sleeve', 'Longueur de manche'], ['back', 'Longueur du dos'], ['neck', 'Tour de cou'], ['thigh', 'Tour de cuisse'], ['navel', 'Nombril']];
  const CM_ALL = [...CM_MAIN, ...CM_MORE];
  const ROWS = [['top', 'Hauts, pulls, chemises', 'M, L (42)…'], ['jacket', 'Vestes et blazers', 'L (42)'], ['bottom', 'Pantalons et jeans', '40 · W30 L30'], ['skirt', 'Jupes', '40', 'f'], ['dress', 'Robes', '40 à 42', 'f'], ['bra', 'Soutien-gorge', '80D · 95D', 'f'], ['shoe_size', 'Chaussures', '39'], ['boots', 'Bottes', 'Tige stretch'], ['wrist', 'Bracelets et montres', '17,5 à 18'], ['ring', 'Bague', '54 à 55'], ['other', 'Autre', 'Col de chemise, tour de tête…']];

  const ADVICE = {
    'Sablier': ['Marque ta taille : cache-cœur, portefeuille, robes ceinturées, tailles hautes.', 'Pantalons : taille haute, coupe droite ou évasée. Prends la taille qui passe aux hanches, puis fais reprendre à la taille si ça baille.', 'Évite les coupes sans taille (robe sac, pulls très larges et courts) : elles gomment ta silhouette.', 'Hauts ajustés ou fluides rentrés, vestes cintrées qui marquent la taille.'],
    'Poire': ['Attire le regard vers le haut : col bateau, manches à volants, couleurs claires ou imprimés en haut.', 'Bas plus sobres : jupes trapèze, pantalons droits ou évasés en matière fluide.', 'Vestes qui finissent avant ou au-dessus des hanches, épaules structurées.'],
    'Triangle inversé': ['Équilibre vers le bas : jupes évasées, plissées ou à volants, pantalons larges ou à poches.', 'Hauts simples : col en V ou rond, tons unis, évite les épaulettes et les volants en haut.', 'Robes évasées à partir de la taille.'],
    'Rectangle': ['Crée des courbes : ceintures, peplum, cache-cœur, volants, superpositions.', 'Jupes et pantalons avec volume ou poches aux hanches.', 'Robes cintrées ou à smocks plutôt que droites.']
  };
  const BEFORE_PAY = ['Compare tes trois chiffres (poitrine, taille, hanches) au tableau de la marque, pas à ta taille habituelle.', 'Pantalon : regarde d’abord les hanches, puis la matière. Sans stretch, prends la taille au-dessus plutôt que de forcer.', 'Soutien-gorge : la bande reste horizontale dans le dos et les bonnets ne débordent pas.', 'Garde le ticket ou l’option retour gratuit pour tout achat en ligne.', 'Refais tes mesures tous les 1 à 3 mois, le matin à jeun.'];

  function calcAll(cut, c, shoe) {
    const n = (k) => Number(String(c[k] || '').replace(',', '.')) || 0;
    const rows = {}, info = [], tips = [];
    let advice = null;
    if (cut === 'h') {
      const letter = (v, cuts) => { const i = cuts.findIndex((x) => v < x); return ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'][i === -1 ? 6 : i]; };
      if (n('chest')) { rows.top = rows.jacket = `${letter(n('chest'), [88, 96, 104, 112, 120, 128])} · EU ${Math.round(n('chest') / 2)}`; }
      if (n('waist')) rows.bottom = `${letter(n('waist'), [74, 82, 90, 98, 106, 114])} · EU ${Math.round(n('waist') / 2)} · W${Math.round(n('waist') / 2.54)}`;
    } else {
      const haut = n('chest') ? frFrom(n('chest'), 80, 4) : 0;
      const bas = n('hips') ? frFrom(n('hips'), 88, 4) : (n('waist') ? frFrom(n('waist'), 62, 4) : 0);
      if (haut) rows.top = rows.jacket = L2(haut);
      if (bas) {
        const L = n('inseam') ? Math.round((n('inseam') < 73 ? n('inseam') + 6.5 : n('inseam')) / 2.54) : 0;
        rows.bottom = `${bas}${n('waist') ? ` · W${Math.round(n('waist') / 2.54)}` : ''}${L ? ` L${L}` : ''}`;
        rows.skirt = String(bas);
      }
      if (haut || bas) rows.dress = haut && bas && haut !== bas ? `${Math.min(haut, bas)} à ${Math.max(haut, bas)}` : String(haut || bas);
      if (n('chest') && n('under')) {
        const gap = Math.round(n('chest') - n('under'));
        const cup = gap < 12 ? 'AA' : (CUPS.filter(([g]) => gap >= g).pop() || [0, 'A'])[1];
        const back = Math.round(n('under') / 5) * 5;
        rows.bra = `${back}${cup} · ${back + 15}${cup}`;
        info.push(['Bonnet', `${cup} (écart ${gap} cm)`], ['Taille de dos', String(back)]);
      }
      if (n('chest') && n('waist') && n('hips')) {
        const ratio = n('waist') / n('hips');
        const sil = Math.abs(n('hips') - n('chest')) <= 5 ? (n('hips') - n('waist') >= 18 ? 'Sablier' : 'Rectangle') : n('hips') > n('chest') ? 'Poire' : 'Triangle inversé';
        info.push(['Silhouette', sil], ['Taille / hanches', ratio.toFixed(2).replace('.', ',')]); advice = ADVICE[sil];
      }
    }
    if (n('calf')) rows.boots = `Tige ≥ ${String(n('calf')).replace('.', ',')} cm`;
    if (n('wristcm')) rows.wrist = `${String(n('wristcm') + 0.5).replace('.', ',')} à ${String(n('wristcm') + 1).replace('.', ',')}`;
    if (n('finger')) rows.ring = `${n('finger')} à ${n('finger') + 1}`;
    if (n('neck')) info.push(['Col de chemise', `${n('neck') + 1} cm`]);
    if (n('foot')) {
      const p = Math.round((n('foot') + 1) * 1.5);
      if (shoe && Math.abs(p - Number(String(shoe).replace(',', '.'))) >= 2) tips.push(`Pied mesuré (${n('foot')} cm) : ça donne plutôt du ${p}, pas ton ${shoe}. Refais la mesure, talon contre le mur, le soir.`);
      else rows.shoe_size = String(p);
    }
    if (n('inseam') && n('inseam') < 73) tips.push('Entrejambe : pour un pantalon, mesure jusqu’au sol (environ 6 cm de plus que jusqu’à la cheville). J’ai ajouté ça au calcul.');
    if (n('finger')) tips.push('Doigt : mesuré le matin, les doigts sont plus fins. Refais-le en fin d’après-midi avant de commander une alliance.');
    return { rows, info, tips, advice };
  }

  /* Tiroirs : on ouvre ce qu'on veut, le reste reste rangé */
  const drawer = (title, n, inner) => `<details class="drawer"><summary><span>${title}</span>${n ? `<em>${n}</em>` : ''}</summary><div class="dbody">${inner}</div></details>`;
  const drawerOpen = (title, n, inner) => `<details class="drawer"><summary><span>${title}</span>${n ? `<em>${n}</em>` : ''}</summary><div class="dbody">${inner}</div></details>`;

  /* Mes réservations : tous les cadeaux que j'ai pris, avec le total */
  function reservationsHtml(resv) {
    const rows = resv.filter((r) => r.it);
    if (!rows.length) return '';
    const total = rows.reduce((s, r) => s + (px(r.it) || 0), 0);
    const noPrice = rows.filter((r) => px(r.it) == null).length;
    const by = new Map();
    rows.forEach((r) => { const k = r.it.list?.for_name || r.it.list?.owner?.first_name || '?'; (by.get(k) || by.set(k, []).get(k)).push(r); });
    return `<details class="drawer resv"><summary><span>Mes cadeaux à offrir</span><em>${rows.length} · ${eur(total)}</em></summary><div class="dbody">
      ${[...by.entries()].map(([name, rs]) => `<div class="rgroup"><strong>${esc(name)}</strong><span>${eur(rs.reduce((s, r) => s + (px(r.it) || 0), 0))}</span></div>${rs.map((r) => `<div class="rrow"><a href="#/list/${r.it.list?.id}">${esc(r.it.title)}</a><b>${px(r.it) != null ? eur(r.it.price) : '—'}</b><button class="icon-btn" data-act="unreserve" data-id="${r.item_id}" aria-label="Annuler">${ICONS.trash}</button></div>`).join('')}`).join('')}
      <div class="rtotal"><span>Total</span><strong>${eur(total)}</strong></div>${noPrice ? `<small>${noPrice} cadeau${noPrice > 1 ? 'x' : ''} sans prix, non compté${noPrice > 1 ? 's' : ''}.</small>` : ''}
    </div></details>`;
  }

  const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoDay(new Date(y, m - 1, d + n)); };
  const fmtDayY = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  /* ---- historique : cadeaux offerts / reçus (les reçus n’apparaissent qu’à la date choisie par le donneur) ---- */
  async function viewHistorique(quiet) {
    const gen = ++renderGen;
    const v = shell({ title: 'Historique', back: '#/settings', tab: 'profile' });
    if (!quiet) v.innerHTML = loading;
    try {
      const rows = await q(sb.from('gifts').select('id, title, price, occasion, given_on, visible_on, giver_id, giver_name, recipient_id, recipient_name, confirmed, thanks_at, thanks_msg, image_url, recip:recipient_id(first_name), giv:giver_id(first_name)').order('given_on', { ascending: false }));
      if (gen !== renderGen) return;
      const today = isoDay(new Date());
      const given = rows.filter((g) => g.giver_id === me.id), got = rows.filter((g) => g.recipient_id === me.id && g.giver_id !== me.id);
      const row = (g, mine) => {
        const other = mine ? (g.recip?.first_name || g.recipient_name || '?') : (g.giv?.first_name || g.giver_name || '?');
        const decl = mine && !g.confirmed;
        let note = '', btns = '';
        if (mine && g.visible_on > today) note += `<small class="gwait">${esc(other)} le verra le ${fmtDayY(g.visible_on)}</small>`;
        if (decl) { note += `<small class="gwait">Déclaré par ${esc(other)} : c’est bien toi ?</small>`; btns = `<button class="btn small primary" data-act="gift-ok" data-id="${g.id}" data-price="${g.price ?? ''}">Confirmer</button><button class="btn small" data-act="gift-del" data-id="${g.id}" data-decl="1">Retirer</button>`; }
        else if (mine) { if (g.thanks_at) note += `<small class="gwait">${esc(other)} t’a dit merci 💛${g.thanks_msg ? ' : « ' + esc(g.thanks_msg) + ' »' : ''}</small>`; btns = `<button class="icon-btn" data-act="gift-del" data-id="${g.id}" aria-label="Remettre dans la liste" title="Remettre dans la liste">×</button>`; }
        else if (g.giver_id) btns = g.thanks_at ? '<small class="gwait">Merci envoyé 💛</small>' : `<button class="btn small" data-act="thanks-open" data-id="${g.id}" data-t="${esc(g.title)}">Dire merci</button>`;
        return `<div class="card grow2"><div class="grow"><strong>${esc(g.title)}</strong><small>${mine ? 'Pour ' : 'De la part de '}${esc(other)}${g.occasion ? ' · ' + esc(g.occasion) : ''} · ${fmtDayY(g.given_on)}${g.price != null ? ' · ' + eur(g.price) : ''}</small>${note}</div><div class="gbtns">${btns}</div></div>`;
      };
      const sec = (t, arr, mine, empty) => `<h2 class="section-title">${t}</h2>${arr.length ? arr.map((g) => row(g, mine)).join('') : `<div class="card empty"><p>${empty}</p></div>`}`;
      v.innerHTML = `<button class="card bilan-link" data-act="recv-all" style="width:100%;text-align:left;font:inherit"><strong>Cocher ce qu’on m’a offert</strong><small>Tes envies reçues quittent ta liste et rejoignent l’historique</small></button>`
        + sec('Offerts par toi', given, true, 'Sur un cadeau que tu as réservé, appuie sur « Offert » une fois le cadeau donné : il vient ici.') + sec('Reçus', got, false, 'Les cadeaux qu’on t’a offerts apparaîtront ici.');
    } catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }

  /* ---- « On m’a offert » : la propriétaire range ce qu’elle a reçu (le donneur peut confirmer ou retirer) ---- */
  async function recvModal(items, occ) {
    const mem = await q(sb.from('group_members').select('user_id, p:user_id(first_name)')).catch(() => []);
    const seen = new Set();
    const ppl = mem.filter((r) => r.user_id !== me.id && r.p?.first_name && !seen.has(r.user_id) && seen.add(r.user_id)).map((r) => ({ id: r.user_id, name: r.p.first_name }));
    const opts = `<option value="">De la part de…</option>${ppl.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}<option value="?">Quelqu’un d’autre</option>`;
    ui.recv = items;
    openModal(items.length === 1 ? 'On me l’a offert' : 'Ce qu’on t’a offert', `<p class="fiche-item"><small>${items.length > 1 ? 'Coche ce que tu as reçu et dis de la part de qui. ' : ''}Ça le retire de ta liste et le range dans ton historique. La personne est prévenue et peut confirmer ou retirer.</small></p>
      <label>Pour quel événement ?<input name="occ" maxlength="80" value="${esc(occ || '')}" placeholder="Noël, anniversaire…"></label>
      <label style="display:block;margin-top:10px">Date<input name="on" type="date" value="${isoDay(new Date())}"></label>
      <div class="recvlist">${items.length ? items.map((i) => `<div class="recv"><label><input type="checkbox" data-id="${i.id}" ${items.length === 1 ? 'checked' : ''}><span>${esc(i.title)}</span></label><select data-who="${i.id}">${opts}</select></div>`).join('') : '<div class="card empty"><p>Aucun cadeau dans tes listes pour l’instant.</p></div>'}</div>
      ${items.length ? '<button class="btn primary block" data-act="recv-go">Ranger dans mon historique</button>' : ''}`);
  }
  const ownWishItems = async () => {
    const ls = await q(sb.from('lists').select('id, for_user_id, for_name').eq('owner_id', me.id));
    const ids = ls.filter((l) => !l.for_user_id && !l.for_name).map((l) => l.id);
    return ids.length ? await q(sb.from('items').select('id, title, price, image_url, list_id').in('list_id', ids).order('created_at', { ascending: false })) : [];
  };
  // Période où l’on a reçu des cadeaux : après Noël, ou juste après son anniversaire.
  function recvPeriod() {
    const t = new Date(), md = (t.getMonth() + 1) * 100 + t.getDate();
    if (md >= 1226 || md <= 131) return { occ: 'Noël', key: 'noel' + (md <= 131 ? t.getFullYear() - 1 : t.getFullYear()) };
    const b = profile?.birthday;
    if (b) { const [, m, d] = b.split('-').map(Number); const diff = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(t.getFullYear(), m - 1, d)) / 864e5); if (diff >= 1 && diff <= 14) return { occ: 'Anniversaire', key: 'anniv' + t.getFullYear() }; }
    return null;
  }
  function recvCard(mine) {
    const per = recvPeriod();
    if (!per || !mine.some((l) => !l.for_user_id && !l.for_name && (l.items?.[0]?.count ?? 0) > 0)) return '';
    try { if (localStorage.getItem('recvHide:' + per.key) === '1') return ''; } catch { /* sans effet */ }
    return `<button class="card bilan-link recvcard" data-act="recv-all" data-occ="${esc(per.occ)}" data-key="${per.key}" style="width:100%;text-align:left;font:inherit"><strong>${per.occ === 'Noël' ? 'Noël est passé' : 'Ton anniversaire est passé'} : qu’est-ce qu’on t’a offert ?</strong><small>Coche tes cadeaux reçus : ils quittent ta liste et rejoignent ton historique.</small></button>`;
  }

  async function viewBilan(quiet) {
    const gen = ++renderGen;
    const fromSet = ui.bilanFrom === 'settings';
    const v = shell({ title: 'Bilan de l’année', back: fromSet ? '#/settings' : '#/budget', tab: fromSet ? 'profile' : 'budget' });
    if (!quiet) v.innerHTML = loading;
    try {
      const year = ui.bilanYear || new Date().getFullYear();
      const rows = await q(sb.from('gift_history').select('id, title, price, occasion, recipient_id, who:recipient_id(first_name)').eq('giver_id', me.id).eq('year', year));
      const yrs = await q(sb.from('gift_history').select('year').eq('giver_id', me.id));
      const gAll = await q(sb.from('gifts').select('title, price, occasion, given_on, recipient_name, recip:recipient_id(first_name)').eq('giver_id', me.id).eq('confirmed', true)).catch(() => []);
      gAll.filter((g) => Number(g.given_on.slice(0, 4)) === year).forEach((g) => rows.push({ title: g.title, price: g.price, occasion: g.occasion, who: { first_name: g.recip?.first_name || g.recipient_name } }));
      gAll.forEach((g) => yrs.push({ year: Number(g.given_on.slice(0, 4)) }));
      if (gen !== renderGen) return;
      const years = [...new Set([new Date().getFullYear(), ...yrs.map((r) => r.year)])].sort((a, b) => b - a);
      const total = rows.reduce((t, r) => t + Number(r.price || 0), 0);
      const grp = (key, label) => {
        const m = new Map();
        rows.forEach((r) => { const k = key(r) || 'Autre'; const o = m.get(k) || { n: 0, t: 0 }; o.n++; o.t += Number(r.price || 0); m.set(k, o); });
        return [...m].sort((a, b) => b[1].t - a[1].t).map(([k, o]) => ({ k, ...o }));
      };
      const bars = (arr) => { const mx = Math.max(1, ...arr.map((a) => a.t)); return arr.map((a) => `<div class="brow"><div class="rgroup"><strong>${esc(a.k)}</strong><span>${eur(a.t)} · ${a.n} cadeau${a.n > 1 ? 'x' : ''}</span></div><span class="bar"><i style="width:${(a.t / mx) * 100}%"></i></span></div>`).join(''); };
      v.innerHTML = `<div class="seg" style="margin-bottom:10px">${years.map((y) => `<button type="button" class="chip ${y === year ? 'on' : ''}" data-act="byear" data-y="${y}">${y}</button>`).join('')}</div>
        <div class="card bsum"><div><small>Dépensé</small><strong>${eur(total)}</strong></div><div><small>Cadeaux offerts</small><strong>${rows.length}</strong></div></div>
        ${rows.length ? `<h2 class="section-title">Par personne</h2><div class="card">${bars(grp((r) => r.who?.first_name))}</div>
        <h2 class="section-title">Par événement</h2><div class="card">${bars(grp((r) => r.occasion))}</div>` : '<div class="card empty"><p>Rien pour ' + year + '. Sur la fiche d’un proche, appuie sur « Offert » une fois le cadeau donné : il apparaîtra ici.</p></div>'}`;
    } catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }

  /* ---- médailles ---- */
  const MEDAL_GROUPS = [['collection', 'Collection'], ['offrir', 'Offrir'], ['organisation', 'Organisation']];
  const MEDALS = [
    ['collection-01-graine-d-idees', 'collection', 'Graine d’idées', 'items', 10, '10 cadeaux', 'Ajoute 10 cadeaux à tes listes.'],
    ['collection-02-premier-carnet', 'collection', 'Premier carnet', 'items', 20, '20 cadeaux', 'Ajoute 20 cadeaux à tes listes.'],
    ['collection-03-belle-collection', 'collection', 'Belle collection', 'items', 50, '50 cadeaux', 'Ajoute 50 cadeaux à tes listes.'],
    ['collection-04-grande-collection', 'collection', 'Grande collection', 'items', 100, '100 cadeaux', 'Ajoute 100 cadeaux à tes listes.'],
    ['collection-05-bibliotheque-de-reves', 'collection', 'Bibliothèque de rêves', 'items', 200, '200 cadeaux', 'Ajoute 200 cadeaux à tes listes.'],
    ['collection-06-legende-des-envies', 'collection', 'Légende des envies', 'items', 500, '500 cadeaux', 'Ajoute 500 cadeaux à tes listes.'],
    ['offrir-01-premier-geste', 'offrir', 'Premier geste', 'res', 1, '1 réservé', 'Réserve ton premier cadeau pour quelqu’un.'],
    ['offrir-02-hotte-pleine', 'offrir', 'Hotte pleine', 'res', 10, '10 réservés', 'Réserve 10 cadeaux pour tes proches.'],
    ['offrir-03-traineau-charge', 'offrir', 'Traîneau chargé', 'res', 25, '25 réservés', 'Réserve 25 cadeaux pour tes proches.'],
    ['offrir-04-grand-coeur', 'offrir', 'Grand cœur', 'res', 50, '50 réservés', 'Réserve 50 cadeaux pour tes proches.'],
    ['organisation-01-premier-lot', 'organisation', 'Premier lot', 'lot', 1, 'Un lot', 'Réserve plusieurs cadeaux d’un coup avec « Composer un lot ».'],
    ['organisation-02-chasse-aux-liens', 'organisation', 'Chasse aux liens', 'links', 10, '10 liens', 'Ajoute 10 cadeaux avec un lien.'],
    ['organisation-03-fiche-complete', 'organisation', 'Fiche complète', 'fiche', 1, 'Ta fiche', 'Remplis ta fiche : tailles, goûts et maison.'],
    ['organisation-04-esprit-d-equipe', 'organisation', 'Esprit d’équipe', 'groups', 1, 'Un groupe', 'Crée ou rejoins un groupe.'],
    ['organisation-05-tribu-au-complet', 'organisation', 'Tribu au complet', 'tribu', 1, '4 personnes', 'Fais partie d’un groupe d’au moins 4 personnes.'],
    ['organisation-06-tous-ensemble', 'organisation', 'Tous ensemble', 'pot', 1, 'Une cagnotte', 'Participe à une cagnotte.'],
    ['organisation-07-pensee-pour-un-proche', 'organisation', 'Pensée pour un proche', 'proche', 1, 'Une liste', 'Fais une liste pour quelqu’un qui n’a pas de compte.'],
    ['collection-07-montagne-d-idees', 'collection', 'Montagne d’idées', 'items', 300, '300 cadeaux', 'Ajoute 300 cadeaux à tes listes.'],
    ['collection-08-mille-et-une-envies', 'collection', 'Mille et une envies', 'items', 1000, '1 000 cadeaux', 'Ajoute 1 000 cadeaux à tes listes.'],
    ['collection-09-coups-de-coeur', 'collection', 'Coups de cœur', 'favs', 10, '10 cœurs', 'Mets 10 cœurs sur des cadeaux de tes listes.'],
    ['collection-10-range-en-listes', 'collection', 'Rangé en listes', 'lists', 5, '5 listes', 'Crée 5 listes.'],
    ['offrir-05-hotte-legendaire', 'offrir', 'Hotte légendaire', 'res', 100, '100 réservés', 'Réserve 100 cadeaux pour tes proches.'],
    ['offrir-06-porte-bonheur', 'offrir', 'Porte-bonheur', 'eur', 500, '500 €', 'Réserve pour 500 € de cadeaux au total.', ' €'],
    ['offrir-07-cagnotte-lancee', 'offrir', 'Cagnotte lancée', 'potstart', 1, 'Une cagnotte', 'Propose une cagnotte pour un gros cadeau.'],
    ['organisation-08-tribu-fondee', 'organisation', 'Tribu fondée', 'owned', 1, 'Un groupe', 'Crée un groupe.'],
    ['organisation-09-grande-tribu', 'organisation', 'Grande tribu', 'grande', 1, '8 personnes', 'Fais partie d’un groupe d’au moins 8 personnes.'],
    ['organisation-10-grande-discussion', 'organisation', 'Grande discussion', 'msgs', 10, '10 messages', 'Écris 10 messages dans les discussions de cadeaux.'],
    ['organisation-11-fete-organisee', 'organisation', 'Fête organisée', 'events', 1, 'Un événement', 'Crée un événement dans un groupe.'],
    ['organisation-12-memoire-d-elephant', 'organisation', 'Mémoire d’éléphant', 'history', 5, '5 offerts', 'Marque 5 cadeaux comme offerts dans ton historique.'],
    ['organisation-13-visage-connu', 'organisation', 'Visage connu', 'avatar', 1, 'Ta photo', 'Ajoute une photo de profil.'],
    ['organisation-14-toujours-prevenu', 'organisation', 'Toujours prévenu', 'push', 1, 'Notifications', 'Active les notifications du téléphone dans Réglages.'],
    ['collection-11-premier-dossier', 'collection', 'Premier dossier', 'folders', 1, 'Un dossier', 'Crée un dossier dans une de tes listes.'],
    ['collection-12-bien-range', 'collection', 'Bien rangé', 'folders', 5, '5 dossiers', 'Crée 5 dossiers pour ranger tes listes.'],
    ['offrir-08-cadeau-remis', 'offrir', 'Cadeau remis', 'given', 1, '1 offert', 'Marque ton premier cadeau comme offert.'],
    ['offrir-09-tournee-de-cadeaux', 'offrir', 'Tournée de cadeaux', 'given', 10, '10 offerts', 'Marque 10 cadeaux comme offerts.'],
    ['offrir-10-merci', 'offrir', 'Merci !', 'thanks', 1, 'Un merci', 'Dis merci pour un cadeau que tu as reçu.'],
    ['organisation-15-a-plusieurs-mains', 'organisation', 'À plusieurs mains', 'coedit', 1, 'Une liste', 'Modifie une liste avec quelqu’un d’autre.'],
    ['organisation-16-mon-petit-nom', 'organisation', 'Mon petit nom', 'aliases', 1, 'Un surnom', 'Donne un surnom à un groupe, rien que pour toi.'],
    ['organisation-17-secret-bien-garde', 'organisation', 'Secret bien gardé', 'secrets', 1, 'Une liste secrète', 'Crée une liste secrète protégée par un code.']
  ].map(([id, g, n, stat, min, lab, d, u]) => ({ id, g, n, stat, min, lab, d, u: u || '' }));
  const medDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const medImg = (m, w = 92) => `<img src="medailles/${m.id}.webp" alt="" width="${w}" height="${w}" loading="lazy" decoding="async">`;
  let badgeStats = null, badgeBusy = false, badgeLast = 0, badgeTimer = null;
  async function badgeCheck(force) {
    if (!me || !profile || badgeBusy || (!force && Date.now() - badgeLast < 4000)) return badgeStats;
    badgeBusy = true; badgeLast = Date.now();
    try {
      const st = await q(sb.rpc('my_badge_stats'));
      badgeStats = st;
      const have = profile.badges || {};
      const today = new Date().toISOString().slice(0, 10);
      const won = MEDALS.filter((m) => !have[m.id] && (st[m.stat] || 0) >= m.min);
      // première vérification : les médailles déjà méritées sont rangées sans fanfare
      if (won.length || !have._init) {
        const next = { ...have, _init: true };
        won.forEach((m) => { next[m.id] = today; });
        await q(sb.from('profiles').update({ badges: next }).eq('id', me.id));
        profile.badges = next;
        if (have._init && won.length) badgePop(won);
      }
    } catch { /* hors ligne */ }
    badgeBusy = false;
    return badgeStats;
  }
  const badgeSoon = () => { clearTimeout(badgeTimer); badgeTimer = setTimeout(() => badgeCheck(), 1500); };
  // Médaille gagnée : animation plein écran (médaille qui tourne sur elle-même + confettis), sur n'importe quel écran.
  function badgePop(won) {
    $('.medwin')?.remove();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const queue = won.slice();
    const el = document.createElement('div');
    el.className = 'medwin' + (calm ? ' calm' : '');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Médaille débloquée');
    document.body.appendChild(el);
    const COLORS = ['#8b1d2c', '#e3b84b', '#2f7d4f', '#f3e6cf', '#c0442f', '#1f5f8b'];
    const confetti = () => {
      if (calm) return '';
      let h = '';
      for (let i = 0; i < 46; i++) {
        const left = Math.random() * 100, d = (Math.random() * 1.2).toFixed(2), t = (2.6 + Math.random() * 2).toFixed(2), r = Math.round(Math.random() * 360), w = 6 + Math.round(Math.random() * 6);
        h += `<i style="left:${left.toFixed(1)}%;background:${COLORS[i % COLORS.length]};width:${w}px;height:${Math.round(w * 1.6)}px;animation-delay:${d}s;animation-duration:${t}s;--r:${r}deg"></i>`;
      }
      return `<div class="confetti" aria-hidden="true">${h}</div>`;
    };
    const next = () => {
      const m = queue.shift();
      if (!m) { el.classList.remove('on'); setTimeout(() => el.remove(), 350); return; }
      el.classList.remove('on'); void el.offsetWidth;
      el.innerHTML = `${confetti()}<div class="medwin-card"><div class="coin">${medImg(m, 190)}</div>
        <p class="medwin-t">Médaille débloquée !</p><h2>${esc(m.n)}</h2><p class="medwin-d">${esc(m.d)}</p>
        <button type="button" class="btn primary block" data-w="ok">${queue.length ? 'Voir la suivante' : 'Super !'}</button>
        <button type="button" class="link" data-w="see">Voir mes médailles</button></div>`;
      el.classList.add('on');
    };
    el.onclick = (e) => {
      const b = e.target.closest('[data-w]');
      if (b && b.dataset.w === 'see') { el.remove(); if (window.GPREVIEW) return; location.hash = '#/profile'; return; }
      if (b || e.target === el) next();
    };
    next();
  }
  function medalsHtml() {
    const have = profile.badges || {}, st = badgeStats || {};
    const got = MEDALS.filter((m) => have[m.id]);
    const last = got.slice().sort((a, b) => have[b.id].localeCompare(have[a.id]) || MEDALS.indexOf(b) - MEDALS.indexOf(a))[0];
    return `<h2 class="section-title">Mes médailles <span class="medcount">${got.length}/${MEDALS.length}</span></h2>
      <div class="medhero">${last
        ? `<button type="button" class="medfeat" data-act="medal" data-id="${last.id}">${medImg(last, 170)}</button><p class="medcap"><b>Obtenue le ${medDate(have[last.id])}</b><span>${esc(last.n)}</span></p>`
        : '<p class="medcap"><b>Ta première médaille t’attend</b><span>Ajoute un cadeau ou réserve-en un.</span></p>'}</div>
      ${homeDrawer('meds', 'Toutes mes médailles', got.length + '/' + MEDALS.length, MEDAL_GROUPS.map(([g, label]) => {
        const ms = MEDALS.filter((m) => m.g === g);
        return `<details class="drawer meds" open><summary><span>${label}</span><em>${ms.filter((m) => have[m.id]).length}/${ms.length}</em></summary><div class="dbody"><div class="medgrid">${ms.map((m) => `<button type="button" class="med ${have[m.id] ? 'on' : ''}" data-act="medal" data-id="${m.id}">${medImg(m)}<b>${esc(m.n)}</b><small>${esc(m.lab)}</small></button>`).join('')}</div></div></details>`;
      }).join(''))}`;
  }
  function medalModal(id) {
    const m = MEDALS.find((x) => x.id === id);
    if (!m) return;
    const have = (profile.badges || {})[id], n = (badgeStats || {})[m.stat] || 0;
    const prog = !have && m.min > 1 ? `<div class="medbar"><i style="width:${Math.min(100, Math.round(n / m.min * 100))}%"></i></div><p class="muted">${Math.min(n, m.min)}${m.u} sur ${m.min}${m.u} · encore ${Math.max(0, m.min - n)}${m.u}</p>` : '';
    openModal(m.n, `<div class="medbig ${have ? 'on' : ''}">${medImg(m, 220)}</div><p style="text-align:center">${esc(m.d)}</p>${have ? `<p class="muted" style="text-align:center">Obtenue le ${medDate(have)}</p>` : prog}`);
  }

  async function viewProfile(quiet) {
    const gen = ++renderGen;
    const v = shell({ title: 'Mon profil', tab: 'profile', actions: `<a class="icon-btn" href="#/settings" aria-label="Réglages">${ICONS.gear}</a>` });
    if (!quiet) v.innerHTML = loading;
    try {
      const [d0, resv, secretHtml] = await Promise.all([
        q(sb.from('profile_details').select('*').eq('user_id', me.id).maybeSingle()).finally(() => badgeCheck(true)),
        q(sb.from('reservations').select('item_id, it:item_id(id, title, price, store, list:list_id(id, title, for_name, owner:owner_id(first_name)))').eq('user_id', me.id)).catch(() => []),
        secretDrawerHtml().catch(() => '')
      ]);
      const d = d0 || {};
      mySizesCache = d.sizes ? { ...d.sizes, shoe_size: d.shoe_size } : (d.shoe_size ? { shoe_size: d.shoe_size } : {});
      if (gen !== renderGen) return;
      const st = { file: null };
      const sz = d.sizes || {}, hm = d.home || {}, ex = d.extra || {};
      const known = ROWS.some(([k]) => (k === 'shoe_size' ? d.shoe_size : sz[k]));
      const rowInput = ([k, label, ph, only]) => `<label class="${only === 'f' ? 'fem' : ''}">${label}<input name="r_${k}" placeholder="${esc(ph)}" value="${esc(k === 'shoe_size' ? (d.shoe_size || '') : (sz[k] || ''))}"></label>`;
      const cmInput = ([k, l]) => `<label>${l}<input name="cm_${k}" type="number" inputmode="decimal" min="0" max="250" step="0.5" value="${esc(sz['cm_' + k] ?? '')}"></label>`;
      v.innerHTML = `<details class="drawer prof" id="profDrawer" ${ui.profOpen ? 'open' : ''}><summary><span>Mon profil</span><em>${esc(profile.first_name)}</em></summary><div class="dbody"><form id="profForm">
          <div class="row">${avatarHtml(profile)}<div class="btn-row"><button type="button" class="btn small" id="pickAv">${ICONS.camera} Photo de profil</button></div><input type="file" id="avIn" accept="image/*" hidden></div>
          <div class="two"><label>Prénom<input name="first_name" required value="${esc(profile.first_name)}"></label><label>Anniversaire<input name="birthday" type="date" value="${profile.birthday || ''}"></label></div>
          <p class="hint">Cette fiche aide ta famille à te faire plaisir. Elle est montrée (tailles, maison, goûts…) seulement aux groupes où tu l’as autorisé. Tes mesures en cm restent privées.</p>

          ${drawerOpen('Mes tailles', ROWS.filter(([k]) => (k === 'shoe_size' ? d.shoe_size : sz[k])).length, `
          <div class="sizes two-col">${ROWS.map(rowInput).join('')}</div>
          <details class="calcbox">
            <summary>Calculer mes tailles depuis mes mesures</summary>
            <div class="seg" id="cutSeg"><button type="button" class="chip ${sz.cut === 'h' ? '' : 'on'}" data-cut="f">Femme</button><button type="button" class="chip ${sz.cut === 'h' ? 'on' : ''}" data-cut="h">Homme</button></div>
            <p class="muted" style="font-size:.85rem">Mètre souple, en cm, le matin à jeun. Pas besoin de tout remplir.</p>
            <div class="sizes two-col">${CM_MAIN.map(cmInput).join('')}</div>
            <details class="more"><summary>Autres mesures</summary><div class="sizes two-col">${CM_MORE.map(cmInput).join('')}</div></details>
            <div class="calc" id="calc"></div>
            <label class="check tick"><input type="checkbox" name="show_advice" ${sz.show_advice ? 'checked' : ''}> Afficher les conseils (morphologie, avant de payer)</label>
            <div class="advice" id="advice"></div>
          </details>`)}
          ${drawer('Maison', HOME_ROWS.filter(([k]) => hm[k]).length, `<p class="hint">Pour t’offrir du linge ou de la déco à la bonne taille. Les tailles du linge se proposent toutes seules d’après ton lit, et tu peux les changer.</p>
            <small class="blabel">Lit</small>${oneChips('bed', hm.bed)}
            <small class="blabel">Couette</small>${oneChips('duvet', hm.duvet, !hm.duvet)}
            <small class="blabel">Épaisseur de la couette</small>${oneChips('duvet_thick', hm.duvet_thick)}
            <small class="blabel">Housse de couette</small>${oneChips('cover', hm.cover, !hm.cover)}
            <small class="blabel">Drap-housse</small>${oneChips('fitted', hm.fitted, !hm.fitted)}
            <small class="blabel">Oreiller</small>${oneChips('pillow', hm.pillow)}
            <small class="blabel">Taie d’oreiller</small>${oneChips('pillowcase', hm.pillowcase)}
            <small class="blabel">Coussins : dimensions</small>${oneChips('cushion_size', hm.cushion_size)}
            <small class="blabel">Coussins : style ou couleurs</small>${picker('cushion_style', hm.cushion_style)}
            <small class="blabel">Plaid</small>${oneChips('throw', hm.throw)}
            <small class="blabel">Canapé</small>${oneChips('sofa', hm.sofa)}
            <details class="more"><summary>Rideaux et linge de bain</summary>
              <small class="blabel">Rideaux : largeur de la fenêtre</small>${oneChips('curtains', hm.curtains)}
              <small class="blabel">Linge de bain</small>${picker('bath', hm.bath)}</details>`)}
          ${drawer('Mes fondamentaux', [ex.phone, ex.colors_like, ex.colors_avoid, ex.brands].filter(Boolean).length, `<p class="hint">Ta bague, ton bracelet et ton tour de cou sont dans « Mes tailles ».</p>
            <small class="blabel">Modèle de téléphone (pour les coques)</small>${oneChips('phone', ex.phone)}
            <small class="blabel">Couleurs que j’aime</small>${picker('colors_like', ex.colors_like)}
            <small class="blabel">Couleurs à éviter</small>${picker('colors_avoid', ex.colors_avoid)}
            <small class="blabel">Marques et boutiques préférées</small>${picker('brands', ex.brands)}`)}
          ${drawer('Mes goûts', splitList(d.tastes).length, picker('tastes', d.tastes))}
          ${drawer('Mes hobbies', splitList(d.hobbies).length, picker('hobbies', d.hobbies))}
          ${drawer('Allergies', splitList(d.allergies).length, picker('allergies', d.allergies))}
          ${drawer('Ce que je ne veux surtout pas', splitList(d.dislikes).length, picker('dislikes', d.dislikes))}
          <button class="btn primary block" type="submit">Enregistrer</button>
        </form></div></details>
        ${reservationsHtml(resv)}<button class="card bilan-link" data-act="hist-open" style="width:100%;text-align:left;font:inherit"><strong>Historique des cadeaux</strong><small>Ceux que tu as offerts et ceux que tu as reçus</small></button>${secretHtml}
        ${medalsHtml()}
        <p class="muted" style="text-align:center">${esc(me.email || '')}</p>`;
      v.querySelectorAll('details[data-hd]').forEach((d) => d.addEventListener('toggle', () => homeDrawerSave(d.dataset.hd, d.open)));
      $('#profDrawer').addEventListener('toggle', (e) => { if (e.target === e.currentTarget) ui.profOpen = e.target.open; });
      const f = $('#profForm'), file = $('#avIn');
      let cut = sz.cut === 'h' ? 'h' : 'f', last = { rows: {}, info: [], tips: [], advice: null };
      const readCm = () => Object.fromEntries(CM_ALL.map(([k]) => [k, f.elements['cm_' + k].value.trim()]));
      const labelOf = Object.fromEntries(ROWS.map(([k, l]) => [k, l]));
      const paintCalc = () => {
        $$('.fem', f).forEach((x) => { x.style.display = cut === 'h' ? 'none' : ''; });
        last = calcAll(cut, readCm(), f.elements.r_shoe_size.value.trim());
        const R = Object.entries(last.rows);
        $('#calc').innerHTML = R.length || last.info.length
          ? `<b>Tes tailles (indicatif)</b>${R.map(([k, x]) => `<div><span>${labelOf[k]}</span><strong>${esc(x)}</strong></div>`).join('')}${last.info.length ? '<hr>' : ''}${last.info.map(([k, x]) => `<div><span>${k}</span><strong>${esc(x)}</strong></div>`).join('')}${last.tips.map((t) => `<p class="tip">⚠ ${esc(t)}</p>`).join('')}${R.length ? '<button type="button" class="btn small" id="fillSizes">Remplir mes tailles avec ça</button>' : ''}<small>Ça varie selon les marques : compare toujours avec leur tableau.</small>`
          : '<small>Entre tes mesures : les tailles se calculent toutes seules.</small>';
        $('#advice').innerHTML = !f.elements.show_advice.checked ? '' : (last.advice ? `<h3>Conseils pour ta morphologie</h3><ul>${last.advice.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '') + (Object.keys(last.rows).length ? `<h3>Avant de payer</h3><ul>${BEFORE_PAY.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '');
      };
      paintCalc();
      f.addEventListener('input', (e) => { if (e.target.name && (e.target.name.startsWith('cm_') || e.target.name === 'r_shoe_size' || e.target.name === 'show_advice')) paintCalc(); });
      f.addEventListener('click', (e) => {
        if (e.target.closest('#fillSizes')) {
          Object.entries(last.rows).forEach(([k, x]) => { f.elements['r_' + k].value = x; });
          toast('Tailles remplies ✓');
          return;
        }
        const c = e.target.closest('.chip');
        if (!c) return;
        if (c.dataset.cut) { cut = c.dataset.cut; $$('#cutSeg .chip', f).forEach((x) => x.classList.toggle('on', x === c)); paintCalc(); }
        else if (c.dataset.opt) c.classList.toggle('on');
        else if (c.dataset.ov !== undefined) {
          const grp = c.closest('[data-one]'), name = grp.dataset.one, was = c.classList.contains('on');
          $$('.chip', grp).forEach((x) => x.classList.remove('on'));
          if (!was) { c.classList.add('on'); f.elements[name + '_x'].value = ''; }
          delete grp.dataset.auto;
          if (name === 'bed' && !was && BED_AUTO[c.dataset.ov]) {
            Object.entries(BED_AUTO[c.dataset.ov]).forEach(([k, val]) => {
              const g = $(`[data-one="${k}"]`, f);
              if (g && (g.dataset.auto === '1' || (!$('.chip.on', g) && !f.elements[k + '_x'].value.trim()))) {
                $$('.chip', g).forEach((x) => x.classList.toggle('on', x.dataset.ov === val));
                f.elements[k + '_x'].value = ''; g.dataset.auto = '1';
              }
            });
          }
        }
      });
      f.addEventListener('input', (e) => {
        const n = e.target.name || '';
        if (!n.endsWith('_x')) return;
        const g = $(`[data-one="${n.slice(0, -2)}"]`, f);
        if (g && e.target.value.trim()) { $$('.chip', g).forEach((x) => x.classList.remove('on')); delete g.dataset.auto; }
      });
      $('#pickAv').onclick = () => file.click();
      /* La photo s'enregistre toute seule dès qu'on la choisit : plus besoin de descendre cliquer sur « Enregistrer ». */
      file.onchange = async () => {
        const pic = file.files[0]; file.value = '';
        if (!pic) return;
        const btn = $('#pickAv'); busy(btn);
        try {
          const url = await uploadPhoto(pic);
          profile = await q(sb.from('profiles').update({ avatar_url: url }).eq('id', me.id).select().single());
          const av = $('.avatar', f); if (av) av.outerHTML = avatarHtml(profile);
          toast('Photo enregistrée ✓');
        } catch (err) { fail(err); } finally { idle(btn); }
      };
      f.onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button[type=submit]', f); busy(btn);
        try {
          const val = (n) => f.elements[n].value.trim() || null;
          let avatar = profile.avatar_url || null;
          if (st.file) avatar = await uploadPhoto(st.file);
          profile = await q(sb.from('profiles').update({ first_name: f.elements.first_name.value.trim(), birthday: f.elements.birthday.value || null, avatar_url: avatar }).eq('id', me.id).select().single()); keepBday(); keepBday();
          const rows = Object.fromEntries(ROWS.filter(([k]) => k !== 'shoe_size').map(([k]) => [k, val('r_' + k)]));
          const text = ROWS.filter(([k]) => k !== 'shoe_size' && rows[k]).map(([k, l]) => (k === 'other' ? rows[k] : `${l} : ${rows[k]}`)).join('\n') || null;
          const cm = Object.fromEntries(Object.entries(readCm()).filter(([, x]) => x).map(([k, x]) => ['cm_' + k, x]));
          const sizes = { cut, ...(f.elements.show_advice.checked ? { show_advice: true } : {}), ...Object.fromEntries(Object.entries(rows).filter(([, x]) => x)), ...cm };
          const compact = (o) => { const r = Object.fromEntries(Object.entries(o).filter(([, x]) => x)); return Object.keys(r).length ? r : null; };
          const home = compact({ bed: oneValue(f, 'bed'), duvet: oneValue(f, 'duvet'), duvet_thick: oneValue(f, 'duvet_thick'), cover: oneValue(f, 'cover'), fitted: oneValue(f, 'fitted'), pillow: oneValue(f, 'pillow'), pillowcase: oneValue(f, 'pillowcase'), cushion_size: oneValue(f, 'cushion_size'), cushion_style: pickValue(f, 'cushion_style'), throw: oneValue(f, 'throw'), sofa: oneValue(f, 'sofa'), curtains: oneValue(f, 'curtains'), bath: pickValue(f, 'bath') });
          const extra = compact({ phone: oneValue(f, 'phone'), colors_like: pickValue(f, 'colors_like'), colors_avoid: pickValue(f, 'colors_avoid'), brands: pickValue(f, 'brands') });
          await q(sb.from('profile_details').upsert({ user_id: me.id, home, extra, measurements: text, sizes, shoe_size: val('r_shoe_size'), tastes: pickValue(f, 'tastes'), hobbies: pickValue(f, 'hobbies'), allergies: pickValue(f, 'allergies'), dislikes: pickValue(f, 'dislikes') }));
          toast('Profil enregistré ✓'); viewProfile(true);
        } catch (err) { fail(err); } finally { btn.disabled = false; }
      };
    } catch (e) { fail(e); if (gen === renderGen) v.innerHTML = errBox; }
  }

  /* ------------------------------------------------------------ actions (clics) */
  /* Partager une liste : inviter des personnes de ses groupes à la remplir avec soi (co-édition) */
  async function openShare() {
    if (!cur) return;
    const L = cur.list;
    const body = openModal('Partager la liste', '<p class="hint">Chargement…</p>');
    try {
      const rows = await q(sb.from('list_editors').select('user_id,status').eq('list_id', L.id));
      const people = cur.isCreator ? await q(sb.from('group_members').select('user_id, p:user_id(first_name)')).catch(() => []) : [];
      const known = new Map();
      people.forEach((r) => { if (r.user_id !== me.id && !known.has(r.user_id)) known.set(r.user_id, r.p?.first_name || '?'); });
      known.forEach((n, id) => { cur.names[id] = n; });
      cur.editors = rows;
      const nm = (id) => (id === me.id ? 'Toi' : cur.names[id] || '…');
      const inv = [...known].filter(([id]) => !rows.some((r) => r.user_id === id));
      body.innerHTML = `<p class="hint">Les personnes invitées peuvent ajouter, modifier et supprimer des idées avec toi. Seul le créateur invite, retire quelqu’un ou supprime la liste.</p>
        <div class="shrow"><span class="grow"><strong>${esc(cur.isCreator ? 'Toi' : L.owner?.first_name || '?')}</strong><small>créateur</small></span></div>
        ${rows.map((r) => `<div class="shrow"><span class="grow"><strong>${esc(nm(r.user_id))}</strong><small>${r.status === 'accepted' ? 'participe' : 'invitation en attente'}</small></span>${cur.isCreator ? `<button class="btn small" data-act="share-del" data-uid="${r.user_id}">Retirer</button>` : r.user_id === me.id ? '<button class="btn small" data-act="share-del" data-uid="' + me.id + '">Quitter la liste</button>' : ''}</div>`).join('')}
        ${cur.isCreator ? (inv.length ? `<h3 style="margin:16px 0 4px">Inviter</h3>${inv.map(([id, n]) => `<div class="shrow"><span class="grow"><strong>${esc(n)}</strong></span><button class="btn small primary" data-act="share-add" data-uid="${id}">Inviter</button></div>`).join('')}` : '<p class="hint">Personne d’autre à inviter : les personnes doivent être dans un de tes groupes.</p>') : ''}`;
      paintList();
    } catch (e) { fail(e); closeModal(); }
  }

  const acts = {
    'share': () => openShare(),
    'share-add': async (el) => {
      try { await q(sb.from('list_editors').insert({ list_id: cur.list.id, user_id: el.dataset.uid })); toast('Invitation envoyée'); await openShare(); } catch (e) { fail(e); }
    },
    'share-del': async (el) => {
      const uid = el.dataset.uid, leaving = uid === me.id;
      try {
        await q(sb.from('list_editors').delete().eq('list_id', cur.list.id).eq('user_id', uid));
        if (leaving) { closeModal(); toast('Tu as quitté la liste'); location.hash = '#/'; } else { toast('Personne retirée'); await openShare(); }
      } catch (e) { fail(e); }
    },
    'inv-accept': async (el) => {
      try { await q(sb.from('list_editors').update({ status: 'accepted' }).eq('list_id', el.dataset.id).eq('user_id', me.id)); toast('Liste ajoutée'); location.hash = '#/list/' + el.dataset.id; } catch (e) { fail(e); }
    },
    'inv-decline': async (el) => {
      try { await q(sb.from('list_editors').delete().eq('list_id', el.dataset.id).eq('user_id', me.id)); toast('Invitation refusée'); refresh(); } catch (e) { fail(e); }
    },
    'close-modal': () => closeModal(),
    fete: (el) => { localStorage.setItem('fete', el.dataset.v); applyTheme(); $$('[data-act=fete]').forEach((b) => b.classList.toggle('on', b === el)); },
    season: (el) => { localStorage.setItem('season', el.dataset.v); applyTheme(); $$('[data-act=season]').forEach((b) => b.classList.toggle('on', b === el)); },
    theme: (el) => { localStorage.setItem('theme', el.dataset.v); applyTheme(); $$('[data-act=theme]').forEach((b) => b.classList.toggle('on', b === el)); },
    'del-account': () => {
      const body = openModal('Supprimer mon compte', `<p>Cette action est <b>définitive</b> : ton profil, tes listes, tes réservations et les groupes que tu as créés seront effacés.</p><p class="hint" style="margin-top:8px">Pour confirmer, écris <b>SUPPRIMER</b> ci-dessous.</p><form id="delForm"><input name="w" autocomplete="off" placeholder="SUPPRIMER"><button class="btn danger block" type="submit" style="margin-top:10px" disabled>Supprimer définitivement</button></form>`);
      const f = $('#delForm', body), b = $('button', f);
      f.elements.w.oninput = () => { b.disabled = f.elements.w.value.trim() !== 'SUPPRIMER'; };
      f.onsubmit = async (e) => {
        e.preventDefault();
        try { await q(sb.rpc('delete_my_account')); await sb.auth.signOut(); me = null; profile = null; cur = null; closeModal(); location.hash = '#/'; route(); toast('Compte supprimé'); }
        catch (er) { fail(er); }
      };
    },
    news: () => openNews(true),
    installe: () => window.Installe?.ouvrir(),
    visite: () => openVisite((() => { try { return localStorage.getItem('introChoix') || 'both'; } catch { return 'both'; } })(), () => {}),
    legal: () => openModal('Mentions légales', `
      <h3 class="news-date">Éditeur</h3>
      <p>Gratitude est une application créée par <b>Isara</b>, nom de groupe de Samuel Strentz et Noémie Hudry. Isara est un projet personnel : ce n’est pas une société ni une association. Contact : <a href="mailto:isara.app.groupe@gmail.com">isara.app.groupe@gmail.com</a></p>
      <h3 class="news-date">Hébergement</h3>
      <p>Le site est hébergé par GitHub Pages (GitHub Inc., États-Unis). Les données sont stockées chez Supabase.</p>
      <h3 class="news-date">Données personnelles</h3>
      <p>On enregistre ce que tu saisis : ton adresse e-mail, ton nom, tes listes, tes cadeaux, tes réservations, tes messages et tes cagnottes. Elles servent uniquement à faire fonctionner l’appli, ne sont ni vendues ni utilisées pour de la publicité.</p>
      <p>Les autres membres de tes groupes voient ce que tu partages avec eux, jamais plus. Tu peux tout supprimer à tout moment : Réglages → Supprimer mon compte. Pour toute question sur tes données : le contact ci-dessus.</p>
      <p>Avec « Continuer avec Google », l’appli reçoit seulement ton e-mail, ton nom et ta photo de profil. <a href="confidentialite.html" target="_blank" rel="noopener">Version complète en ligne</a></p>
      <h3 class="news-date">Propriété</h3>
      <p>Le nom, le logo et l’application Gratitude appartiennent à Isara. © 2026 Isara, tous droits réservés.</p>`),
    chip: (el) => { ui.bucket = el.dataset.b; ui.limit = 30; paintList(); },
    'fold-view': () => { ui.bucket = 'all'; ui.limit = 30; location.hash = '#/list/' + cur.list.id + '/dossiers'; },
    'more-items': () => { ui.limit += 40; paintList(); },
    'fold-start': () => { ui.sel = { listId: cur.list.id, ids: new Set() }; paintList(); window.scrollTo({ top: 0, behavior: 'smooth' }); toast('Coche les cadeaux à ranger, puis appuie sur « Dossier… »', 4000); },
    'sel-start': () => { ui.sel = { listId: cur.list.id, ids: new Set() }; paintList(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    'linkfix-apply': async (el) => {
      const todo = cur.items.filter((i) => i.link_state === 'proposal' && i.link_fix);
      if (!todo.length) return;
      busy(el);
      try {
        for (let k = 0; k < todo.length; k += 8) {
          await Promise.all(todo.slice(k, k + 8).map((i) => q(sb.from('items').update({ url: i.link_fix, url_orig: i.url, link_state: 'fixed', link_fix: null }).eq('id', i.id))));
        }
        todo.forEach((i) => { i.url_orig = i.url; i.url = i.link_fix; i.link_state = 'fixed'; i.link_fix = null; });
        toast(todo.length + ' lien' + (todo.length > 1 ? 's remplacés' : ' remplacé'));
        paintList();
      } catch (e) { idle(el); fail(e); }
    },
    'sel-stop': () => { ui.sel = null; paintList(); },
    'sel-pick': (el) => {
      closeModal();
      if (!cur || !cur.canEdit) return;
      if (!ui.sel || ui.sel.listId !== cur.list.id) { ui.sel = { listId: cur.list.id, ids: new Set([el.dataset.id]) }; ui.lot = null; paintList(); return; }
      const S = ui.sel; S.ids.has(el.dataset.id) ? S.ids.delete(el.dataset.id) : S.ids.add(el.dataset.id); selSync();
    },
    'sel-toggle': (el) => { const S = ui.sel; if (!S) return; S.ids.has(el.dataset.id) ? S.ids.delete(el.dataset.id) : S.ids.add(el.dataset.id); selSync(); },
    'sel-move': () => { if (ui.sel && ui.sel.ids.size) movePick([...ui.sel.ids]); },
    'move-pick': (el) => { closeModal(); movePick([el.dataset.id]); },
    'move-go': async (el) => {
      const modal = el.closest('[data-ids]') || $('[data-ids]');
      const ids = (modal?.dataset.ids || '').split(',').filter(Boolean);
      const dest = (modal?.__lists || []).find((l) => l.id === el.dataset.to);
      if (!ids.length || !dest) return;
      const from = cur.list;
      if ((VIS_RANK[dest.visibility] ?? 0) > (VIS_RANK[from.visibility] ?? 0) && !confirm(`« ${dest.title} » est plus visible que « ${from.title} » : ${ids.length > 1 ? 'ces cadeaux seront visibles' : 'ce cadeau sera visible'} par ${dest.visibility === 'group' ? 'son groupe' : 'les personnes choisies'}. Continuer ?`)) return;
      busy(el);
      try {
        await q(sb.from('items').update({ list_id: dest.id }).in('id', ids));
      } catch (e) { idle(el); return fail(e); }
      closeModal();
      cur.items = cur.items.filter((i) => !ids.includes(i.id));
      ui.sel = null; paintList();
      const shortT = dest.title.length > 16 ? dest.title.slice(0, 15).trim() + '…' : dest.title;
      toastUndo(`${ids.length > 1 ? ids.length + ' déplacés' : 'Déplacé'} · ${shortT}`, async () => {
        await q(sb.from('items').update({ list_id: from.id }).in('id', ids));
        toast('Remis dans la liste');
        refresh();
      }, 3000);
    },
    'lot-start': () => { ui.lot = { listId: cur.list.id, ids: new Set(), budget: lotBudget0() }; paintList(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    'lot-stop': () => { ui.lot = null; paintList(); },
    'lot-toggle': (el) => { const L = ui.lot; if (!L) return; L.ids.has(el.dataset.id) ? L.ids.delete(el.dataset.id) : L.ids.add(el.dataset.id); lotSync(); },
    'lot-go': async (el) => {
      const L = ui.lot;
      if (!L || !L.ids.size) return;
      busy(el);
      const ids = [...L.ids];
      try {
        await q(sb.from('reservations').insert(ids.map((id) => ({ item_id: id, user_id: me.id }))));
        toast(`${ids.length} cadeau${ids.length > 1 ? 'x réservés' : ' réservé'} pour toi 🎁`);
        ui.lot = null;
      } catch (e) { fail(e); }
      refresh();
    },
    'quick-photo': (el) => {
      const listId = el?.dataset?.list || cur.list?.id;
      closeModal();
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
      inp.onchange = () => { if (inp.files[0]) openQuickItem(inp.files[0], listId).catch(fail); };
      inp.click();
    },
    'add-menu': () => openModal('Ajouter', `
      <button class="btn block" data-act="quick-photo" data-list="${cur.list.id}">${ICONS.camera} Photo</button>
      <button class="btn block" data-act="add-link" style="margin-top:8px">${ICONS.link} Lien</button>
      <button class="btn block" data-act="quick-note" style="margin-top:8px">${ICONS.edit} Note rapide</button>`),
    'add-link': () => { closeModal(); openItemForm(null); setTimeout(() => document.querySelector('#itemForm input[name=url]')?.focus(), 150); },
    'quick-note': () => {
      closeModal();
      const listId = cur.list.id;
      const body = openModal('Note rapide', `<form id="noteForm">
        <label>L’idée<input name="title" required maxlength="160" placeholder="Ex : écharpe verte chez Zara" autocomplete="off"></label>
        <label>Détails (facultatif)<textarea name="note" placeholder="Taille, couleur, où la trouver…"></textarea></label>
        <button class="btn primary block" type="submit">Ajouter l’idée</button></form>`);
      const f = $('#noteForm', body);
      setTimeout(() => f.elements.title.focus(), 150);
      f.onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button[type=submit]', f); busy(btn);
        const row = { title: f.elements.title.value.trim(), note: f.elements.note.value.trim() || null };
        try {
          if (!navigator.onLine) { await queueIdea(listId, row); closeModal(); return; }
          await q(sb.from('items').insert({ list_id: listId, ...row }));
          closeModal(); toast('Idée ajoutée'); refresh();
        } catch (err) {
          if (isNet(err)) { await queueIdea(listId, row).catch(fail); closeModal(); } else { fail(err); btn.disabled = false; }
        }
      };
    },
    'trk-blur': () => { try { localStorage.setItem('suiviBlur', isBlur() ? '0' : '1'); } catch (e) { /* stockage indisponible */ } paintSuivi(); },
    'trk-code': () => openCodeForm(),
    'trk-pin': (el) => pinPress(el.dataset.k),
    'trk-chip': (el) => { ui.trkF = el.dataset.k; paintSuivi(); },
    'trk-open': (el) => { if (isBlur() && !el.classList.contains('rev')) { el.classList.add('rev'); return; } openTrack(el.dataset.id); },
    'trk-add': () => openTrack(null, true),
    'bilan-open': (el) => { ui.bilanFrom = el.dataset.from || 'budget'; location.hash = '#/bilan'; },
    'secret-new': () => {
      const body = openModal('Nouvelle liste secrète', `<form id="snForm"><label>Nom de la liste<input name="title" maxlength="80" required placeholder="Ex : mes envies secrètes"></label>
        <label>Code à 6 chiffres<input name="code" class="codein" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" required></label>
        <p class="hint">Note-le bien : si tu l’oublies, on ne peut pas le retrouver (tu pourras seulement supprimer la liste).</p><p class="spinner" id="snErr"></p><button class="btn primary block" type="submit">Créer</button></form>`);
      const f = $('#snForm', body);
      f.onsubmit = async (e) => {
        e.preventDefault(); const btn = $('button[type=submit]', f); busy(btn);
        try {
          const code = f.elements.code.value.trim();
          const r = await secretRpc('secret_create', { p_title: f.elements.title.value, p_code: code });
          if (!r.ok) { $('#snErr', f).textContent = secretErr(r); idle(btn); return; }
          secretCodes[r.id] = code; closeModal(); location.hash = '#/secret/' + r.id;
        } catch (er) { fail(er); idle(btn); }
      };
    },
    'secret-done': async (el) => { const id = cur.secret; const r = await secretRpc('secret_set_done', { p_id: id, p_code: secretCodes[id], p_item: el.dataset.id, p_done: el.dataset.done === '1' }); if (!r.ok) toast(secretErr(r)); route(); },
    'secret-del': async (el) => { if (!confirm('Supprimer cette idée ?')) return; const id = cur.secret; const r = await secretRpc('secret_del_item', { p_id: id, p_code: secretCodes[id], p_item: el.dataset.id }); if (!r.ok) toast(secretErr(r)); route(); },
    'secret-lock': () => { delete secretCodes[cur.secret]; route(); },
    'secret-leave': () => { secretForget(cur.secret); delete secretCodes[cur.secret]; location.hash = '#/profile'; },
    'secret-share': async (el) => {
      const text = 'Liste secrète sur Gratitude : ' + el.dataset.url + '\nLe code te sera donné à part.';
      try { if (navigator.share) { await navigator.share({ title: 'Liste secrète', text, url: el.dataset.url }); return; } } catch (_) { return; }
      try { await navigator.clipboard.writeText(el.dataset.url); toast('Lien copié. Donne le code à part.'); } catch (_) { prompt('Copie le lien :', el.dataset.url); }
    },
    'secret-code': () => {
      const id = cur.secret;
      secretAsk('Changer le code', 'Nouveau code à 6 chiffres', async (n) => {
        const r = await secretRpc('secret_change_code', { p_id: id, p_code: secretCodes[id], p_new: n });
        if (!r.ok) return secretErr(r);
        secretCodes[id] = n; closeModal(); toast('Code changé. Préviens les personnes avec qui tu l’as partagé.');
      });
    },
    'secret-delete': async () => {
      if (!confirm('Supprimer cette liste secrète et tout son contenu ?')) return;
      const id = cur.secret; await secretRpc('secret_delete', { p_id: id }); secretForget(id); delete secretCodes[id]; location.hash = '#/profile';
    },
    'fiche-go': () => { ui.profOpen = true; location.hash = '#/profile'; },
    'start-hide': () => { try { localStorage.setItem('startHide', '1'); } catch { /* sans effet */ } refresh(); },
    'new-list': () => {
      const body = openModal('Nouvelle liste', `<div class="kinds"><button class="btn block" data-kind="n"><strong>Liste normale</strong><small>Visible par ton groupe, avec réservations et cagnottes</small></button>
        <button class="btn block" data-kind="s">${ICONS.lock} <strong>Liste secrète</strong><small>Fermée par un code à 6 chiffres, pour tes envies secrètes</small></button></div>`);
      body.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { closeModal(); setTimeout(() => (b.dataset.kind === 's' ? acts['secret-new']() : openListForm(null)), 50); }; });
    },
    'edit-list': () => openListForm(cur.list),
    'del-list': async () => {
      const L = cur.list; closeModal(); location.hash = '#/';
      softDelete(`Liste « ${L.title} » supprimée`, L.id, () => q(sb.from('lists').delete().eq('id', L.id)), () => refresh());
    },
    'new-item': () => openItemForm(null),
    'edit-item': (el) => openItemForm(cur.items.find((i) => i.id === el.dataset.id)),
    'del-item': async (el) => {
      const id = el.dataset.id; const it = cur.items.find((i) => i.id === id); if (!it) return;
      closeModal();
      cur.items = cur.items.filter((i) => i.id !== id); paintList();
      softDelete('Cadeau supprimé', id, () => q(sb.rpc('remove_item', { p_id: id })), () => { cur.items.push(it); cur.items.sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || ''))); paintList(); });
    },
    'item-menu': (el) => {
      const id = el.dataset.id;
      const body = openModal('Options', `<button class="btn block" data-act="edit-item" data-id="${id}">${ICONS.edit} Modifier</button><button class="btn block" data-act="sel-pick" data-id="${id}" style="margin-top:8px">${ICONS.check || '✓'} Sélectionner</button>${cur?.list && cur.list.owner_id === me.id && !cur.list.for_user_id && !cur.list.for_name ? `<button class="btn block" data-act="recv-one" data-id="${id}" style="margin-top:8px">${ICONS.gift} On me l’a offert</button>` : ''}<button class="btn block" data-act="move-pick" data-id="${id}" style="margin-top:8px">${ICONS.list || ICONS.gift} Déplacer vers…</button><button class="btn danger block" data-act="del-item" data-id="${id}" style="margin-top:8px">${ICONS.trash} Supprimer</button>`);
    },
    pin: async (el) => {
      const on = el.dataset.v === '1';
      try { await q(sb.from('lists').update({ pinned: on }).eq('id', el.dataset.id)); toast(on ? 'Épinglée en haut' : 'Désépinglée'); refresh(); } catch (e) { fail(e); }
    },
    byear: (el) => { ui.bilanYear = Number(el.dataset.y); refresh(); },
    bkey: (el) => { bud.cfg.key = el.dataset.k; saveBud(); bud.res = null; paintBudget(); },
    bopen: (el) => {
      ui.hlItem = el.dataset.id; ui.fromBudget = true;
      location.hash = '#/list/' + el.dataset.list + '/' + el.dataset.id;
    },
    bequal: () => { const st = bset(); bud.data.people.forEach((p) => { if (st.people[p.id]) st.people[p.id].manual = false; }); bredistribute(); saveBud(); bud.res = null; paintBudget(); },
    bcount: (el) => { bperson(el.dataset.p).n = Number(el.dataset.n); saveBud(); bud.res = null; paintBudget(); },
    bban: (el) => {
      const t = bud.res.tiers[bud.tier ?? 2], o = t.out.find((x) => x.p.id === el.dataset.p);
      const gone = o.picks.find((i) => i.id === el.dataset.id); if (!gone) return;
      banned.add(gone.id); saveBan();
      o.picks = o.picks.filter((i) => i !== gone); o.spent -= gone.price; t.planned -= gone.price; t.spent -= gone.price;
      const room = Math.min(o.max - o.already - o.spent, t.total - t.planned);
      const fits = (i) => !banned.has(i.id) && !o.picks.some((x) => x.id === i.id) && i.price <= room;
      const next = (o.p.cands.filter((i) => fits(i) && o.already + o.spent + i.price >= (o.lo || 0)).length ? o.p.cands.filter((i) => fits(i) && o.already + o.spent + i.price >= (o.lo || 0)) : o.p.cands.filter(fits))
        .sort((a, b) => prio(b) - prio(a) || Math.abs(a.price - gone.price) - Math.abs(b.price - gone.price))[0];
      if (next) { o.picks.push(next); o.spent += next.price; t.planned += next.price; t.spent += next.price; o.nomore = false; toast('Remplacé par « ' + next.title + ' »'); }
      else { o.nomore = true; toast('Aucun autre cadeau ne rentre dans ce budget'); }
      paintBudget();
    },
    'bban-reset': () => { banned.clear(); saveBan(); bud.res = null; paintBudget(); toast('Cadeaux écartés remis dans les propositions'); },
    btier: (el) => { bud.tier = Number(el.dataset.i); paintBudget(); },
    bplan: () => { const again = !!bud.res; bud.res = planBudget(); bud.resAt = Date.now(); if (!again) bud.tier = 2; paintBudget(); if (!again) window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); },
    breserve: async (el) => {
      const o = bud.res.tiers[bud.tier ?? 2].out.find((x) => x.p.id === el.dataset.p);
      if (!o || !o.picks.length) return;
      if (!confirm(`Réserver ${o.picks.length} cadeau(x) pour ${o.p.name} (${eur(o.spent)}) ?`)) return;
      await q(sb.from('reservations').insert(o.picks.map((i) => ({ item_id: i.id, user_id: me.id }))));
      toast('Réservé 🎁');
      await loadBudget(); bud.res = null; bud.seen = {}; paintBudget();
    },
    'prio-menu': (el) => {
      const it = cur.items.find((i) => i.id === el.dataset.id); if (!it) return;
      openModal('À quel point tu le veux ?', `<div class="kinds">${[3, 2, 1].map((n) => `<button class="btn block ${prio(it) === n ? 'primary' : ''}" data-act="prio-set" data-id="${it.id}" data-p="${n}"><span class="hearts">${hearts(n)}</span> <strong>${PRIO_LABEL[n]}</strong></button>`).join('')}${prio(it) ? `<button class="btn block" data-act="prio-set" data-id="${it.id}" data-p="0">Retirer la priorité</button>` : ''}</div>`);
    },
    'prio-set': async (el) => {
      const it = cur.items.find((i) => i.id === el.dataset.id); if (!it) return;
      const p = Number(el.dataset.p);
      closeModal();
      await q(sb.from('items').update({ priority: p, favorite: p > 0 }).eq('id', it.id));
      it.priority = p; it.favorite = p > 0; paintList();
    },
    'gh-done': async (el) => {
      const uid = location.hash.split('/')[2];
      try { await q(sb.from('gift_history').insert({ recipient_id: uid, title: el.dataset.t, price: el.dataset.price ? Number(el.dataset.price) : null, occasion: el.dataset.occ || null })); toast('Ajouté à l’historique 🎁'); } catch (e) { fail(e); }
      refresh();
    },
    'gh-del': async (el) => { try { await q(sb.from('gift_history').delete().eq('id', el.dataset.id)); } catch (e) { fail(e); } refresh(); },
    pot: async (el) => {
      const it = cur.items.find((i) => i.id === el.dataset.id);
      if (!it) return;
      const pt = (cur.pots || []).find((p) => p.item_id === it.id);
      const who = forWho(cur.list) || cur.list.owner?.first_name;
      if (!pt || pt.state === 'closed') {
        const body = openModal('Gros cadeau ?', `<p class="fiche-item"><b>${esc(it.title)}</b>${it.price != null ? `<br><small>${eur(it.price)}</small>` : ''}</p>
          <p class="hint">Une proposition de cagnotte prévient tous ceux qui voient la liste, sauf ${esc(who || 'la personne concernée')}. Chacun dit s’il participe et combien. Tant qu’elle est ouverte, personne ne peut réserver le cadeau seul.</p>
          <form id="potNew"><label>Date limite (facultatif)<input type="date" name="d" min="${new Date().toISOString().slice(0, 10)}"></label>
          <button class="btn primary block" type="submit">Proposer une cagnotte</button></form>
          <button class="btn block" data-act="reserve" data-id="${it.id}" style="margin-top:8px">Je l’achète seul(e)</button>`);
        $('#potNew', body).onsubmit = async (e) => {
          e.preventDefault();
          try { await q(sb.rpc('propose_pot', { p_item: it.id, p_deadline: e.target.elements.d.value || null })); closeModal(); toast('Proposition envoyée 🎁'); refresh(); }
          catch (er) { if (/already_reserved/.test(er?.message)) toast('Déjà réservé'); else if (/pot_exists/.test(er?.message)) toast('Une cagnotte est déjà ouverte'); else fail(er); }
        };
        return;
      }
      const cs = (cur.con || []).filter((c) => c.item_id === it.id);
      const got = cs.reduce((t, c) => t + Number(c.amount), 0), pr = px(it);
      const mineC = cs.find((c) => c.user_id === me.id);
      const rest = pr ? Math.max(0, pr - got + (mineC ? Number(mineC.amount) : 0)) : 0;
      const mineNo = await q(sb.from('pot_declines').select('item_id').eq('item_id', it.id).eq('user_id', me.id)).then((r) => r.length > 0).catch(() => false);
      const partants = await q(sb.from('pot_partants').select('user_id, who:user_id(first_name)').eq('item_id', it.id)).catch(() => []);
      const mineP = partants.some((p) => p.user_id === me.id);
      const nNo = await sb.rpc('pot_decline_count', { p_item: it.id }).then((r) => r.data || 0).catch(() => 0);
      const open = pt.state === 'open', creator = pt.by_user === me.id;
      const dl = pt.deadline ? new Date(pt.deadline + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
      const body = openModal('Cagnotte', `<p class="fiche-item"><b>${esc(it.title)}</b><br><small>${pr ? `Prix ${eur(pr)} · ` : ''}réuni ${eur(got)}${pr ? ` · reste ${eur(Math.max(0, pr - got))}` : ''}${dl ? ` · jusqu’au ${dl}` : ''}${open ? '' : ' · terminée'}</small></p>
        ${pr ? `<span class="bar big"><i style="width:${Math.min(100, (got / pr) * 100)}%"></i></span>` : ''}
        ${cs.length ? cs.map((c) => `<div class="rrow"><span class="grow">${esc(c.who?.first_name || '?')}${c.user_id === me.id ? ' (toi)' : ''}</span><b>${eur(c.amount)}</b></div>`).join('') : '<p class="muted">Personne n’a encore participé.</p>'}
        ${partants.length ? `<p class="hint">Partant${partants.length > 1 ? 's' : ''} : ${partants.map((p) => esc(p.who?.first_name || 'quelqu’un')).join(', ')}</p>` : ''}
        ${nNo ? `<p class="hint">${nNo} personne${nNo > 1 ? 's' : ''} ne participe${nNo > 1 ? 'nt' : ''} pas.</p>` : ''}
        ${pr && got >= pr ? '<p class="hint">Objectif atteint 🎉 Mettez-vous d’accord sur qui achète.</p>' : ''}
        <p class="hint">L’appli organise, elle ne gère pas l’argent : virement, Lydia ou espèces se règlent entre vous.</p>
        ${open ? `<form id="potForm" style="margin-top:12px"><label>Ma participation (€)<input name="a" inputmode="decimal" required value="${mineC ? esc(String(mineC.amount).replace('.', ',')) : (rest ? Math.ceil(rest / 2) : '')}"></label><button class="btn primary block" type="submit">${mineC ? 'Modifier ma part' : 'Je participe'}</button></form>
        ${mineC ? '' : `<button class="btn block" data-act="pot-partant" data-id="${it.id}" data-on="${mineP ? 0 : 1}" style="margin-top:8px">${mineP ? 'Je ne suis plus partant(e)' : 'Je suis partant(e)'}</button>`}
        ${mineC ? `<button class="btn block" data-act="pot-del" data-id="${it.id}" style="margin-top:8px">Retirer ma part</button>` : mineNo ? '' : `<button class="btn block" data-act="pot-no" data-id="${it.id}" style="margin-top:8px">Je ne participe pas</button>`}
        ${creator ? `<button class="btn danger block" data-act="pot-close" data-id="${it.id}" style="margin-top:8px">Clôturer la cagnotte</button>` : ''}` : ''}`);
      const pf = $('#potForm', body);
      if (pf) pf.onsubmit = async (e) => {
        e.preventDefault();
        const a = parsePrice(e.target.elements.a.value);
        if (!a) return;
        try {
          await q(sb.from('pot_declines').delete().eq('item_id', it.id).eq('user_id', me.id));
          await q(sb.from('contributions').upsert({ item_id: it.id, amount: a }, { onConflict: 'item_id,user_id' })); closeModal(); toast('Part enregistrée 🎁'); refresh();
        } catch (er) { fail(er); }
      };
    },
    'pot-no': async (el) => {
      try {
        await q(sb.from('contributions').delete().eq('item_id', el.dataset.id).eq('user_id', me.id));
        await q(sb.from('pot_declines').upsert({ item_id: el.dataset.id }, { onConflict: 'item_id,user_id' }));
        closeModal(); toast('Noté'); refresh();
      } catch (e) { fail(e); }
    },
    'pot-partant': async (el) => {
      try {
        if (el.dataset.on === '1') await q(sb.from('pot_partants').upsert({ item_id: el.dataset.id }, { onConflict: 'item_id,user_id' }));
        else await q(sb.from('pot_partants').delete().eq('item_id', el.dataset.id).eq('user_id', me.id));
        closeModal(); refresh();
      } catch (e) { fail(e); }
    },
    thread: async (el) => {
      const it = cur.items.find((i) => i.id === el.dataset.id);
      if (!it) return;
      let ch = null;
      sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('item_id', it.id).eq('kind', 'msg').is('read_at', null).then(() => { cur.unreadMsg?.delete(it.id); refreshNotifs(); });
      const paint = async (box) => {
        const rows = await q(sb.from('item_messages').select('id, user_id, body, created_at, who:user_id(first_name)').eq('item_id', it.id).order('created_at'));
        box.innerHTML = rows.length ? rows.map((m) => `<div class="msg ${m.user_id === me.id ? 'me' : ''}"><small>${m.user_id === me.id ? 'Toi' : esc(m.who?.first_name || 'Quelqu’un')} · ${new Date(m.created_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small><p>${esc(m.body)}</p></div>`).join('') : '<p class="muted">Aucun message. Lance la discussion !</p>';
        box.scrollTop = box.scrollHeight;
      };
      const body = openModal(`Discussion : ${it.title}`, `<p class="hint">Visible seulement par ceux qui voient les réservations, jamais par ${esc(forWho(cur.list) || cur.list.owner?.first_name || 'la personne concernée')}.</p><div class="thread" id="thr">…</div>
        <form id="thrForm" class="thr-form"><input name="m" maxlength="500" placeholder="Ton message" autocomplete="off" required><button class="btn primary" type="submit">Envoyer</button></form>`);
      const box = $('#thr', body);
      await paint(box).catch(fail);
      ch = sb.channel('thr-' + it.id + Math.random().toString(36).slice(2)).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'item_messages', filter: `item_id=eq.${it.id}` }, () => paint(box).catch(() => {})).subscribe();
      const stop = () => { if (ch) { sb.removeChannel(ch); ch = null; } };
      new MutationObserver((_, ob) => { if (!document.body.contains(body)) { stop(); ob.disconnect(); } }).observe(document.body, { childList: true, subtree: true });
      $('#thrForm', body).onsubmit = async (e) => {
        e.preventDefault();
        const inp = e.target.elements.m, t = inp.value.trim();
        if (!t) return;
        inp.value = '';
        try { await q(sb.from('item_messages').insert({ item_id: it.id, body: t })); await paint(box); } catch (er) { fail(er); }
      };
    },
    'pot-close': async (el) => {
      if (!confirm('Clôturer la cagnotte ? Le cadeau pourra de nouveau être réservé.')) return;
      try { await q(sb.rpc('close_pot', { p_item: el.dataset.id })); closeModal(); toast('Cagnotte clôturée'); refresh(); } catch (e) { fail(e); }
    },
    'pot-del': async (el) => { try { await q(sb.from('contributions').delete().eq('item_id', el.dataset.id).eq('user_id', me.id)); closeModal(); toast('Part retirée'); refresh(); } catch (e) { fail(e); } },
    notifs: async () => {
      let rows = [];
      try { rows = await q(sb.from('notifications').select('*').neq('kind', 'idea').order('created_at', { ascending: false }).limit(40)); } catch (e) { return fail(e); }
      const ago = (d) => { const m = Math.round((Date.now() - new Date(d)) / 60000); return m < 60 ? `il y a ${Math.max(1, m)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };
      openModal('Notifications', rows.length ? rows.map((n) => `<a class="rrow notif ${n.read_at ? '' : 'new'}" href="${notifHref(n)}" data-act="notif-go" data-id="${n.id}"><span class="grow">${n.kind === 'pot' || n.kind === 'pot_reminder' ? WAVE + ' ' : n.kind === 'msg' ? ICONS.chat + ' ' : ''}${esc(n.title)}<br><small>${ago(n.created_at)}</small></span></a>`).join('') + '<button class="btn block" data-act="notif-clear" style="margin-top:10px">Tout effacer</button>' : '<p class="empty">Rien pour l’instant.</p>');
      rows.forEach((n) => bannered.add(n.id));
      if (rows.some((n) => !n.read_at)) { await sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null); refreshNotifs(); }
    },
    'notif-go': () => closeModal(),
    'notif-clear': async () => { await sb.from('notifications').delete().eq('user_id', me.id); closeModal(); refreshNotifs(); },
    'ev-del': async (el) => { try { await q(sb.from('events').delete().eq('id', el.dataset.id)); refresh(); } catch (e) { fail(e); } },
    'ss-draw': async (el) => {
      if (!confirm('Lancer le tirage au sort ? Chacun verra seulement la personne à qui il offre. Même toi, tu ne verras pas les autres.' + (el.dataset.again ? '\n\nL’ancien tirage sera remplacé.' : ''))) return;
      try { await q(sb.rpc('draw_secret_santa', { p_group: cur.group.id, p_year: new Date().getFullYear() })); toast('Tirage fait 🎅'); refresh(); }
      catch (e) { if (/too_few/.test(e?.message)) toast('Il faut au moins 3 membres'); else fail(e); }
    },
    fiche: async () => {
      const d = await ownerFiche();
      const n = cur.list.owner?.first_name || 'Sa';
      openModal(`Fiche de ${n}`, ficheBody(d, n) + `<a class="btn block" href="#/person/${cur.list.owner_id}" style="margin-top:10px">Voir la fiche complète</a>`);
    },
    's-photo': () => $('#sPhoto')?.click(),
    's-add': async (el) => {
      const inp = $('#sIdea'); const t = (inp?.value || '').trim();
      if (!t) { toast('Écris d’abord ton idée'); inp?.focus(); return; }
      busy(el);
      try {
        const l = await sMyList(true);
        const note = ($('#sNote')?.value || '').trim();
        const file = $('#sPhoto')?.files?.[0];
        const image = file ? await uploadPhoto(file) : null;
        await q(sb.from('items').insert({ list_id: l.id, title: t, ...(note ? { note } : {}), ...(image ? { image_url: image } : {}) }));
        toast('C’est ajouté');
      } catch (e) { fail(e); }
      refresh();
    },
    's-del-ask': (el) => openModal('Enlever cette idée ?', `<p class="sask">« ${esc(el.dataset.t)} »</p><button class="sbtn" data-act="s-del" data-id="${el.dataset.id}">Oui, l’enlever</button><button class="sbtn ghost" data-act="close-modal">Non, la garder</button>`),
    's-del': async (el) => { closeModal(); try { await q(sb.from('items').delete().eq('id', el.dataset.id)); toast('C’est enlevé'); } catch (e) { fail(e); } refresh(); },
    's-res': async (el) => { busy(el); try { await q(sb.from('reservations').insert({ item_id: el.dataset.id, user_id: me.id })); toast('C’est noté, tu t’en occupes'); } catch (e) { fail(e); } refresh(); },
    's-unres': async (el) => { busy(el); try { await q(sb.from('reservations').delete().eq('item_id', el.dataset.id).eq('user_id', me.id)); toast('C’est annulé'); } catch (e) { fail(e); } refresh(); },
    's-save-prof': async (el) => {
      busy(el);
      try {
        const old = (await q(sb.from('profile_details').select('*').eq('user_id', me.id).maybeSingle()).catch(() => null)) || {};
        const g = (id) => ($('#' + id)?.value || '').trim();
        const sizes = { ...(old.sizes || {}), top: g('pTop') || undefined, bottom: g('pBottom') || undefined };
        Object.keys(sizes).forEach((k) => sizes[k] === undefined && delete sizes[k]);
        const extra = { ...(old.extra || {}), colors_like: g('pLike') || undefined, colors_avoid: g('pAvoid') || undefined };
        Object.keys(extra).forEach((k) => extra[k] === undefined && delete extra[k]);
        await q(sb.from('profile_details').upsert({ user_id: me.id, home: old.home || {}, extra, measurements: old.measurements || null, sizes, shoe_size: g('pShoe') || null, tastes: old.tastes || null, hobbies: old.hobbies || null, allergies: old.allergies || null, dislikes: old.dislikes || null }));
        mySizesCache = null;
        toast('C’est enregistré');
      } catch (e) { fail(e); }
      idle(el);
    },
    's-on': () => { setSimple(true); location.hash = '#/s'; },
    's-off': () => { setSimple(false); location.hash = '#/'; },
    reserve: async (el) => {
      const it = cur.items.find((i) => i.id === el.dataset.id);
      const key = it ? sizeKeyOf(it.title) : null;
      if (!key) return acts['reserve-go'](el);
      const d = await ownerFiche();
      const n = cur.list.owner?.first_name || 'cette personne';
      openModal('Avant de réserver', `<p class="fiche-item"><b>${esc(it.title)}</b><br><small>Vérifie la taille de ${esc(n)} avant de prendre ce cadeau.</small></p>${ficheBody(d, n, key)}
        <button class="btn primary block" data-act="reserve-go" data-id="${it.id}">${d ? 'C’est bon, je le prends' : 'Je le prends quand même'}</button>
        <button class="btn block" data-act="close-modal">Pas maintenant</button>`);
    },
    'reserve-go': async (el) => {
      closeModal();
      if (el && el.tagName === 'BUTTON' && el.isConnected) busy(el);
      try { await q(sb.from('reservations').insert({ item_id: el.dataset.id, user_id: me.id })); toast(cur?.secretRes ? 'C’est réservé, en secret 🎁' : 'C’est réservé pour toi 🎁'); }
      catch (e) { if (/duplicate|23505|reservations_pkey/.test(e?.message || '')) toast('Quelqu’un s’en occupe déjà'); else fail(e); }
      refresh();
    },
    gave: (el) => {
      const it = cur.items.find((i) => i.id === el.dataset.id), l = cur.list;
      if (!it || !l) return;
      const who = l.for_name || l.subj?.first_name || l.owner?.first_name || 'cette personne';
      const occs = [...new Set([l.occasion, 'Noël', 'Anniversaire'].filter(Boolean))];
      const t0 = isoDay(new Date());
      openModal('Je l’ai offert', `<p class="fiche-item"><b>${esc(it.title)}</b><br><small>Il quitte la liste et rejoint ton historique.</small></p>
        <label>Pour quel événement ?<input name="occ" maxlength="80" value="${esc(occs[0] || '')}" placeholder="Noël, anniversaire…"></label>
        <div class="seg gchips">${occs.map((o) => `<button type="button" class="chip" data-act="g-occ" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>
        <div class="two"><label>Date du cadeau<input name="on" type="date" value="${t0}"></label>
        <label>Prix payé (€)<input name="price" type="number" min="0" step="0.01" inputmode="decimal" value="${it.price != null ? esc(String(it.price)) : ''}" placeholder="facultatif"></label></div>
        <label>${esc(who)} le verra dans son historique à partir du<input name="vis" type="date" value="${addDays(t0, 7)}"></label>
        <div class="card gwarn"><strong>Conseil : mets une date un peu plus loin</strong><small>Par sécurité, choisis une date au moins une semaine après le cadeau. ${esc(who)} ne voit rien avant cette date et ne saura jamais que tu l’avais réservé. Si tu hésites, garde la date proposée.</small></div>
        <button class="btn primary block" data-act="gave-go" data-id="${it.id}">Ranger dans mon historique</button>`);
    },
    'g-occ': (el) => { const i = el.closest('.sheet-body')?.querySelector('[name=occ]'); if (i) i.value = el.dataset.v; },
    'gave-go': async (el) => {
      const m = el.closest('.sheet-body'), it = cur.items.find((i) => i.id === el.dataset.id), l = cur.list;
      if (!m || !it || !l) return;
      const v = (n) => (m.querySelector(`[name=${n}]`)?.value || '').trim();
      const on = v('on') || isoDay(new Date()), vis = v('vis') || addDays(on, 7);
      const price = v('price') === '' ? null : Math.max(0, Number(v('price')) || 0);
      const rec = l.for_user_id ? { recipient_id: l.for_user_id } : l.for_name ? { recipient_name: l.for_name } : { recipient_id: l.owner_id };
      busy(el);
      try {
        await q(sb.from('gifts').insert({ item_id: it.id, list_id: l.id, giver_id: me.id, declared_by: me.id, confirmed: true, title: it.title, price, image_url: it.image_url || null, occasion: v('occ') || null, given_on: on, visible_on: vis, ...rec }));
        closeModal(); toast('Rangé dans ton historique');
      } catch (e) { fail(e); }
      refresh();
    },
    'hist-open': () => { location.hash = '#/historique'; },
    'fold-open': (el) => { ui.bucket = 'all'; ui.limit = 30; location.hash = '#/list/' + cur.list.id + '/dossiers/' + el.dataset.id; },
    'fold-close': () => { location.hash = '#/list/' + cur.list.id + '/dossiers'; },
    'fold-pick': () => {
      const S = ui.sel; if (!S || !S.ids.size) return;
      const fs = (cur.folders || []);
      const body = openModal('Ranger dans un dossier', `<label>Nouveau dossier<input id="foldName" maxlength="60" placeholder="Parfums, PC, Cuisine…"></label>
        <button class="btn primary block" data-act="fold-new" style="margin-top:8px">Créer et ranger ${S.ids.size} cadeau${S.ids.size > 1 ? 'x' : ''}</button>
        ${fs.length ? `<h3 class="section-title" style="margin-top:16px">Ou dans un dossier existant</h3>${fs.map((f) => `<button class="btn block" style="margin-top:8px;text-align:left" data-act="fold-add" data-id="${f.id}">${esc(f.title)}</button>`).join('')}` : ''}
        ${ui.folder ? '<button class="btn block" style="margin-top:14px" data-act="fold-out">Sortir du dossier</button>' : ''}`);
      setTimeout(() => body?.querySelector?.('#foldName')?.focus(), 120);
    },
    'fold-new': async (el) => {
      const name = ($('#foldName')?.value || '').trim();
      if (!name) { toast('Donne un nom au dossier'); return; }
      await foldCreate(name, [...(ui.sel?.ids || [])], el);
    },
    'fold-add': async (el) => { await foldMove([...(ui.sel?.ids || [])], el.dataset.id, el); },
    'fold-out': async (el) => { await foldMove([...(ui.sel?.ids || [])], null, el); },
    'fold-menu': (el) => {
      openModal('Dossier', `<button class="btn block" data-act="fold-rename" data-id="${el.dataset.id}">${ICONS.edit} Renommer</button>
        <button class="btn block" data-act="fold-move" data-id="${el.dataset.id}" style="margin-top:8px">Déplacer vers une autre liste…</button>
        <button class="btn danger block" data-act="fold-del" data-id="${el.dataset.id}" style="margin-top:8px">${ICONS.trash} Supprimer le dossier (les cadeaux restent dans la liste)</button>`);
    },
    'fold-move': async (el) => {
      const f = (cur.folders || []).find((x) => x.id === el.dataset.id); if (!f) return;
      let lists;
      try { lists = (await q(sb.from('lists').select('id,title,visibility').eq('owner_id', me.id).order('created_at', { ascending: false }))).filter((l) => l.id !== cur.list.id); }
      catch (e) { return fail(e); }
      if (!lists.length) return toast('Tu n’as pas d’autre liste : crées-en une d’abord.');
      const lab = (l) => (l.visibility === 'private' ? 'Privée' : l.visibility === 'group' ? 'Groupe' : 'Personnes choisies');
      const body = openModal(`Déplacer le dossier « ${f.title} » vers…`, `<p class="hint">Le dossier est recréé dans l’autre liste avec tous ses cadeaux. Dans « Tous », les cadeaux restent visibles un par un.</p>` + lists.map((l) => `<button class="btn block" style="margin-top:8px;text-align:left" data-act="fold-move-go" data-id="${f.id}" data-to="${l.id}">${esc(l.title)} <small style="opacity:.65">· ${lab(l)}</small></button>`).join(''));
      body.__lists = lists;
    },
    'fold-move-go': async (el) => {
      const f = (cur.folders || []).find((x) => x.id === el.dataset.id);
      const body = el.closest('.sheet-body') || $('.sheet-body');
      const dst = (body?.__lists || []).find((l) => l.id === el.dataset.to);
      if (!f || !dst) return;
      const from = cur.list, ids = cur.items.filter((i) => i.folder_id === f.id).map((i) => i.id);
      if ((VIS_RANK[dst.visibility] ?? 0) > (VIS_RANK[from.visibility] ?? 0) && !confirm(`« ${dst.title} » est plus visible que « ${from.title} » : les cadeaux de ce dossier seront visibles par ${dst.visibility === 'group' ? 'tout le groupe' : 'plus de monde'}. Continuer ?`)) return;
      busy(el);
      try {
        // Un dossier du même nom existe déjà là-bas ? On le réutilise (fusion).
        const same = (await q(sb.from('folders').select('id, title').eq('list_id', dst.id))).find((x) => x.title.trim().toLowerCase() === f.title.trim().toLowerCase());
        const nf = same || await q(sb.from('folders').insert({ list_id: dst.id, title: f.title }).select('id, title, created_at').single());
        if (ids.length) await q(sb.from('items').update({ list_id: dst.id, folder_id: nf.id }).in('id', ids));
        await q(sb.from('folders').delete().eq('id', f.id));
        closeModal();
        cur.items = cur.items.filter((i) => !ids.includes(i.id));
        cur.folders = cur.folders.filter((x) => x.id !== f.id); ui.folder = null; paintList();
        const shortT = dst.title.length > 16 ? dst.title.slice(0, 15).trim() + '…' : dst.title;
        toastUndo(`Dossier déplacé · ${shortT}`, async () => {
          const back = await q(sb.from('folders').insert({ list_id: from.id, title: f.title }).select('id').single());
          if (ids.length) await q(sb.from('items').update({ list_id: from.id, folder_id: back.id }).in('id', ids));
          if (!same) await q(sb.from('folders').delete().eq('id', nf.id));
          toast('Dossier remis dans la liste');
          refresh();
        }, 4000);
      } catch (e) { idle(el); fail(e); }
    },
    'fold-rename': (el) => {
      const f = (cur.folders || []).find((x) => x.id === el.dataset.id); if (!f) return;
      openModal('Renommer le dossier', `<label>Nom<input id="foldName" maxlength="60" value="${esc(f.title)}"></label><button class="btn primary block" data-act="fold-rename-go" data-id="${f.id}" style="margin-top:8px">Enregistrer</button>`);
    },
    'fold-rename-go': async (el) => {
      const name = ($('#foldName')?.value || '').trim(); if (!name) return;
      busy(el);
      try { await q(sb.from('folders').update({ title: name }).eq('id', el.dataset.id)); const f = cur.folders.find((x) => x.id === el.dataset.id); if (f) f.title = name; closeModal(); paintList(); } catch (e) { fail(e); }
    },
    'fold-del': async (el) => {
      if (!confirm('Supprimer ce dossier ? Les cadeaux restent dans la liste.')) return;
      busy(el);
      try { await q(sb.from('folders').delete().eq('id', el.dataset.id)); cur.items.forEach((i) => { if (i.folder_id === el.dataset.id) i.folder_id = null; }); cur.folders = cur.folders.filter((x) => x.id !== el.dataset.id); ui.folder = null; closeModal(); toast('Dossier supprimé'); paintList(); } catch (e) { fail(e); }
    },
    'recv-one': async (el) => {
      const it = cur.items.find((i) => i.id === el.dataset.id);
      if (it) await recvModal([it], cur.list.occasion || '');
    },
    'recv-all': async (el) => {
      if (el.dataset.key) { try { localStorage.setItem('recvHide:' + el.dataset.key, '1'); } catch { /* sans effet */ } }
      await recvModal(await ownWishItems(), el.dataset.occ || '');
    },
    'recv-go': async (el) => {
      const m = el.closest('.sheet-body'), v = (n) => (m.querySelector(`[name=${n}]`)?.value || '').trim();
      const on = v('on') || isoDay(new Date()), occ = v('occ') || null;
      const rows = [...m.querySelectorAll('input[type=checkbox]:checked')].map((c) => {
        const it = (ui.recv || []).find((i) => i.id === c.dataset.id), who = m.querySelector(`[data-who="${c.dataset.id}"]`)?.value || '';
        if (!it) return null;
        const base = { item_id: it.id, list_id: it.list_id, recipient_id: me.id, declared_by: me.id, confirmed: false, title: it.title, price: it.price ?? null, image_url: it.image_url || null, occasion: occ, given_on: on, visible_on: on };
        return who && who !== '?' ? { ...base, giver_id: who } : { ...base, giver_name: 'Quelqu’un' };
      }).filter(Boolean);
      if (!rows.length) { toast('Coche au moins un cadeau'); return; }
      busy(el);
      try { await q(sb.from('gifts').insert(rows)); closeModal(); toast(rows.length > 1 ? 'Rangés dans ton historique' : 'Rangé dans ton historique'); } catch (e) { fail(e); }
      refresh();
    },
    'gift-ok': (el) => {
      openModal('C’est bien toi ?', `<p class="fiche-item"><small>Confirme que tu as offert ce cadeau. Précise le prix payé pour ton Bilan.</small></p>
        <label>Prix payé (€)<input name="price" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(el.dataset.price || '')}" placeholder="facultatif"></label>
        <button class="btn primary block" data-act="gift-ok-go" data-id="${el.dataset.id}">Oui, c’est moi</button>`);
    },
    'gift-ok-go': async (el) => {
      const m = el.closest('.sheet-body'), pv = (m.querySelector('[name=price]')?.value || '').trim();
      busy(el);
      try { await q(sb.from('gifts').update({ confirmed: true, price: pv === '' ? null : Math.max(0, Number(pv) || 0) }).eq('id', el.dataset.id)); closeModal(); toast('Confirmé'); } catch (e) { fail(e); }
      refresh();
    },
    'thanks-open': (el) => {
      openModal('Dire merci', `<p class="fiche-item"><b>${esc(el.dataset.t)}</b><br><small>Un petit mot, ou juste le cœur : la personne reçoit une notification.</small></p>
        <label>Ton message (facultatif)<input name="msg" maxlength="200" placeholder="Merci, j’adore !"></label>
        <button class="btn primary block" data-act="thanks-go" data-id="${el.dataset.id}">Envoyer un merci 💛</button>`);
    },
    'thanks-go': async (el) => {
      const msg = (el.closest('.sheet-body').querySelector('[name=msg]')?.value || '').trim();
      busy(el);
      try { await q(sb.rpc('say_thanks', { p_gift: el.dataset.id, p_msg: msg || null })); closeModal(); toast('Merci envoyé 💛'); } catch (e) { fail(e); }
      refresh();
    },
    'gift-del': async (el) => {
      if (!confirm(el.dataset.decl ? 'Retirer ce cadeau de ton historique ? Il reviendra dans la liste de la personne.' : 'Remettre ce cadeau dans la liste ? Il disparaîtra de ton historique.')) return;
      try { await q(sb.from('gifts').delete().eq('id', el.dataset.id)); toast('Remis dans la liste'); } catch (e) { fail(e); }
      refresh();
    },
    unreserve: async (el) => { await q(sb.from('reservations').delete().eq('item_id', el.dataset.id)); toast('Réservation annulée'); refresh(); },
    'group-share': (el) => shareListsModal(el.dataset.gid),
    'group-invite': (el) => inviteModal(el.dataset.gid, false),
    'inv-yes': async (el) => {
      busy(el);
      try { const gid = await q(sb.rpc('group_invite_respond', { p_invite: el.dataset.id, p_accept: true })); toast('Groupe rejoint 🎉'); location.hash = '#/group/' + gid; setTimeout(() => shareListsModal(gid), 700); } catch (e) { fail(e); idle(el); }
    },
    'inv-no': async (el) => {
      busy(el);
      try { await q(sb.rpc('group_invite_respond', { p_invite: el.dataset.id, p_accept: false })); toast('Invitation refusée'); refresh(); } catch (e) { fail(e); idle(el); }
    },
    'new-group': () => {
      const body = openModal('Nouveau groupe', `<form id="grpForm"><label>Nom du groupe<input name="name" required maxlength="60" placeholder="Famille de maman, Amis, Belle-famille…"></label><button class="btn primary block" type="submit">Créer</button></form>`);
      $('#grpForm', body).onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button', e.target); busy(btn);
        try {
          const g = await q(sb.from('groups').insert({ name: e.target.elements.name.value.trim(), owner_id: me.id }).select('id').single());
          closeModal(); location.hash = '#/group/' + g.id;
          setTimeout(() => inviteModal(g.id, true), 700);
        } catch (err) { fail(err); btn.disabled = false; }
      };
    },
    'rename-group': () => {
      const g = cur.group, mine = aliasMap[g.id] || '';
      const body = openModal('Renommer pour moi', `<form id="renForm"><label>Ton surnom pour ce groupe<input name="name" maxlength="60" placeholder="${esc(g.name)}" value="${esc(mine)}"></label>
        <p class="hint">Visible seulement par toi. Les autres membres continuent de voir « ${esc(g.name)} ».</p>
        <button class="btn primary block" type="submit">Enregistrer</button>
        ${mine ? '<button class="btn block" type="button" id="renReset" style="margin-top:8px">Remettre le nom d’origine</button>' : ''}
        ${g.owner_id === me.id ? '<button class="btn block" type="button" id="renReal" style="margin-top:8px">Changer le vrai nom (visible par tous)</button>' : ''}</form>`);
      const inp = $('input', body); setTimeout(() => { inp.focus(); inp.select(); }, 150);
      const save = async (alias) => {
        if (alias) await q(sb.from('group_aliases').upsert({ user_id: me.id, group_id: g.id, alias, updated_at: new Date().toISOString() }));
        else await q(sb.from('group_aliases').delete().eq('user_id', me.id).eq('group_id', g.id));
        await loadAliases(); closeModal(); toast(alias ? 'Surnom enregistré ✓ (visible que par toi)' : 'Nom d’origine rétabli'); refresh();
      };
      $('#renForm', body).onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button[type=submit]', e.target); busy(btn);
        try { const v = e.target.elements.name.value.trim(); await save(v && v !== g.name ? v : ''); } catch (err) { fail(err); btn.disabled = false; }
      };
      const rs = $('#renReset', body); if (rs) rs.onclick = async () => { try { await save(''); } catch (err) { fail(err); } };
      const rr = $('#renReal', body); if (rr) rr.onclick = () => { closeModal(); setTimeout(() => acts['rename-group-real'](), 200); };
    },
    'rename-group-real': () => {
      const body = openModal('Renommer le groupe pour tous', `<form id="renForm"><label>Nom du groupe<input name="name" required maxlength="60" value="${esc(cur.group.name)}"></label><p class="hint">Tous les membres verront ce nouveau nom (sauf ceux qui ont un surnom).</p><button class="btn primary block" type="submit">Enregistrer</button></form>`);
      const inp = $('input', body); setTimeout(() => { inp.focus(); inp.select(); }, 150);
      $('#renForm', body).onsubmit = async (e) => {
        e.preventDefault();
        const btn = $('button', e.target); busy(btn);
        try {
          const name = e.target.elements.name.value.trim();
          await q(sb.from('groups').update({ name }).eq('id', cur.group.id));
          closeModal(); toast('Groupe renommé ✓'); refresh();
        } catch (err) { fail(err); btn.disabled = false; }
      };
    },
    'join-group': () => {
      const body = openModal('Rejoindre un groupe', `<form id="joinForm"><label>Code d’invitation<input name="code" required placeholder="a1b2c3d4" autocapitalize="none" autocomplete="off"></label><button class="btn primary block" type="submit">Rejoindre</button></form>`);
      $('#joinForm', body).onsubmit = (e) => { e.preventDefault(); const c = e.target.elements.code.value.trim(); closeModal(); doJoin(c); };
    },
    'copy-val': async (el) => { try { await navigator.clipboard.writeText(el.dataset.v); toast('Copié : ' + el.dataset.v); } catch (_) { toast('Sélectionne le texte et copie-le'); } },
    'copy-link': async (el) => { try { await navigator.clipboard.writeText(el.dataset.link); toast(el.dataset.msg || 'Lien copié'); } catch (_) { toast('Sélectionne le lien et copie-le'); } },
    'share-link': async (el) => {
      if (navigator.share) { try { await navigator.share({ title: 'Gratitude', text: `Rejoins « ${el.dataset.name} » sur Gratitude`, url: el.dataset.link }); } catch (_) { /* annulé */ } }
      else acts['copy-link'](el);
    },
    'leave-group': async () => {
      if (!confirm('Quitter ce groupe ?')) return;
      await q(sb.from('group_members').delete().eq('group_id', cur.group.id).eq('user_id', me.id));
      location.hash = '#/groups';
    },
    'del-group': async () => {
      const G = cur.group; location.hash = '#/groups';
      softDelete(`Groupe « ${G.name} » supprimé`, G.id, () => q(sb.from('groups').delete().eq('id', G.id)), () => refresh());
    },
    medal: (el) => medalModal(el.dataset.id),
    'push-start': async (el) => {
      busy(el);
      try { await pushEnable(); toast('Notifications activées'); } catch (e) { if (e.message !== 'denied') fail(e); }
      refresh();
    },
    'push-on': async (el) => {
      busy(el);
      try { await pushEnable(); toast('Notifications activées'); } catch (e) { if (e.message !== 'denied') fail(e); }
      drawPush();
    },
    'push-off': async (el) => { busy(el); await pushOff(); toast('Notifications désactivées sur ce téléphone'); drawPush(); },
    'push-test': async (el) => {
      busy(el);
      try {
        const { data, error } = await sb.functions.invoke('send-push', { body: { action: 'test' } });
        if (error) throw error;
        toast(data?.sent ? 'Test envoyé, regarde ton téléphone' : 'Rien n’est parti (' + (data?.errors?.[0] || (data?.subs ? 'erreur' : 'aucun téléphone enregistré')) + '). Désactive puis réactive les notifications');
      } catch (e) { fail(e); }
      drawPush();
    },
    logout: async () => { await pushDetach().catch(() => {}); await sb.auth.signOut(); me = null; profile = null; cur = null; location.hash = '#/'; route(); }
  };

  // Appui long sur un cadeau de sa liste : démarre la sélection avec ce cadeau coché.
  (() => {
    let timer = null, sx = 0, sy = 0, fired = false;
    const stop = () => { clearTimeout(timer); timer = null; };
    document.addEventListener('pointerdown', (e) => {
      const card = e.target.closest && e.target.closest('article.item[data-id]');
      if (!card || !cur || !cur.canEdit || ui.sel || ui.lot || e.target.closest('button, select, input')) return;
      fired = false; sx = e.clientX; sy = e.clientY; stop();
      timer = setTimeout(() => {
        fired = true; timer = null;
        ui.sel = { listId: cur.list.id, ids: new Set([card.dataset.id]) };
        try { navigator.vibrate && navigator.vibrate(15); } catch { /* sans effet */ }
        paintList();
      }, 500);
    });
    document.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) stop(); });
    ['pointerup', 'pointercancel', 'scroll'].forEach((t) => document.addEventListener(t, stop, true));
    document.addEventListener('click', (e) => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } }, true);
    document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('article.item[data-id]') && cur && cur.canEdit) e.preventDefault(); });
  })();
  document.addEventListener('submit', (e) => { const f = e.target.closest && e.target.closest('form.qa'); if (f) { e.preventDefault(); quickAdd(f); } });
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g && !e.target.closest('a, button')) location.hash = g.dataset.go;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches?.('[data-go]')) location.hash = e.target.dataset.go;
  });
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || !acts[el.dataset.act]) return;
    e.preventDefault();
    try { await acts[el.dataset.act](el, e); } catch (err) { fail(err); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'lotBudget' && ui.lot) {
      const v0 = e.target.value.trim();
      ui.lot.budget = v0 === '' ? null : Math.max(0, Number(v0) || 0);
      try { localStorage.setItem('lot:' + ui.lot.listId, v0); } catch (er) { /* pas de stockage */ }
      lotSync();
      return;
    }
    const w = e.target.closest?.('.range2');
    if (!w) return;
    const [mn, mx, c] = syncRange(w);
    c.max = mx; c.manual = true; bud.res = null;
    bredistribute(); saveBud();
    // les autres curseurs suivent sans tout redessiner (le doigt reste sur celui qu'on bouge)
    $$('.range2').forEach((o) => { if (o !== w) { const pc = bset().people[o.dataset.p]; if (pc) { $('.hi', o).value = pc.max; syncRange(o); } } });
    const lab = w.previousElementSibling; if (lab && !lab.querySelector('.adj')) lab.insertAdjacentHTML('beforeend', ' <em class="adj">ajusté</em>');
    const sp = $('#bsplit'); if (sp) sp.innerHTML = bsplitHtml();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'itemSearch') return;
    ui.q = e.target.value; ui.limit = 30;
    const pos = e.target.selectionStart; paintList();
    const n = document.getElementById('itemSearch'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) { /* sans effet */ } }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'sortSel') { ui.sort = e.target.value; ui.limit = 30; paintList(); }
    if (e.target.id === 'budTotal') { bset().total = Math.max(0, Number(e.target.value) || 0); bredistribute(); saveBud(); bud.res = null; paintBudget(); }
    if (e.target.dataset && e.target.dataset.bp) {
      const c = bperson(e.target.dataset.bp);
      c.on = e.target.checked; c.manual = false; bredistribute(); saveBud(); bud.res = null; paintBudget();
    }
  });
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.classList.contains('pimg')) { const s = document.createElement('span'); s.innerHTML = ICONS.gift; t.replaceWith(s); }
  }, true);

  /* ------------------------------------------------------------ balayage entre les onglets */
  const TABS = ['#/', '#/groups', '#/budget', '#/profile'];
  let tx = null;
  const TAB_KEYS = ['/', '/groups', '/budget', '/profile'];
  applyTheme();
  let viewCache = {}, lastHash = null;
  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    tx = e.touches.length === 1 && t.clientX > 28 && t.clientX < window.innerWidth - 28 && !e.target.closest('.filters, .modal, input, textarea, select, .picks, .seg, details[open]') ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!tx || document.querySelector('.modal')) return;
    const t = e.changedTouches[0], dx = t.clientX - tx.x, dy = t.clientY - tx.y;
    tx = null;
    if (Math.abs(dx) < 80 || Math.abs(dy) > 60 || Math.abs(dx) < Math.abs(dy) * 2) return;
    const hash = location.hash || '#/';
    const i = TABS.indexOf(hash === '' ? '#/' : hash);
    if (i < 0) return;
    const j = i + (dx < 0 ? 1 : -1);
    if (j < 0 || j >= TABS.length) return;
    document.body.dataset.slide = dx < 0 ? 'l' : 'r';
    location.hash = TABS[j];
  }, { passive: true });

  /* ------------------------------------------------------------ routeur */
  /* ------------------------------------------------------------ mode simple (pour les personnes peu à l'aise) */
  const isSimple = () => localStorage.getItem('simpleMode') === '1';
  const setSimple = (on) => { localStorage.setItem('simpleMode', on ? '1' : '0'); document.body.classList.toggle('simple', on); };
  function sshell(title, back) {
    const v = shell({ title, back });
    $('#topbar').innerHTML = `<header class="top s-top">${back ? `<a class="s-back" href="${back}">← Retour</a>` : ''}<h1>${esc(title)}</h1></header>`;
    return v;
  }
  const sName = (l) => l.for_name || l.subj?.first_name || l.owner?.first_name || '?';
  async function sMyList(create) {
    const lists = await q(sb.from('lists').select('id, title, for_user_id, for_name').eq('owner_id', me.id).order('created_at'));
    const own = lists.filter((l) => !l.for_user_id && !l.for_name);
    const l = own.find((x) => x.title === 'Mes envies') || own.find((x) => x.title !== INBOX) || own[0];
    if (l || !create) return l || null;
    const g = await q(sb.from('group_members').select('group_id').eq('user_id', me.id).limit(1)).catch(() => []);
    return q(sb.from('lists').insert({ title: 'Mes envies', owner_id: me.id, visibility: g[0] ? 'group' : 'private', group_id: g[0]?.group_id || null }).select('id, title').single());
  }
  async function viewSimple(sub, arg, quiet) {
    const gen = ++renderGen;
    document.body.classList.add('simple');
    try {
      if (!sub) {
        const v = sshell('Bonjour ' + profile.first_name, null);
        v.innerHTML = `<a class="sbig" href="#/s/envies"><b>Mes envies</b><small>Ce qui me ferait plaisir</small></a>
          <a class="sbig b2" href="#/s/offrir"><b>Offrir un cadeau</b><small>Voir les idées des autres</small></a>
          <a class="sbig b3" href="#/s/prevu"><b>Ce que j’ai prévu</b><small>Les cadeaux dont je m’occupe</small></a>
          <a class="sbig mini" href="#/s/profil"><b>Mon profil</b><small>Mes tailles et mes réglages</small></a>
          <a class="slink" href="#/s/reglages">Paramètres</a>`;
        return;
      }
      if (sub === 'envies') {
        const v = sshell('Mes envies', '#/s');
        if (!quiet) v.innerHTML = loading;
        const list = await sMyList(false);
        const items = list ? await q(sb.from('items').select('id, title, note, image_url').eq('list_id', list.id).order('created_at', { ascending: false })) : [];
        if (gen !== renderGen) return;
        v.innerHTML = `<div class="sadd"><label for="sIdea">Qu’est-ce qui te ferait plaisir ?</label><input id="sIdea" class="sinput" type="text" autocomplete="off" placeholder="Par exemple : un pull bleu">
          <label for="sNote" class="slab">Précisions ? <small>(facultatif : couleur, taille…)</small></label><input id="sNote" class="sinput" type="text" autocomplete="off" placeholder="Par exemple : bleu, taille M">
          <input id="sPhoto" type="file" accept="image/*" hidden><button type="button" class="sbtn ghost" data-act="s-photo">Ajouter une photo <span id="sPhotoOk"></span></button>
          <button class="sbtn" data-act="s-add">Ajouter à ma liste</button></div>
          ${items.length ? `<h2 class="stitle">Ma liste</h2>${items.map((i) => `<div class="srow">${safeUrl(i.image_url) ? `<img class="sthumb" src="${esc(safeUrl(i.image_url))}" alt="" loading="lazy">` : ''}<span>${esc(i.title)}${i.note ? `<small class="snote">${esc(i.note)}</small>` : ''}</span><button class="sbtn small" data-act="s-del-ask" data-id="${i.id}" data-t="${esc(i.title)}">Enlever</button></div>`).join('')}` : '<p class="sempty">Ta liste est vide pour l’instant.</p>'}`;
        $('#sPhoto')?.addEventListener('change', (e) => { $('#sPhotoOk').textContent = e.target.files[0] ? '✓ choisie' : ''; });
        return;
      }
      if (sub === 'offrir' && !arg) {
        const v = sshell('Offrir un cadeau', '#/s');
        if (!quiet) v.innerHTML = loading;
        const lists = (await q(sb.from('lists').select('id, owner_id, for_user_id, for_name, subj:for_user_id(first_name), owner:owner_id(first_name)').neq('owner_id', me.id))).filter((l) => l.for_user_id !== me.id);
        if (gen !== renderGen) return;
        const by = new Map();
        lists.forEach((l) => { const k = l.for_user_id || l.owner_id; if (!by.has(k)) by.set(k, sName(l)); });
        v.innerHTML = by.size ? `<p class="sask">Pour qui veux-tu offrir un cadeau ?</p>${[...by].map(([k, n]) => `<a class="sbig sp" href="#/s/offrir/${k}"><b>${esc(n)}</b></a>`).join('')}` : '<p class="sempty">Personne n’a encore partagé de liste avec toi.</p>';
        return;
      }
      if (sub === 'offrir') {
        const v = sshell('Idées cadeaux', '#/s/offrir');
        if (!quiet) v.innerHTML = loading;
        const lists = (await q(sb.from('lists').select('id, owner_id, for_user_id, for_name, subj:for_user_id(first_name), owner:owner_id(first_name)').neq('owner_id', me.id))).filter((l) => l.for_user_id !== me.id && (l.for_user_id || l.owner_id) === arg);
        const items = lists.length ? await q(sb.from('items').select('id, title, list_id, image_url, url, price, note').in('list_id', lists.map((l) => l.id)).order('created_at', { ascending: false })) : [];
        const det = items.some((i) => sizeKeyOf(i.title)) ? await q(sb.from('profile_details').select('sizes, shoe_size, extra').eq('user_id', arg).maybeSingle()).catch(() => null) : null;
        const res = items.length ? await q(sb.from('reservations').select('item_id, user_id').in('item_id', items.map((i) => i.id))) : [];
        if (gen !== renderGen) return;
        const name = lists[0] ? sName(lists[0]) : '';
        $('#topbar h1').textContent = name ? 'Pour ' + name : 'Idées cadeaux';
        v.innerHTML = items.length ? items.map((i) => {
          const r = res.find((x) => x.item_id === i.id);
          const act = !r ? `<button class="sbtn" data-act="s-res" data-id="${i.id}">Je m’en occupe</button>`
            : r.user_id === me.id ? `<p class="sstate">C’est toi qui t’en occupes</p><button class="sbtn small ghost" data-act="s-unres" data-id="${i.id}">Finalement non</button>`
            : '<p class="sstate">Quelqu’un s’en occupe déjà</p>';
          const sk = sizeKeyOf(i.title);
          let size = '';
          if (sk) {
            const val = sk === 'shoe_size' ? det?.shoe_size : det?.sizes?.[sk];
            const likes = det?.extra?.colors_like, avoid = det?.extra?.colors_avoid;
            size = `<p class="ssize">${val ? (sk === 'shoe_size' ? 'Sa pointure : ' : 'Sa taille : ') + `<b>${esc(val)}</b>` : 'Demande-lui sa taille avant d’acheter.'}${likes ? `<br>Couleurs aimées : ${esc(likes)}` : ''}${avoid ? `<br>Couleurs à éviter : ${esc(avoid)}` : ''}</p>`;
          }
          return `<div class="sgift">${safeUrl(i.image_url) ? `<img class="spic" src="${esc(safeUrl(i.image_url))}" alt="" loading="lazy">` : ''}<span class="sgt">${esc(i.title)}</span>${i.note ? `<p class="snote2">Précisions : ${esc(i.note)}</p>` : ''}${size}${i.price != null ? `<p class="sprice">Environ ${esc(String(Math.round(i.price)))} €</p>` : ''}${safeUrl(i.url) ? `<a class="sbtn ghost" href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener">Voir sur le site</a>` : ''}${act}</div>`;
        }).join('') : '<p class="sempty">Pas encore d’idée dans cette liste.</p>';
        return;
      }
      if (sub === 'profil') {
        const v = sshell('Mon profil', '#/s');
        if (!quiet) v.innerHTML = loading;
        const d = (await q(sb.from('profile_details').select('*').eq('user_id', me.id).maybeSingle()).catch(() => null)) || {};
        if (gen !== renderGen) return;
        const f = (id, label, val, ph) => `<label for="${id}" class="slab">${label}</label><input id="${id}" class="sinput" type="text" autocomplete="off" value="${esc(val || '')}" placeholder="${ph}">`;
        v.innerHTML = `<p class="sask">Pour que l’on t’offre le bon cadeau.</p>
          <div class="sadd">${f('pTop', 'Ma taille de haut', d.sizes?.top, 'Par exemple : M')}${f('pBottom', 'Ma taille de bas (pantalon)', d.sizes?.bottom, 'Par exemple : 40')}${f('pShoe', 'Ma pointure', d.shoe_size, 'Par exemple : 39')}${f('pLike', 'Les couleurs que j’aime', d.extra?.colors_like, 'Par exemple : bleu, vert')}${f('pAvoid', 'Les couleurs que je n’aime pas', d.extra?.colors_avoid, 'Par exemple : jaune')}
          <button class="sbtn" data-act="s-save-prof">Enregistrer</button></div>
`;
        return;
      }
      if (sub === 'reglages') {
        const v = sshell('Paramètres', '#/s');
        v.innerHTML = `<p class="sask">Affichage</p><p class="sempty" style="padding-top:0">L’affichage complet montre toutes les fonctions de l’appli : budget, groupes, médailles… Il est plus compliqué.</p><button class="sbtn" data-act="s-off">Passer à l’affichage complet</button>`;
        return;
      }
      if (sub === 'prevu') {
        const v = sshell('Ce que j’ai prévu', '#/s');
        if (!quiet) v.innerHTML = loading;
        const rows = await q(sb.from('reservations').select('item_id, it:item_id(id, title, list:list_id(for_name, subj:for_user_id(first_name), owner:owner_id(first_name)))').eq('user_id', me.id));
        if (gen !== renderGen) return;
        v.innerHTML = rows.length ? rows.map((r) => `<div class="sgift"><span class="sfor">Pour ${esc(r.it?.list ? sName(r.it.list) : '?')}</span><span class="sgt">${esc(r.it?.title || '')}</span><button class="sbtn small ghost" data-act="s-unres" data-id="${r.item_id}">Finalement non</button></div>`).join('') : '<p class="sempty">Tu n’as rien prévu pour l’instant.</p>';
        return;
      }
      location.replace('#/s');
    } catch (e) { fail(e); if (gen === renderGen) { const v = $('#view'); if (v) v.innerHTML = errBox; } }
  }

  async function route() {
    const pv = $('#view');
    if (pv && lastHash !== null && TAB_KEYS.includes(lastHash) && pv.firstElementChild && !/Chargement…|Oups/.test(pv.textContent.slice(0, 60))) viewCache[lastHash] = pv.innerHTML;
    closeModal(); unsub(); rerender = null; cur = null;
    const rid = ++routeId;
    const hash = location.hash.replace(/^#/, '') || '/';
    lastHash = hash;
    badgeSoon();
    const [, a, b, c3] = hash.split('/');
    const isFoldPage = a === 'list' && c3 === 'dossiers';
    if (!(a === 'list' && c3 && !isFoldPage)) { ui.hlItem = null; ui.fromBudget = false; } // le repère du Budget ne vit que le temps de la visite
    document.body.classList.toggle('simple', a === 's');
    if (!me) { viewCache = {}; if (a === 'join' && b) localStorage.setItem('pendingJoin', b); return renderAuth(); }
    try { localStorage.setItem('hadAccount', '1'); } catch { /* sans effet */ }
    if (!profile) return renderProfileSetup();
    if (!navigator.onLine) return renderOffline();
    if (a === 'join' && b) return doJoin(b);
    if (localStorage.getItem('pendingShare') && me && profile && rid > 1) setTimeout(() => runPendingShare().catch(fail), 50);
    const pj = localStorage.getItem('pendingJoin');
    if (pj) { localStorage.removeItem('pendingJoin'); return doJoin(pj); }

    const run = async (render, specs) => {
      rerender = async (quiet = true) => { const y = window.scrollY; await render(quiet); if (quiet) window.scrollTo(0, y); };
      const cached = TAB_KEYS.includes(hash) && viewCache[hash];
      const vw = $('#view');
      if (cached && vw) vw.innerHTML = cached; // on montre tout de suite la dernière version, puis on rafraîchit sans clignoter
      await render(!!cached);
      if (rid !== routeId || !specs) return;
      live(typeof specs === 'function' ? specs() : specs, () => rerender(true));
    };
    if (a !== 's' && a !== 'settings' && isSimple()) { location.replace('#/s'); return; }
    if (a === 's') return run((qu) => viewSimple(b, c3, qu), [{ table: 'items' }, { table: 'reservations' }]);
    window.scrollTo(0, 0);
    const vv = $('#view');
    if (vv && document.body.dataset.slide) { vv.classList.remove('sl', 'sr'); void vv.offsetWidth; vv.classList.add(document.body.dataset.slide === 'l' ? 'sl' : 'sr'); delete document.body.dataset.slide; }
    if (a === 'list' && b && c3 && !isFoldPage) focusReq = { list: b, item: c3 };
    if (a === 'list' && b) return run((qu) => viewList(b, qu), () => [{ table: 'items', filter: `list_id=eq.${b}` }, { table: 'lists', filter: `id=eq.${b}` }, { table: 'list_editors', filter: `list_id=eq.${b}` }, ...(cur && !cur.isOwner ? [{ table: 'reservations' }, { table: 'pots' }, { table: 'contributions' }, { table: 'pot_declines' }, { table: 'pot_partants' }, { table: 'notifications' }] : [])]);
    if (a === 'secret' && b) return run((qu) => viewSecret(b, qu));
    if (a === 'person' && b) return run((qu) => viewPerson(b, qu));
    if (a === 'groups') return run((qu) => viewGroups(qu), [{ table: 'group_members' }]);
    if (a === 'group' && b) return run((qu) => viewGroup(b, qu), [{ table: 'group_members' }, { table: 'lists' }]);
    if (a === 'settings') return run(() => viewSettings());
    if (a === 'bilan') return run((qu) => viewBilan(qu));
    if (a === 'historique') return run((qu) => viewHistorique(qu));
    if (a === 'profile') return run((qu) => viewProfile(qu));
    if (a === 'budget') return run((qu) => viewBudget(qu));
    if (a === 'suivi') return run((qu) => viewSuivi(qu));
    return run((qu) => viewHome(qu), [{ table: 'lists' }, { table: 'list_editors' }, { table: 'pots' }, { table: 'contributions' }, { table: 'pot_declines' }, { table: 'pot_partants' }]);
  }

  /* Partage : « Partager > Gratitude » depuis Chrome ou une appli de magasin */
  function captureShare() {
    const p = new URLSearchParams(location.search);
    if (!p.has('title') && !p.has('text') && !p.has('url')) return;
    const text = [p.get('text'), p.get('title')].filter(Boolean).join(' ');
    const url = p.get('url') || (/https?:\/\/[^\s]+/.exec(text) || [])[0] || '';
    const title = (p.get('title') || text.replace(url, '')).replace(/\s+/g, ' ').trim();
    history.replaceState(null, '', location.pathname + location.hash);
    if (url || title) localStorage.setItem('pendingShare', JSON.stringify({ url, title }));
  }
  async function runPendingShare() {
    const raw = localStorage.getItem('pendingShare');
    if (!raw) return;
    localStorage.removeItem('pendingShare');
    let sh; try { sh = JSON.parse(raw); } catch (_) { return; }
    // mes listes, celles que j'ai créées pour un proche, et les listes à plusieurs où je suis invité
    const mine = await q(sb.from('lists').select('id,title,for_name,subj:for_user_id(first_name)').eq('owner_id', me.id).order('created_at', { ascending: false }));
    const edIds = (await q(sb.from('list_editors').select('list_id').eq('user_id', me.id).eq('status', 'accepted')).catch(() => [])).map((r) => r.list_id);
    const others = edIds.length ? await q(sb.from('lists').select('id,title,owner:owner_id(first_name)').in('id', edIds)).catch(() => []) : [];
    const lists = [...mine, ...others.map((l) => ({ ...l, shared: true }))];
    const lbl = (l) => l.title + (l.shared ? ' · à plusieurs' : l.subj?.first_name || l.for_name ? ' · pour ' + (l.subj?.first_name || l.for_name) : '');
    // étape 1 : choisir la liste. Étape 2 : la même fiche que l'ajout manuel, déjà remplie par le lien partagé.
    const body = openModal('Ajouter à Gratitude', `<p class="fiche-item"><b>${esc(sh.title || sh.url)}</b>${sh.url ? `<br><small>${esc(sh.url.slice(0, 80))}</small>` : ''}</p>
      <label>Dans quelle liste ?<select id="shList">${lists.map((l) => `<option value="${l.id}">${esc(lbl(l))}</option>`).join('')}<option value="inbox">${INBOX}</option></select></label>
      <button class="btn primary block" id="shGo">Continuer</button>`);
    const sel = $('#shList', body), go = $('#shGo', body);
    const box = lists.find((l) => l.title === INBOX);
    if (box) sel.value = box.id;
    const last = localStorage.getItem('shLast'); if (last && lists.some((l) => l.id === last)) sel.value = last; // la dernière liste utilisée est proposée en premier
    go.onclick = async () => {
      go.disabled = true;
      try {
        let listId = sel.value;
        if (listId === 'inbox') listId = (await q(sb.from('lists').insert({ title: INBOX, owner_id: me.id, visibility: 'private', group_id: null }).select('id').single())).id;
        try { localStorage.setItem('shLast', listId); } catch (_) { /* facultatif */ }
        // on arrive sur la liste, vue « Tous », avec la fiche d'ajout ouverte
        Object.assign(ui, { bucket: 'all', q: '', sort: 'new', folder: null, limit: 30, openAdd: { url: sh.url || '', title: sh.title || '' } });
        closeModal();
        const target = '#/list/' + listId;
        if (location.hash === target) { if (rerender) rerender(); } else location.hash = target;
      } catch (e) { fail(e); go.disabled = false; }
    };
  }

  /* ------------------------------------------------------------ démarrage */
  async function init() {
    captureShare();
    // à chaque ouverture de l'appli : page d'accueil (sauf invitation, partage ou clic sur une notification)
    {
      const fromPush = new URLSearchParams(location.search).has('push');
      if (fromPush) history.replaceState(null, '', location.pathname + location.hash);
      if (!sessionStorage.getItem('gStarted')) {
        sessionStorage.setItem('gStarted', '1');
        if (!fromPush && !/^#\/join\//.test(location.hash) && !/[#&](type=(recovery|signup|invite|magiclink|email_change)|access_token=|error_code=|error=)/.test(location.hash) && !localStorage.getItem('pendingShare')) history.replaceState(null, '', location.pathname + '#/');
      }
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
      // clic sur une notification pendant que l'appli est ouverte
      navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.go) location.hash = new URL(e.data.go).hash || '#/'; });
    }
    if (!cfg.SUPABASE_URL || /VOTRE/.test(cfg.SUPABASE_URL) || !cfg.SUPABASE_ANON_KEY || /VOTRE/.test(cfg.SUPABASE_ANON_KEY)) return renderSetup();
    if (!window.supabase) { root.innerHTML = '<p class="empty">Impossible de charger Supabase (connexion internet ?).</p>'; return; }
    const isRecovery = /[#&?]type=recovery/.test(location.hash + location.search);
    if (/error_code=otp_expired|error_description=.*expired/i.test(location.hash)) { authNotice = 'Ce lien a expiré. Redemande-en un avec « Mot de passe oublié ? ».'; history.replaceState(null, '', location.pathname + '#/'); }
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (isRecovery && session) { me = session.user; return renderRecovery(); }
      if (session) {
        me = session.user;
        try { await loadProfile(); localStorage.setItem('meCache', JSON.stringify({ me: { id: me.id, email: me.email }, profile })); }
        catch (e) { const c = JSON.parse(localStorage.getItem('meCache') || 'null'); if (c && c.me.id === me.id && !navigator.onLine) profile = c.profile; else throw e; }
      } else if (!navigator.onLine) {
        const c = JSON.parse(localStorage.getItem('meCache') || 'null');
        if (c) { me = c.me; profile = c.profile; }
      }
    } catch (e) { console.error(e); }
    window.addEventListener('hashchange', route);
    window.addEventListener('online', () => { flushOutbox().then(() => route()); });
    window.addEventListener('offline', () => { if (me && profile) route(); });
    await route();
    if (me && profile && !profile.tour_done) { markNewsSeen(); profile.tour_done = true; sb.from('profiles').update({ tour_done: true }).eq('id', me.id).then(() => {}, () => {}); }
    else if (me && profile && lastBig() && profile.news_seen !== lastBig().id) setTimeout(() => openNews(false), 900);
    if (me && profile) { pushSync().catch(() => {}); runPendingShare().catch(fail); flushOutbox().catch(() => {}); sb.rpc('pot_reminders').then(refreshNotifs, refreshNotifs); setInterval(refreshNotifs, 20000); sb.channel('notif-' + me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${me.id}` }, () => refreshNotifs()).subscribe(); }
  }
  /* ------------------------------------------------------------ appli TEST : menu « Aperçu » (jamais dans l'appli d'origine)
     Montre les écrans d'un nouvel arrivant sans créer de compte : les boutons ne font rien de réel. */
  function setupPreview() {
    const btn = document.createElement('button');
    btn.id = 'pvBtn'; btn.type = 'button'; btn.textContent = 'Aperçu';
    document.body.append(btn);
    const closeMenu = () => { const m = document.getElementById('pvMenu'); if (m) m.remove(); };
    const play = (fn) => { closeMenu(); window.GPREVIEW = true; document.getElementById('accueil')?.remove(); document.body.classList.remove('noscroll'); fn(); };
    const showFiche = () => play(() => renderFicheIntro());
    const showNotif = (force) => play(() => renderNotifIntro(showFiche, force));
    const SCREENS = [
      ['Installation de l’appli', () => play(() => window.Installe && window.Installe.apercu && window.Installe.apercu())],
      ['Présentation (question + cartes)', () => play(() => renderIntro(openMenu))],
      ['Visite en images (les deux)', () => play(() => openVisite('both', openMenu))],
      ['Visite en images (offrir)', () => play(() => openVisite('give', openMenu))],
      ['Créer un compte', () => play(() => renderAuth(true, 'signup'))],
      ['Se connecter', () => play(() => renderAuth(true, 'login'))],
      ['« Bienvenue ! » (prénom)', () => play(() => renderProfileSetup())],
      ['Notifications (Android)', () => showNotif('off')],
      ['Notifications (iPhone)', () => showNotif('ios-install')],
      ['Ta fiche perso', () => showFiche()],
      ['Médaille gagnée (animation)', () => { closeMenu(); badgePop([MEDALS[0], MEDALS[1]]); }],
      ['Accueil d’un nouvel utilisateur', () => play(() => {
        root.innerHTML = `<header class="top"><span class="logo">${LOGO}</span><h1>Mes listes</h1></header><main>${startCard([], [], 'off')}${ficheCard(null)}<div class="card empty">${ICONS.gift}<p>Aucune liste pour l’instant.</p></div></main>`;
      })]
    ];
    function openMenu() {
      closeMenu();
      const m = document.createElement('div');
      m.id = 'pvMenu';
      m.innerHTML = `<div class="pvsheet"><h2>Aperçu des écrans</h2><p class="muted">Rien n’est envoyé : aucun compte n’est créé.</p>
        ${SCREENS.map(([t], i) => `<button type="button" class="btn block" data-pv="${i}">${esc(t)}</button>`).join('')}
        <button type="button" class="btn block" data-pv="reset" style="margin-top:14px">Repartir de zéro</button>
        <button type="button" class="btn primary block" data-pv="quit" style="margin-top:8px">Quitter l’aperçu</button>
        <button type="button" class="link" data-pv="close">Fermer</button></div>`;
      document.body.append(m);
      m.onclick = async (e) => {
        const b = e.target.closest('[data-pv]'); if (!b) { if (e.target === m) closeMenu(); return; }
        const k = b.dataset.pv;
        if (k === 'close') closeMenu();
        else if (k === 'quit') location.reload();
        else if (k === 'reset') {
          if (!confirm('Repartir de zéro ? Tu seras déconnectée de l’appli test et tout sera comme à la première visite.')) return;
          for (const st of [localStorage, sessionStorage]) for (const key of Object.keys(st)) if (key.startsWith('test:')) st.removeItem(key.slice(5));
          location.href = location.pathname;
        } else SCREENS[Number(k)][1]();
      };
    }
    btn.onclick = () => (document.getElementById('pvMenu') ? closeMenu() : openMenu());
    // en aperçu, les boutons qui feraient quelque chose de réel sont neutralisés
    document.addEventListener('click', (e) => {
      if (!window.GPREVIEW) return;
      const t = e.target.closest('#googleBtn, #notifGo, #ficheGo, #ficheLater, #resend, #forgot, .startcard a, .startcard button, .fichecard');
      if (!t) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (t.id === 'notifGo') showFiche();
      else if (t.id === 'ficheGo' || t.id === 'ficheLater') openMenu();
      else toast('Aperçu : rien n’est envoyé');
    }, true);
    document.addEventListener('submit', (e) => {
      if (!window.GPREVIEW) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.target.id === 'setupForm') showNotif('off'); else toast('Aperçu : rien n’est envoyé');
    }, true);
  }
  if (window.GTEST) setupPreview();
  init();
})();
