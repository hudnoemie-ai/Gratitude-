/* Choix du thème (saison ou fête) : partagé entre la page (avant affichage) et l'appli. */
(function () {
  var SEASONS = { winter: 'Hiver', spring: 'Printemps', summer: 'Été', autumn: 'Automne' };
  var FETES = { noel: 'Noël', valentin: 'Saint-Valentin', meres: 'Fête des mères', peres: 'Fête des pères', anniv: 'Anniversaire' };
  function seasonNow(d) { d = d || new Date(); var v = (d.getMonth() + 1) * 100 + d.getDate(); return v >= 1221 || v < 320 ? 'winter' : v < 621 ? 'spring' : v < 922 ? 'summer' : 'autumn'; }
  function easter(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); }
  function mothersDay(y) { var d = new Date(y, 4, 31); d.setDate(31 - d.getDay()); var p = easter(y); p.setDate(p.getDate() + 49); if (p.getTime() === d.getTime()) { d = new Date(y, 5, 1); d.setDate(1 + (7 - d.getDay()) % 7); } return d; }
  function fathersDay(y) { var d = new Date(y, 5, 1); d.setDate(1 + (7 - d.getDay()) % 7 + 14); return d; }
  var DAY = 86400000;
  function within(t, end) { var s = end.getTime() - 7 * DAY; return t >= s && t <= end.getTime(); }
  function feteNow(now, bday) {
    now = now || new Date(); var y = now.getFullYear(), t = new Date(y, now.getMonth(), now.getDate()).getTime();
    if (bday && /^\d{4}-\d{2}-\d{2}$/.test(bday)) {
      var m = +bday.slice(5, 7), dd = +bday.slice(8, 10);
      for (var k = -1; k <= 1; k++) { var b = new Date(y + k, m - 1, dd).getTime(); if (Math.abs(t - b) <= 7 * DAY) return 'anniv'; }
    }
    var v = (now.getMonth() + 1) * 100 + now.getDate();
    if (v >= 1210 && v <= 1226) return 'noel';
    if (v >= 209 && v <= 214) return 'valentin';
    if (within(t, mothersDay(y))) return 'meres';
    if (within(t, fathersDay(y))) return 'peres';
    return '';
  }
  // prefs : saison (auto|base|winter…), fête (auto|off|noel…) ; renvoie la clé active ou ''
  function active(sp, fp, bday, now) {
    sp = sp || 'auto'; fp = fp || 'auto';
    if (FETES[fp]) return fp;
    if (sp === 'base') return '';
    var s = SEASONS[sp] ? sp : seasonNow(now);
    if (fp === 'off' || sp !== 'auto') return s;
    return feteNow(now, bday) || s;
  }
  window.GTheme = { SEASONS: SEASONS, FETES: FETES, seasonNow: seasonNow, feteNow: feteNow, active: active };
})();
