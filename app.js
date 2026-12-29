'use strict';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf = (v, d = 1) => v == null || Number.isNaN(v) ? 'n.d.' : Number(v).toLocaleString('fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});
const sg = (v, d) => { if (v == null) return 'n.d.'; const a = nf(Math.abs(v), d); return (/[1-9]/.test(a) ? (v > 0 ? '+' : '−') : '') + a; };
const MOIS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const GAZ = {
  NO2:  {nom: 'Dioxyde d\'azote (NO₂)', u: 'µmol/m²', d: 1},
  CH4:  {nom: 'Méthane (CH₄)', u: 'ppb', d: 1},
  AER:  {nom: 'Indice d\'aérosols', u: '', d: 2},
  CO:   {nom: 'Monoxyde (CO)', u: 'mmol/m²', d: 2},
  SO2:  {nom: 'Dioxyde de soufre (SO₂)', u: 'µmol/m²', d: 0},
  HCHO: {nom: 'Formaldéhyde (HCHO)', u: 'µmol/m²', d: 0},
  O3:   {nom: 'Ozone (O₃)', u: 'mmol/m²', d: 1}
};
/* Une palette par polluant, de la plus faible à la plus forte valeur */
/* Couleurs des cartes GHGSat : du violet (faible) au rouge (fort) */
const PAL_CH4 = ['#6700ff', '#3a00ff', '#000ef1', '#00748a', '#00de20', '#49ff00', '#b4ff00', '#fff500', '#ffcf00', '#ffab00', '#ff6900', '#ff0400'];
const PAL_GAZ = {
  NO2: ['#313695', '#4575b4', '#abd9e9', '#fee090', '#f46d43', '#a50026'],
  CH4: PAL_CH4,
  AER: ['#e0f2fe', '#f1f5f9', '#fde68a', '#d97706', '#451a03'],
  CO: ['#000004', '#57106e', '#bb3754', '#f98e09', '#fcffa4'],
  SO2: ['#f8fafc', '#94a3b8', '#facc15', '#f97316', '#be123c'],
  HCHO: ['#eff6ff', '#9a99f1', '#c026d3'],
  O3: ['#064e3b', '#809455', '#ea580c']
};
const PAL_FEU = ['#fff3c4', '#fdbb63', '#f0702f', '#b3200f'];
const PAL_DIV = ['#2166ac', '#92c5de', '#f7f7f7', '#f4a582', '#b2182b'];
const PAL_PM = ['#f0fdfa', '#99e2d8', '#2ba6a0', '#0f6b74', '#062f3a'];
const PAL_T = ['#313695', '#74add1', '#fee090', '#f46d43', '#a50026'];
const INDIC = {
  feux: {nom: 'Jours de feu détectés', v: s => s.feux.length, f: v => nf(v, 0) + ' j', pal: PAL_FEU, seq: true, u: 'jours'},
  lst:  {nom: 'Sol plus chaud que ses abords (°C)', v: s => s.lst.ecart, f: v => sg(v, 1) + ' °C', pal: PAL_DIV, u: '°C'},
  mw:   {nom: 'Feu le plus puissant (MW)', v: s => s.feux.length ? Math.max(...s.feux.map(x => x[1])) : null, f: v => nf(v, 1) + ' MW', pal: PAL_FEU, seq: true, u: 'MW'},
  sol:  {nom: 'Température du sol (°C)', v: s => s.lst.site, f: v => nf(v, 1) + ' °C', pal: PAL_T, gaz: true, u: '°C', note: 'Moyenne sur la décharge, vers 11 h'},
  pm25: {nom: 'Particules fines PM2,5 (µg/m³)', v: s => moy(s.pm?.PM25), f: v => nf(v, 0) + ' µg/m³', pal: PAL_PM, gaz: true, u: 'µg/m³', note: 'Modèle régional, pas une mesure sur place'},
  pm10: {nom: 'Particules PM10 (µg/m³)', v: s => moy(s.pm?.PM10), f: v => nf(v, 0) + ' µg/m³', pal: PAL_PM, gaz: true, u: 'µg/m³', note: 'Modèle régional, pas une mesure sur place'}
};
let D, carte, mini, pixels = null, points, courant = null, serie = 'CH4', couche = 'lst', calque = null, demande = 0, lecture = null, PAN = null, S5 = null, carteP = null, barreMini, barreP;

function couleur(pal, t) {
  t = Math.max(0, Math.min(1, t)) * (pal.length - 1);
  const i = Math.min(pal.length - 2, Math.floor(t)), k = t - i;
  const h = c => [1, 3, 5].map(j => parseInt(c.substr(j, 2), 16)), a = h(pal[i]), b = h(pal[i + 1]);
  return 'rgb(' + a.map((x, j) => Math.round(x + (b[j] - x) * k)).join(',') + ')';
}
const sombre = c => { const m = c.match(/\d+/g); return c.startsWith('rgb') && .299 * m[0] + .587 * m[1] + .114 * m[2] < 70; };
function bornes(ind) {
  const v = D.sites.map(ind.v).filter(x => x != null);
  if (ind.seq) return [0, Math.max(1, ...v)];
  if (ind.gaz) { v.sort((a, b) => a - b); const q = p => v[Math.round((v.length - 1) * p)]; return [q(.02), q(.98)]; }
  const m = Math.max(...v.map(Math.abs)) || 1; return [-m, m];
}
function position(ind, v, [a, b]) { const t = (v - a) / (b - a); return ind.seq ? Math.sqrt(t) : t; }
function filtres() {
  const r = $('#region').value, q = $('#cherche').value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return D.sites.filter(s => (!r || s.region === r) &&
    (!q || (s.commune + ' ' + s.nom + ' ' + s.dept).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(q)));
}
function majListe() {
  const ind = INDIC[$('#indic').value], b = bornes(ind);
  const L = filtres().sort((x, y) => (ind.v(y) ?? -1e9) - (ind.v(x) ?? -1e9));
  $('#compte').textContent = L.length ? L.length + (L.length > 1 ? ' décharges, de la plus forte valeur à la plus faible' : ' décharge') : 'Aucune décharge ne correspond. Élargissez la recherche.';
  $('#sites').innerHTML = L.map(s => `<li><button type="button" data-id="${s.id}" aria-current="${s.id === courant}"><b>${esc(s.commune)}</b><span class="val">${ind.v(s) == null ? 'n.d.' : ind.f(ind.v(s))}</span><small>${esc(s.nom)}, ${esc(s.region)}</small></button></li>`).join('');
  points.clearLayers();
  L.slice().reverse().forEach(s => {
    const v = ind.v(s);
    L_point(s, v == null ? '#999' : couleur(ind.pal, position(ind, v, b)), v == null ? 'n.d.' : ind.f(v));
  });
  discrets();
  $('#legende').innerHTML = `<b>${esc(ind.nom)}</b>${barreV({u: ind.u, pal: ind.pal, a: b[0], b: b[1], pos: v => position(ind, v, b)})}<span>${ind.note || (ind.seq ? 'Échelle resserrée vers les fortes valeurs' : 'Écart par rapport au voisinage')}${ind.gaz ? '. Au-delà des bouts, la couleur ne change plus.' : ''}</span>`;
}
/* ---------- Animation des gaz : une image par jour, découpée sur le Sénégal (outils/cartes_gaz.py) ---------- */
const VITESSES = {lente: 1400, normale: 800, rapide: 350}, TITRE_ANIM = '▶ Animation de l\'air, jour par jour';
const ANIM = {
  NO2: {pal: ['#ffffcc', '#fed976', '#fd8d3c', '#e31a1c', '#800026'], note: ''},
  CO: {pal: ['#eff3ff', '#bdd7e7', '#6baed6', '#2171b5', '#08306b'], note: ''},
  AER: {pal: ['#fff7f3', '#fcc5c0', '#f768a1', '#ae017e', '#49006a'], note: 'Une valeur élevée signale des poussières ou des fumées dans l\'air. '},
  POUS: {nom: 'Poussières près du sol', u: 'µg/m³', modele: true, pal: ['#fffbeb', '#fde68a', '#d9a441', '#8f5a1c', '#3f220a'], note: 'Poussière minérale soulevée par le vent. Attention : la tache très foncée du Ferlo (centre) vient du modèle, le satellite ne la confirme pas. '},
  PM25: {nom: 'Particules fines (PM2,5)', u: 'µg/m³', modele: true, pal: ['#f0fdfa', '#99e2d8', '#2ba6a0', '#0f6b74', '#062f3a'], note: 'Toutes origines : poussières surtout, fumées, trafic. Attention : la tache très foncée du Ferlo (centre) vient du modèle, le satellite ne la confirme pas. '}
};
const infoAnim = g => ({...GAZ[g], ...ANIM[g]});
let anim = null;
const mercY = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360));
function discrets() { if (anim) points.eachLayer(p => p.setStyle({fillColor: '#fff', color: '#1b241c'}).setRadius(4)); }
async function imagesGaz(ix, gaz) {
  const g = ix.gaz[gaz], pal = Array.from({length: 256}, (_, c) => couleur(ANIM[gaz].pal, ((g.base || 0) + (c - 1) * g.pas - (g.min || 0)) / (g.max - (g.min || 0))).match(/\d+/g).map(Number));
  const M = (await Promise.all(Object.keys(g.jours).map(async j => {
    const im = new Image(); im.src = `data/cartes/${gaz}-${j}.png?v=${g.jours[j]}`;
    try { await im.decode(); } catch (x) { return null; }
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const k = c.getContext('2d', {willReadFrequently: true}); k.drawImage(im, 0, 0);
    const d = k.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const v = p[i]; if (v) [p[i], p[i + 1], p[i + 2]] = pal[v]; else p[i + 3] = 0; }
    k.putImageData(d, 0, 0); return {j, c};
  }))).filter(Boolean);
  if (!M.length) throw new Error('aucune image');
  return M;
}
async function ouvrirAnim() {
  const b = $('#b-anim'); if (anim || b.disabled) return; b.disabled = true; b.textContent = 'Chargement…';
  try {
    const lis = async u => { const r = await fetch(u, {cache: 'no-cache'}); if (!r.ok) throw new Error(r.status); return r.json(); };
    const [ix, sen] = await Promise.all([lis('data/cartes/index.json'), lis('data/senegal.json')]);
    await lis('data/cartes/modele.json').then(m => Object.assign(ix.gaz, m.gaz), () => null);
    const feux = await lis('data/feux.json').then(x => x.jours, () => null);
    const choix = Object.keys(ANIM).filter(g => ix.gaz[g] && Object.keys(ix.gaz[g].jours).length), gaz = choix[0], images = await imagesGaz(ix, gaz), [o, su, e, no] = ix.emprise;
    const F = 3, toile = document.createElement('canvas'), W = toile.width = images[0].c.width * F, H = toile.height = images[0].c.height * F, k = toile.getContext('2d');
    k.beginPath();
    sen.forEach(p => p.forEach(r => { r.forEach(([la, lo], i) => k[i ? 'lineTo' : 'moveTo']((lo - o) / (e - o) * W, (mercY(no) - mercY(la)) / (mercY(no) - mercY(su)) * H)); k.closePath(); }));
    k.clip('evenodd'); k.imageSmoothingEnabled = false;
    if (!carte.getPane('gaz')) carte.createPane('gaz').style.cssText += ';z-index:350;pointer-events:none';
    const voile = window.L.svgOverlay(toile, [[su, o], [no, e]], {pane: 'gaz'});
    const calques = window.L.layerGroup([voile, window.L.polygon(sen, {pane: 'gaz', color: '#1b241c', weight: 1.5, fill: false, interactive: false})]).addTo(carte);
    anim = {ix, gaz, feux, points: window.L.layerGroup().addTo(calques), rendu: window.L.canvas({padding: .3, pane: 'gaz'}), images, cache: {[gaz]: images}, toile: k, W, H, calques, i: 0, minuteur: null, demande: 0};
    $('#legende').hidden = true; b.hidden = true;
    const el = $('#anim'); el.hidden = false;
    el.innerHTML = `<div class="titre-g"><select id="an-gaz" aria-label="Paramètre affiché">${[['Mesuré par satellite', false], ['Calculé par un modèle', true]].map(([t, m]) => { const G = choix.filter(g => !!ANIM[g].modele === m); return G.length ? `<optgroup label="${t}">${G.map(g => `<option value="${g}">${esc(infoAnim(g).nom)}</option>`).join('')}</optgroup>` : ''; }).join('')}</select><button type="button" id="an-x">Fermer</button></div>
      <div id="an-jour"></div>
      <div class="an-cmd"><button type="button" id="an-lire"></button><input type="range" id="an-pos" min="0" aria-label="Jour affiché"><select id="an-v" aria-label="Vitesse">${Object.keys(VITESSES).map(v => `<option${v === 'lente' ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      <div id="an-leg"></div><label class="an-tr">Transparence<input type="range" id="an-tr" min="0" max="100" step="5" value="0"><output id="an-trv">0 %</output></label><span id="an-note"></span>`;
    $('#an-x').onclick = fermerAnim; $('#an-lire').onclick = () => anim.minuteur ? pauseAnim() : lireAnim();
    $('#an-pos').oninput = x => { pauseAnim(); imageAnim(+x.target.value); }; $('#an-v').onchange = lireAnim; $('#an-gaz').onchange = x => gazAnim(x.target.value);
    $('#an-tr').oninput = x => { voile.setOpacity(1 - x.target.value / 100); $('#an-trv').textContent = x.target.value + ' %'; };
    discrets(); cadreAnim(); imageAnim(0); carte.options.zoomSnap = .1;
    const etroit = innerWidth <= 900;
    carte.fitBounds([[12.3, -17.55], [16.7, -11.35]], {paddingTopLeft: [etroit ? 8 : 312, 12], paddingBottomRight: [etroit ? 8 : 56, etroit ? el.offsetHeight + 32 : 12], animate: false});
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) pauseAnim(); else lireAnim();
  } catch (x) { b.textContent = 'Animation indisponible, réessayer'; }
  b.disabled = false; if (b.textContent === 'Chargement…') b.textContent = TITRE_ANIM;
}
function cadreAnim() {
  const g = anim.ix.gaz[anim.gaz], u = infoAnim(anim.gaz).u, n = v => String(v).replace('-', '−');
  $('#an-pos').max = anim.images.length - 1;
  $('#an-leg').innerHTML = echelle('', ANIM[anim.gaz].pal, [g.min ? `${n(g.min)} et moins` : '0', `${n(g.max)}${u ? ' ' + u : ''} et plus`], '');
  $('#an-note').textContent = ANIM[anim.gaz].note + (ANIM[anim.gaz].modele ? 'Moyenne du jour calculée par le modèle CAMS, pas une mesure : chaque case fait environ 45 km. Source : Copernicus Atmosphere Monitoring Service, via Open-Meteo.' : '');
}
/* Feux du jour affiché, au-dessus du gaz */
function feuxAnim() {
  if (!anim.feux) return; anim.points.clearLayers();
  const F = anim.feux[anim.images[anim.i].j];
  if (F) F.forEach(f => window.L.circleMarker([f[0], f[1]], {renderer: anim.rendu, pane: 'gaz', radius: 2.2, weight: .7, color: '#fff', fillColor: '#000', fillOpacity: 1, interactive: false}).addTo(anim.points));
}
/* Change de gaz en gardant le même jour, ou le plus proche disponible */
async function gazAnim(gaz) {
  const A = anim, n = ++A.demande, jour = () => A.images[A.i].j;
  if (!A.cache[gaz]) {
    $('#an-jour').textContent = 'Chargement…'; const lisait = A.minuteur; pauseAnim();
    try { A.cache[gaz] = await imagesGaz(A.ix, gaz); } catch (x) { if (anim === A && n === A.demande) { $('#an-gaz').value = A.gaz; imageAnim(A.i); $('#an-note').textContent = 'Cette carte n\'a pas pu être chargé. Réessayez.'; } return; }
    if (anim !== A || n !== A.demande) return; if (lisait) lireAnim();
  }
  const t = Date.parse(jour()), M = A.cache[gaz]; let i = 0;
  M.forEach((m, k) => { if (Math.abs(Date.parse(m.j) - t) < Math.abs(Date.parse(M[i].j) - t)) i = k; });
  A.gaz = gaz; A.images = M; cadreAnim(); imageAnim(i);
}
function imageAnim(i) {
  const {images: M, toile: k, W, H} = anim; anim.i = i = (i + M.length) % M.length;
  k.fillStyle = '#b4b4b4'; k.fillRect(0, 0, W, H); k.drawImage(M[i].c, 0, 0, W, H);
  $('#an-jour').textContent = dateFr(M[i].j); $('#an-pos').value = i; $('#an-pos').setAttribute('aria-valuetext', dateFr(M[i].j));
  feuxAnim();
}
function lireAnim() { clearInterval(anim.minuteur); anim.minuteur = setInterval(() => imageAnim(anim.i + 1), VITESSES[$('#an-v').value]); $('#an-lire').textContent = '❚❚ Pause'; }
function pauseAnim() { clearInterval(anim.minuteur); anim.minuteur = null; $('#an-lire').textContent = '▶ Lire'; }
function fermerAnim() {
  if (!anim) return; clearInterval(anim.minuteur); anim.calques.remove(); anim = null; carte.options.zoomSnap = 1;
  $('#anim').hidden = true; $('#anim').innerHTML = ''; $('#legende').hidden = false; $('#b-anim').hidden = false; majListe(); vue(); $('#b-anim').focus();
}
function L_point(s, c, txt) {
  window.L.circleMarker([s.lat, s.lon], {radius: 9, color: sombre(c) ? '#fff' : '#1b241c', weight: 1.5, fillColor: c, fillOpacity: .95})
    .bindTooltip(`<b>${esc(s.commune)}</b> · ${esc(s.nom)}<br>${txt}`).on('click', () => ouvrir(s.id)).addTo(points);
}
function echelle(t, pal, b, note, rep) {
  return `<b>${esc(t)}</b><div class="barre" style="background:linear-gradient(90deg,${pal.join(',')})">${rep == null ? '' : `<i style="left:${(100 * Math.max(0, Math.min(1, rep))).toFixed(1)}%"></i>`}</div><div class="bornes"><span>${b[0]}</span><span>${b[1]}</span></div><span>${esc(note)}</span>`;
}
/* Barre de couleurs verticale graduée, unité en tête, comme sur les cartes GHGSat */
function barreV({u, pal, a, b, pos = v => b > a ? (v - a) / (b - a) : .5, rep}) {
  const [T, d] = graduations(a, b, 7), p = v => (100 * Math.max(0, Math.min(1, pos(v)))).toFixed(1) + '%';
  let haut = -1; const L = T.filter(v => { const x = parseFloat(p(v)); if (haut >= 0 && x - haut < 9) return false; haut = x; return true; });
  return `<div class="bv">${u ? `<b>[${esc(u)}]</b>` : ''}<div class="bv-c"><div class="bv-b" style="background:linear-gradient(0deg,${pal.join(',')})">${rep == null ? '' : `<i style="bottom:${p(rep)}"></i>`}</div><div class="bv-t">${L.map(v => `<span style="bottom:${p(v)}">${nf(v, d).replace('-', '−')}</span>`).join('')}</div></div></div>`;
}
function controle(c, position, classe, html = '') {
  const k = window.L.control({position}); k.onAdd = () => { const e = window.L.DomUtil.create('div', classe); e.innerHTML = html; return e; }; k.addTo(c); return k.getContainer();
}
const NORD = '<b>N</b><svg viewBox="0 0 12 40" width="12" height="40" aria-hidden="true"><path d="M6 0 11 11H1z"/><path d="M5 10h2v30H5z"/></svg>';
/* Échelle de distance à damier noir et blanc */
function damier(c, position = 'bottomright') {
  const e = controle(c, position, 'damier');
  const maj = () => {
    const t = c.getSize(); if (!t.x) return;
    const y = t.y / 2, m = c.distance(c.containerPointToLatLng([0, y]), c.containerPointToLatLng([120, y])); if (!(m > 0)) return;
    const p = 10 ** Math.floor(Math.log10(m)), n = [8, 4, 2, 1].map(k => k * p).find(k => k <= m), km = n >= 2000, f = v => (km ? v / 1000 : v).toLocaleString('fr-FR');
    e.innerHTML = `<div style="width:${(120 * n / m).toFixed(0)}px"><i></i><i></i><i></i><i></i></div><p><span>0</span><span>${f(n / 2)}</span><span>${f(n)}</span></p><small>${km ? 'km' : 'm'}</small>`;
  };
  c.on('zoomend moveend resize viewreset', maj); c.whenReady(maj);
}
function vue() { carte.fitBounds(D.sites.map(s => [s.lat, s.lon]), {padding: [30, 30], animate: false}); }
function moy(t) { const v = (t || []).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
function dateFr(j) { const [a, m, d] = j.split('-'); return `${+d} ${MOIS[m - 1]} ${a}`; }
function moisFr(m) { const [a, b] = m.split('-'); return MOIS[b - 1] + ' ' + a; }
const sat = o => window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 19, maxNativeZoom: 17, attribution: 'Imagerie © Esri, Maxar, Earthstar Geographics', ...o});

/* ---------- Tableau de bord d'une décharge ---------- */
function fermer() { if ($('#fiche').open) $('#fiche').close(); }
function apresFermeture() {
  courant = null; pixels = null; demande++; arreter(); cacher(); if (mini) { mini.remove(); mini = null; } oterP();
  $('#fiche').innerHTML = ''; history.replaceState(null, '', location.pathname); majListe();
}
function ouvrir(id) {
  const s = D.sites.find(x => x.id === id); if (!s) return;
  if (anim) pauseAnim();
  if (mini) { mini.remove(); mini = null; } oterP();
  courant = id; pixels = null; const n = ++demande, f = $('#fiche'); history.replaceState(null, '', '#' + id);
  if (!s.gaz[serie]) serie = Object.keys(s.gaz)[0];
  if (couche !== 'lst') couche = serie;
  const rang = D.sites.filter(x => x.feux.length > s.feux.length).length + 1, m = s.meteo;
  const cle = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`, g = k => s.gaz[k];
  f.innerHTML = `<div class="tete"><img class="logo" src="img/logo-sonaged.png" alt="SONAGED" width="46" height="54"><div><h2 id="titre">${esc(s.commune)} · ${esc(s.nom)}</h2><p>${esc(s.dept)}, région de ${esc(s.region)} · ${s.lat.toFixed(5)}, ${s.lon.toFixed(5)} · ${moisFr(D.mois[0])} à ${moisFr(D.mois.at(-1))}</p></div>
   <div class="actions"><span>Exporter</span><button type="button" data-x="mois">Séries mensuelles CSV</button><button type="button" data-x="feux">Feux CSV</button>${PAN && PAN.sites[s.id] ? '<button type="button" data-x="pan">Panaches CSV</button>' : ''}<button type="button" data-x="geo">GeoJSON</button><button type="button" data-x="pdf">PDF</button><button type="button" class="fort" data-x="fermer">Fermer</button></div></div>
  <div class="grille">
   <div class="cles">${cle(s.feux.length, 'jours de feu' + (s.feux.length ? `, ${rang}${rang === 1 ? 'er' : 'e'} rang sur ${D.sites.length}` : ''))}${cle(sg(s.lst.ecart, 1) + ' °C', 'sol, par rapport aux abords')}${cle(g('NO2') ? nf(g('NO2').s, 1) : 'n.d.', 'NO₂ moyen (µmol/m²)')}${cle(g('CH4') ? nf(g('CH4').s, 1) : 'n.d.', 'CH₄ moyen (ppb)')}${cle(nf(moy(s.pm?.PM10), 0), 'PM10 (µg/m³), modèle régional')}${cle(s.surface ? nf(s.surface, 1) + ' ha' : 'n.d.', s.surface ? 'surface du contour' : 'surface, contour à tracer')}</div>
   <section class="bloc l5 b-carte"><div class="titre-g"><h3 id="mini-titre" aria-live="polite"></h3><button type="button" id="b-lst" hidden>Température du sol</button></div><div id="mini"></div><div id="mini-leg"></div></section>
   <section class="bloc l7"><div class="titre-g"><h3>Évolution mensuelle</h3><select id="serie" aria-label="Gaz affiché">${Object.keys(GAZ).filter(k => s.gaz[k]).map(k => `<option value="${k}">${esc(GAZ[k].nom)}</option>`).join('')}</select></div><div id="g-gaz"></div>
    <table style="margin-top:10px"><tbody>${Object.keys(GAZ).filter(k => s.gaz[k]).map(k => `<tr><td><button type="button" data-g="${k}">${esc(GAZ[k].nom)}</button></td></tr>`).join('')}</tbody></table>
    <p class="note">Cliquez sur un paramètre pour voir sa courbe et sa carte. Un pixel de gaz (5,5 km) inclut le voisinage de la décharge.</p></section>
   <section class="bloc l12 b-pan" id="b-pan" aria-live="polite"></section>
   ${s.id === ID_AIR ? '<section class="bloc l12" id="b-air"><h3>Air mesuré au sol près de la décharge</h3><p class="note">Chargement des mesures…</p></section>' : ''}
   <section class="bloc l6"><h3>Jours de feu par mois</h3><div id="g-feux"></div><p class="note">${s.feux.length ? 'Derniers feux : ' + s.feux.slice(-5).reverse().map(x => dateFr(x[0])).join(', ') : 'Aucun feu détecté sur la période.'}</p></section>
   <section class="bloc l6"><h3>Répartition des températures du sol</h3><div id="g-hist"><p class="note">Chargement des pixels…</p></div></section>
   <section class="bloc l4"><h3>Particules (modèle régional)</h3><div id="g-pm"></div></section>
   <section class="bloc l4"><h3>Température de l'air</h3><div id="g-t"></div></section>
   <section class="bloc l4"><h3>Pluie</h3><div id="g-p"></div></section>
   <section class="bloc l12"><details><summary>Tableau des valeurs mensuelles</summary><div class="defile">${tableMois(s)}</div></details>${m ? `<p class="note">Vent dominant : il vient ${m.sec} de novembre à avril, et ${m.hum} de juin à septembre. Humidité moyenne : ${nf(moy(m.HR), 0)} %.</p>` : ''}</section>
  </div>`;
  if (!f.open) f.showModal(); f.querySelector('[data-x=fermer]').focus({preventScroll: true, focusVisible: false}); f.scrollTop = 0; majListe();
  f.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { couche = b.dataset.g; choisir(s, couche); peindre(s); });
  $('#serie').onchange = e => { couche = e.target.value; choisir(s, couche); peindre(s); };
  $('#b-lst').onclick = () => { couche = 'lst'; peindre(s); };
  f.querySelectorAll('[data-x]').forEach(b => b.onclick = () => ({mois: () => csvMois(s), feux: () => csvFeux(s), pan: () => csvPanaches(s), geo: () => geoSite(s), pdf: imprimer, fermer})[b.dataset.x]());
  choisir(s, serie);
  barres('#g-feux', D.mois.map(k => s.feux.filter(x => x[0].startsWith(k)).length), {coul: '#c2521b', u: 'jours de feu', d: 0, h: 190, w: 560});
  if (s.pm) courbes('#g-pm', [{nom: 'PM10', c: ROUGE, v: s.pm.PM10}, {nom: 'PM2,5', c: BLEU, v: s.pm.PM25}], {u: 'µg/m³', d: 0, zero: true});
  if (m) { courbes('#g-t', [{nom: 'Température', c: ROUGE, v: m.T}], {u: '°C', d: 1}); barres('#g-p', s.series.pluie[0], {coul: BLEU, u: 'mm', d: 0}); }
  miniCarte(s, n); if (s.id === ID_AIR) blocAir(s, n);
}
function choisir(s, k) {
  serie = k; $('#serie').value = k; $('#fiche').querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === k));
    courbes('#g-gaz', [{nom: 'Décharge', c: ROUGE, v: s.series[k][0]}], {u: GAZ[k].u, d: Math.max(1, GAZ[k].d), w: 720, h: 230});
  blocIndic(s);
}
async function miniCarte(s, n) {
  mini = window.L.map('mini', {maxZoom: 19, zoomSnap: .25, scrollWheelZoom: false}); sat().addTo(mini); damier(mini); barreMini = controle(mini, 'topright', 'cadre-bv');
  mini.createPane('pixels').style.cssText += ';z-index:390;opacity:.85';
  const lim = window.L.polygon(s.limite, {color: '#e0201b', weight: 3, fill: false, interactive: false}).addTo(mini);
  const cadrer = () => { if (n !== demande) return; mini.invalidateSize({animate: false}); mini.fitBounds(lim.getBounds(), {paddingTopLeft: [14, 14], paddingBottomRight: [100, 14], maxZoom: 18, animate: false}); };
  calque = window.L.layerGroup().addTo(mini); cadrer(); requestAnimationFrame(cadrer); peindre(s);
  try {
    const r = await fetch(`data/pixels/${s.id}.json`); if (!r.ok) throw 0;
    const px = await r.json(); if (n !== demande) return; pixels = px;
    peindre(s); histogramme(px.map(p => p[0]).sort((a, b) => a - b)); cadrer();
  } catch (e) { if (n === demande) { pixels = []; peindre(s); $('#g-hist').innerHTML = '<p class="note">Pixels indisponibles.</p>'; } }
}
/* Carte de la décharge : pixels de température, ou valeur unique du gaz choisi */
function recadrer(s) { mini.invalidateSize({animate: false}); mini.fitBounds(s.limite, {paddingTopLeft: [14, 14], paddingBottomRight: [100, 14], maxZoom: 18, animate: false}); }
function arreter() { clearInterval(lecture); lecture = null; const b = $('#b-lire'); if (b) b.textContent = '▶ Voir mois par mois'; }
function peindre(s) {
  arreter();
  if (!mini || !calque) return;
  calque.clearLayers(); const gaz = couche !== 'lst', leg = $('#mini-leg');
  $('#mini-titre').textContent = (gaz ? GAZ[couche].nom : 'Température du sol') + ' sur la décharge'; $('#b-lst').hidden = !gaz;
  if (gaz) {
    const g = GAZ[couche], x = s.gaz[couche].s, d = Math.max(1, g.d), v = s.series[couche][0].filter(y => y != null), a = Math.min(...v), b = Math.max(...v);
    const M = s.series[couche][0], quand = y => moisFr(D.mois[M.indexOf(y)]), pos = y => b > a ? (y - a) / (b - a) : .5, teinte = y => couleur(PAL_GAZ[couche], pos(y));
    const forme = window.L.polygon(s.limite, {pane: 'pixels', weight: 0, fillColor: teinte(x), fillOpacity: 1, interactive: false}).addTo(calque)
      .bindTooltip('', {permanent: true, direction: 'center', className: 'valeur'}).openTooltip();
    leg.innerHTML = `<span>Mois le plus faible : ${nf(a, d)}${uni(g)} (${quand(a)}). Le plus fort : ${nf(b, d)}${uni(g)} (${quand(b)}).</span>
      <div class="mois-t"><b>Couleur de la décharge chaque mois</b><button type="button" id="b-lire">▶ Voir mois par mois</button><button type="button" id="b-moy">Moyenne</button></div>
      <div class="mois-b">${M.map((y, k) => `<button type="button" data-m="${k}" ${y == null ? 'disabled' : `style="background:${teinte(y)}"`} title="${moisFr(D.mois[k])} : ${nf(y, d)} ${g.u}" aria-label="${moisFr(D.mois[k])} : ${nf(y, d)} ${g.u}"></button>`).join('')}</div>
      <div class="bornes"><span>${moisFr(D.mois[0])}</span><span>${moisFr(D.mois.at(-1))}</span></div><span>Le satellite donne une seule valeur par mois pour toute la décharge : le pixel de gaz (5,5 km) est plus grand qu'elle.</span>`;
    const montrer = k => {
      const y = k == null ? x : M[k];
      forme.setStyle({fillColor: teinte(y)}); forme.setTooltipContent(`<b>${nf(y, d)} ${g.u}</b><br>${k == null ? 'moyenne' : moisFr(D.mois[k])}`);
      barreMini.innerHTML = barreV({u: g.u, pal: PAL_GAZ[couche], a, b, rep: y});
      leg.querySelectorAll('[data-m]').forEach(e => e.setAttribute('aria-pressed', +e.dataset.m === k && k != null));
      $('#b-moy').setAttribute('aria-pressed', k == null);
    };
    leg.querySelectorAll('[data-m]').forEach(e => e.onclick = () => { arreter(); montrer(+e.dataset.m); });
    $('#b-moy').onclick = () => { arreter(); montrer(null); };
    $('#b-lire').onclick = () => {
      if (lecture) { arreter(); return; }
      const suite = M.map((_, k) => k).filter(k => M[k] != null); let n = 0; montrer(suite[0]); $('#b-lire').textContent = '❚❚ Pause';
      lecture = setInterval(() => { if (++n < suite.length) montrer(suite[n]); else { arreter(); montrer(null); } }, 900);
    };
    montrer(null); recadrer(s);
    return;
  }
  barreMini.innerHTML = '';
  if (!pixels) { leg.textContent = 'Chargement des pixels…'; return; }
  if (!pixels.length) { leg.textContent = 'Pixels indisponibles pour ce site.'; return; }
  const v = pixels.map(p => p[0]).sort((a, b) => a - b), a = v[Math.floor(v.length * .02)], b = Math.max(v[Math.floor((v.length - 1) * .98)], a + .5);
  const rendu = window.L.canvas({padding: .3, pane: 'pixels'});
  pixels.forEach(p => { const c = couleur(PAL_T, (p[0] - a) / (b - a));
    window.L.polygon(p.slice(1), {renderer: rendu, weight: 1, color: c, fillColor: c, fillOpacity: 1, opacity: 1, pane: 'pixels'}).bindTooltip(nf(p[0], 1) + ' °C', {sticky: true}).addTo(calque); });
  barreMini.innerHTML = barreV({u: '°C', pal: PAL_T, a, b});
  leg.innerHTML = '<b>Température moyenne.</b> ' + (s.contour ? 'Pixels de 30 m découpés sur la limite réelle' + (/OpenStreetMap/.test(s.source || '') ? ' (contour © contributeurs OpenStreetMap)' : '') : 'Site connu par un point GPS : découpe sur un disque de 150 m, pas sur le contour réel');
  recadrer(s);
}
function histogramme(v) {
  const e = v.at(-1) - v[0], pas = [.1, .2, .5, 1, 2].find(p => e / p <= 14) || 5, k0 = Math.floor(v[0] / pas + 1e-6), nb = Math.floor(v.at(-1) / pas + 1e-6) - k0 + 1;
  const c = Array(nb).fill(0); v.forEach(x => c[Math.min(nb - 1, Math.max(0, Math.floor(x / pas + 1e-6) - k0))]++);
  const d = pas < 1 ? 1 : 0, saut = Math.ceil(nb / 8);
  barres('#g-hist', c.map(x => 100 * x / v.length), {coul: '#467049', u: '% de la surface', d: 0, dt: 1, h: 190, w: 560, noms: c.map((_, i) => `${nf((k0 + i) * pas, d)} à ${nf((k0 + i + 1) * pas, d)} °C`), axe: i => i % saut ? '' : nf((k0 + i) * pas, d) + '°'});
}

/* ---------- PM2,5 mesurées au sol près de Mbeubeuss (outils/air_mbeubeuss.py) ---------- */
const ID_AIR = 73, C_SOUS = '#c2521b', C_AUTRE = '#7f9a86';
async function blocAir(s, n) {
  let A; const el = $('#b-air');
  try { const r = await fetch('data/air_mbeubeuss.json', {cache: 'no-cache'}); if (!r.ok) throw 0; A = await r.json(); } catch (e) { if (n === demande) el.querySelector('p').textContent = 'Mesures indisponibles pour le moment.'; return; }
  if (n !== demande) return;
  const [a, b] = A.secteur, sous = h => a <= b ? h[3] >= a && h[3] <= b : h[3] >= a || h[3] <= b;
  const t = h => Date.parse(h + ':00Z'), fin = t(A.heures.at(-1)[0]), L = A.heures.filter(h => t(h[0]) > fin - 30 * 864e5), M = L.filter(h => h[1] != null && h[3] != null), S = M.filter(sous), O = M.filter(h => !sous(h));
  if (!S.length || !O.length) { el.querySelector('p').textContent = 'Pas assez de mesures récentes pour comparer les vents.'; return; }
  const m = (X, k) => moy(X.map(h => h[k])), fort = M.filter(h => h[1] > 50), quand = h => `${dateFr(h.slice(0, 10))}, ${+h.slice(11)} h`;
  const petit = innerWidth <= 900, w = petit ? 440 : 1200, h = 230, g = 40, mx = Math.max(...M.map(x => x[1])) * 1.05, [gr, dg] = graduations(0, mx), t0 = t(L[0][0]), N = Math.round((fin - t0) / 36e5) + 1, l = (w - g - 6) / N, X = i => g + i * l, Y = v => 8 + (h - 34) * (1 - v / mx), par = new Map(L.map(x => [Math.round((t(x[0]) - t0) / 36e5), x]));
  const jours = [...par].filter(([, x]) => x[0].endsWith('T00') && +x[0].slice(8, 10) % (petit ? 10 : 5) === 1 && x[0].slice(8, 10) !== '31');
  el.innerHTML = `<div class="titre-g"><h3>Air mesuré au sol, à ${nf(A.distance, 1)} km au sud de la décharge</h3><button type="button" id="b-air-csv">Mesures CSV</button></div>
   <div class="pan-cles"><div><b style="color:${C_SOUS}">${nf(m(S, 1), 0)} µg/m³</b><span>PM2,5 moyennes quand le vent vient de la décharge (${S.length} heures)</span></div><div><b>${nf(m(O, 1), 0)} µg/m³</b><span>PM2,5 moyennes avec les autres vents (${O.length} heures)</span></div><div><b>${fort.length ? `${fort.filter(sous).length} sur ${fort.length}` : 'aucune'}</b><span>${fort.length ? 'heures au-dessus de 50 µg/m³ arrivées avec le vent de la décharge' : 'heure au-dessus de 50 µg/m³'}</span></div></div>
   <div class="cle-l"><span><i style="background:${C_SOUS};height:10px"></i>Vent venant de la décharge</span><span><i style="background:${C_AUTRE};height:10px"></i>Autre vent</span><span>PM2,5 heure par heure, µg/m³</span></div>
   <svg class="graphe" viewBox="0 0 ${w} ${h}" role="img" aria-label="PM2,5 heure par heure à Keur Massar sur 30 jours">${gr.map(v => `<line x1="${g}" x2="${w - 6}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e9de"/><text x="${g - 7}" y="${Y(v) + 4}" text-anchor="end">${nf(v, dg)}</text>`).join('')}${[...par].filter(([, x]) => x[1] != null).map(([i, x]) => `<rect x="${X(i).toFixed(1)}" y="${Y(x[1]).toFixed(1)}" width="${l.toFixed(2)}" height="${(h - 26 - Y(x[1])).toFixed(1)}" fill="${x[3] != null && sous(x) ? C_SOUS : C_AUTRE}"/>`).join('')}${jours.map(([i, x]) => `<text x="${X(i)}" y="${h - 6}">${+x[0].slice(8, 10)} ${MOIS[x[0].slice(5, 7) - 1]}</text>`).join('')}</svg>
   <p class="note">Aux mêmes heures, le capteur témoin de Tiaroye (8 km) mesure ${nf(m(S, 2), 0)} µg/m³ avec le vent de la décharge et ${nf(m(O, 2), 0)} avec les autres vents. ${m(S, 1) > 1.5 * m(O, 1) ? 'Une hausse à Keur Massar seulement suggère une source locale, probablement la décharge, sans le prouver : il peut y avoir d\'autres sources sur le trajet du vent.' : 'Sur cette période, le vent de la décharge ne change pas nettement les mesures.'}</p>
   <p class="note">Période : ${dateFr(L[0][0].slice(0, 10))} au ${dateFr(L.at(-1)[0].slice(0, 10))}. Station : ${esc(A.station.nom)}. Capteur bas coût, qui peut sous-estimer la poussière du désert ; ce n'est pas une mesure réglementaire. La direction du vent vient d'un modèle météo. Mesures : kaikai.dev, via <a href="https://www.airgradient.com/map/" target="_blank" rel="noopener">AirGradient</a>, licence <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener">CC BY-SA 4.0</a> ; vent : Open-Meteo.</p>`;
  const svg = el.querySelector('svg');
  svg.onpointermove = ev => { const r = svg.getBoundingClientRect(), x = par.get(Math.floor(((ev.clientX - r.left) * w / r.width - g) / l)); if (!x) { cacher(); return; } bulle(ev, `<b>${quand(x[0])}</b><br>${x[1] == null ? 'pas de mesure' : nf(x[1], 0) + ' µg/m³'}<br>${x[3] == null ? '' : `vent ${sous(x) ? 'venant de la décharge' : 'd\'une autre direction'} (${nf(x[3], 0)}°, ${nf(x[4], 0)} km/h)`}`); };
  svg.onpointerleave = cacher;
  $('#b-air-csv').onclick = () => telecharger('air_keur_massar_pm25.csv', versCsv([['Heure (UTC)', 'PM2,5 Keur Massar (µg/m³)', 'PM2,5 Tiaroye (µg/m³)', 'Direction du vent (°)', 'Vitesse du vent (km/h)', 'Vent venant de la décharge', 'Source'], ...A.heures.map(x => [x[0].replace('T', ' ') + ':00', ...x.slice(1), x[3] == null ? null : sous(x) ? 'oui' : 'non', 'kaikai.dev via AirGradient, CC BY-SA 4.0 ; vent Open-Meteo'])]), 'text/csv');
}

/* ---------- Panaches de méthane (Carbon Mapper) ---------- */
const SAT = {ghg: 'GHGSat', emi: 'EMIT (NASA)', tan: 'Tanager-1 (Planet)'}, C_SAT = {ghg: '#c62828', emi: '#1f5fa8', tan: '#8a6d00'};
const nomSat = p => SAT[p.sat] + (p.c ? '-C' + p.c : '');
const tph = v => nf(v / 1000, 1);
const debitP = p => p.debit == null ? 'pas encore chiffré' : `${tph(p.debit)} ± ${tph(p.pm)} t/h`;
const PAL_DATE = ['#000080', '#0000ff', '#00ffff', '#ffff00', '#ff0000', '#800000'];
let vueP = {sat: '', commune: false, large: true};
function oterP() { if (carteP) { carteP.remove(); carteP = null; } }
/* Le bloc suit l'indicateur choisi : panaches pour le méthane, sinon mesures mensuelles Sentinel-5P */
function blocIndic(s) {
  oterP(); const el = $('#b-pan'), P = serie === 'CH4' && PAN && PAN.sites[s.id];
  if (P) { el.innerHTML = blocPanaches(P); cartePanaches(s, P); } else { el.innerHTML = blocMois(s); carteMois(s); }
}
const lien = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
function blocPanaches(P) {
  const G = P.panaches.filter(p => p.sat === 'ghg'), R = G.filter(p => p.date >= '2023'), Q = R.map(p => p.debit), m = moy(Q), fort = P.panaches.reduce((a, p) => (p.debit || 0) > (a.debit || 0) ? p : a), D = G.filter(p => p.dir), sud = D.filter(p => p.dir.startsWith('sud')).length, X = G.reduce((a, p) => p.max > a.max ? p : a);
  const cle = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`;
  return `<div class="titre-g"><h3>Panaches de méthane vus par satellite</h3><label class="pan-f">Satellite <select id="pan-sat"><option value="">Tous (${P.panaches.length})</option>${Object.keys(SAT).map(k => `<option value="${k}"${vueP.sat === k ? ' selected' : ''}>${SAT[k]} (${P.panaches.filter(p => p.sat === k).length})</option>`).join('')}</select></label></div>
   <div class="pan-cles">${cle(tph(m) + ' t/h', `débit moyen GHGSat sur ${R.length} passages, 2023-2024 (de ${tph(Math.min(...Q))} à ${tph(Math.max(...Q))})`)}${cle(`${nf(P.moyen / 1000, 1)} ± ${nf(P.pm / 1000, 1)} t/h`, 'débit moyen selon Carbon Mapper')}${cle(debitP(fort), `débit le plus fort, ${dateFr(fort.date)}, ${nomSat(fort)}`)}
    ${cle(`${nf(m * 8.76 * 27 / 1e6, 1)} million de tonnes`, 'de CO₂ équivalent par an, si le débit moyen GHGSat était constant (méthane × 27 sur 100 ans)')}${cle(`${sud} sur ${D.length}`, 'passages GHGSat où le vent porte le méthane vers le sud, le sud-est ou le sud-ouest')}${cle(nf(X.max, 0) + ' ppb', `excès maximal de méthane dans un pixel, ${dateFr(X.date)}, GHGSat`)}</div>
   <div class="pan"><div class="pan-c"><div id="pan-tete"></div><div id="carte-pan"></div>
     <div class="pan-b"><button type="button" id="p-large">Panache entier</button><button type="button" id="p-zoom">Zoom décharge</button><button type="button" id="p-orig">Origine des panaches</button><label><input type="checkbox" id="p-com"${vueP.commune ? ' checked' : ''}> Même échelle pour toutes les dates</label></div><div id="pan-leg"></div></div>
   <div class="pan-l"><table><thead><tr><th>Date</th><th>Satellite</th><th>Débit (t/h)</th><th>Excès max.</th></tr></thead><tbody>${P.panaches.map((p, i) => `<tr data-sat="${p.sat}"><td><button type="button" data-p="${i}">${dateFr(p.date)}, ${p.h.replace(':', ' h ')}</button></td><td>${nomSat(p).replace(/ \(.*/, '')}</td><td>${p.debit == null ? 'non chiffré' : `${tph(p.debit)} ± ${tph(p.pm)}`}</td><td>${p.max ? nf(p.max, 0) + ' ppb' : ''}</td></tr>`).join('')}</tbody></table></div></div>
   <h3 class="pan-h">Débit de méthane à chaque passage</h3><div id="g-debit"></div>
   <p class="note">Cliquez sur une date ou sur un point pour voir son panache. Heures en temps universel (heure du Sénégal). Chaque mesure est un instantané : le débit change selon l'activité, le vent et la météo. Les satellites et les méthodes diffèrent, un écart entre deux années ne prouve donc pas une baisse ou une hausse. De 2021 à 2022, GHGSat a observé la décharge ${P.ghgsat.passages_2021_2022} fois et vu un panache ${P.ghgsat.avec_methane_2021_2022} fois ; pour 2023-2024, seuls les passages avec panache sont publiés. Plusieurs lignes EMIT ou Tanager-1 à la même heure sont des panaches distincts ou des tracés différents d'un même passage.</p>
   <p class="note">Sources : GHGSat 2022, © GHGSat, ${lien('https://doi.org/10.5281/zenodo.16641834', 'Dogniaux et al., 2025')} (CC BY-NC-SA 4.0) ; GHGSat 2023-2024, ${lien('https://doi.org/10.5281/zenodo.22856924', 'Lama et al., SRON, 2026')} (CC BY 4.0) ; EMIT et Tanager-1, ${lien('https://data.carbonmapper.org/', 'Carbon Mapper')}, consulté le ${dateFr(PAN.consulte)}, usage non commercial. Images recolorées et reprojetées pour cette application.</p>`;
}
const uni = g => g.u ? ' ' + g.u : '';
/* Deux fichiers voisins peuvent contenir le même passage : on n'en garde qu'un par tranche de 30 min, de préférence avec une mesure */
function passages(s) {
  const R = [];
  (serie !== 'CH4' && S5?.gaz[serie] || []).filter(x => String(s.id) in x[1]).forEach(([q, v]) => {
    const p = {q, y: v[s.id]}, d = R.at(-1);
    if (d && Date.parse(d.q + 'Z') - Date.parse(q + 'Z') < 18e5) { if (d.y == null && p.y != null) R[R.length - 1] = p; } else R.push(p);
  });
  return R;
}
/* Passages récents (Planetary Computer) si disponibles, sinon mesures mensuelles. Du plus récent au plus ancien. */
function mesures(s) {
  const g = GAZ[serie], d = Math.max(1, g.d), P = passages(s);
  const jour = P.some(x => x.y != null);
  const L = jour ? P.map(({q, y}) => ({t: `${dateFr(q.slice(0, 10))}, ${q.slice(11).replace(':', ' h ')}`, y})) : D.mois.map((m, k) => ({t: moisFr(m), y: s.series[serie][0][k]})).reverse();
  const v = L.map(x => x.y).filter(y => y != null), a = Math.min(...v), b = Math.max(...v);
  return {g, d, L, v, a, b, jour, moyenne: jour ? moy(v) : s.gaz[serie].s, pos: y => b > a ? (y - a) / (b - a) : .5};
}
function blocMois(s) {
  const {g, d, L, v, b, jour, moyenne, pos} = mesures(s), mot = jour ? 'passage' : 'mois';
  return `<h3>${esc(g.nom)} : ${jour ? `passages des ${S5.jours} derniers jours` : 'mesures par satellite'}</h3>
   <div class="pan-cles"><div><b>${nf(moyenne, d)}${uni(g)}</b><span>moyenne sur la décharge</span></div><div><b>${nf(b, d)}${uni(g)}</b><span>${mot} le plus fort, ${L.find(x => x.y === b).t}</span></div><div><b>${v.length} ${mot}${jour && v.length > 1 ? 's' : ''} sur ${L.length}</b><span>avec une mesure${jour ? ' valable (sans nuages, bonne qualité)' : ''}</span></div></div>
   <div class="pan"><div class="pan-c"><div id="carte-pan"></div><div id="pan-leg"></div></div>
   <div class="pan-l"><table><thead><tr><th>${jour ? 'Passage' : 'Mois'}</th><th>Couleur</th><th>Valeur</th></tr></thead><tbody>${L.map((x, k) => `<tr><td>${x.y == null ? x.t : `<button type="button" data-p="${k}">${x.t}</button>`}</td><td>${x.y == null ? '' : `<i class="teinte" style="background:${couleur(PAL_GAZ[serie], pos(x.y))}"></i>`}</td><td>${x.y == null ? (jour ? 'non exploitable' : 'pas de mesure') : nf(x.y, d) + uni(g)}</td></tr>`).join('')}</tbody></table></div></div>
   <p class="note">${jour ? `Cliquez sur un passage pour colorer la décharge selon sa mesure. Heures en temps universel (heure du Sénégal). Source : Copernicus Sentinel-5P, via Microsoft Planetary Computer, mis à jour le ${dateFr(S5.maj.slice(0, 10))}. Valeur du pixel satellite qui contient la décharge (environ 5,5 km) : il inclut son voisinage. Une mesure isolée est moins sûre qu'une moyenne mensuelle.${v.some(y => y < 0) && serie !== 'AER' ? ' Une valeur négative veut dire que le gaz est trop faible pour être distingué du bruit de mesure.' : ''}` : 'Cliquez sur un mois pour colorer la décharge selon sa mesure. Source : Sentinel-5P (TROPOMI), une seule valeur par mois, car le pixel de gaz (5,5 km) est plus grand que la décharge et inclut son voisinage.'}${serie === 'CH4' ? '' : ' Carbon Mapper ne publie pas de panaches pour ce polluant.'}</p>`;
}
function fondP(s) {
  carteP = window.L.map('carte-pan', {maxZoom: 18, zoomSnap: .25, scrollWheelZoom: false}); sat().addTo(carteP); damier(carteP); controle(carteP, 'topleft', 'nord', NORD); barreP = controle(carteP, 'topright', 'cadre-bv');
  carteP.fitBounds(s.limite, {paddingTopLeft: [24, 24], paddingBottomRight: [120, 24], animate: false});
}
const choixP = i => $('#b-pan').querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.p === i));
function carteMois(s) {
  const {g, d, L, a, b, jour, pos} = mesures(s), pal = PAL_GAZ[serie], nom = g.nom; fondP(s); const c = carteP;
  const forme = window.L.polygon(s.limite, {color: '#e0201b', weight: 3, fillOpacity: .85, interactive: false}).addTo(c).bindTooltip('', {permanent: true, direction: 'center', className: 'valeur'}).openTooltip();
  const montrer = k => {
    const {y, t: quand} = L[k], t = pos(y); forme.setStyle({fillColor: couleur(pal, t)}); forme.setTooltipContent(`<b>${nf(y, d)}${uni(g)}</b><br>${quand}`);
    barreP.innerHTML = barreV({u: g.u, pal, a, b, rep: y});
    $('#pan-leg').innerHTML = `<b>${esc(quand)} · ${esc(nom)}</b><br>Du ${jour ? 'passage' : 'mois'} le plus faible au plus fort de cette décharge. Contour rouge : limite de la décharge.`; choixP(k);
  };
  $('#b-pan').querySelectorAll('[data-p]').forEach(e => e.onclick = () => montrer(+e.dataset.p));
  montrer(L.findIndex(x => x.y != null));
  requestAnimationFrame(() => { if (carteP === c) { c.invalidateSize({animate: false}); c.fitBounds(s.limite, {paddingTopLeft: [24, 24], paddingBottomRight: [120, 24], animate: false}); } });
}
/* Lit une image de panache : code 0 = pas de mesure, sinon valeur = base + (code - 1) × pas */
const lusP = new Map();
async function lireP(p) {
  if (!lusP.has(p.id)) lusP.set(p.id, (async () => {
    const im = new Image(); im.src = `data/panaches/${p.id}.png?v=2`; await im.decode();
    const c = document.createElement('canvas'), l = c.width = im.naturalWidth, h = c.height = im.naturalHeight, k = c.getContext('2d', {willReadFrequently: true});
    k.drawImage(im, 0, 0); return {l, h, d: k.getImageData(0, 0, l, h).data};
  })().catch(e => { lusP.delete(p.id); throw e; }));
  return lusP.get(p.id);
}
function cartePanaches(s, P) {
  fondP(s); const c = carteP; let calq = null, n = 0, cour = 0, orig = false, lu = null;
  window.L.polygon(s.limite, {color: '#e0201b', weight: 2, fill: false, interactive: false}).addTo(c);
  const info = window.L.tooltip({direction: 'top', offset: [0, -6]}), el = $('#b-pan');
  const unite = p => p.sat === 'ghg' ? 'ppb' : 'ppm·m';
  const cadrer = () => {
    const p = P.panaches[cour], b = window.L.latLngBounds(s.limite); if (orig) P.origines.forEach(o => b.extend([o[0], o[1]])); c.invalidateSize({animate: false});
    c.fitBounds(vueP.large && !orig ? b.extend(window.L.latLngBounds(p.cadre)) : b, {paddingTopLeft: [16, 16], paddingBottomRight: [120, 24], animate: false});
    $('#p-large').setAttribute('aria-pressed', !orig && vueP.large); $('#p-zoom').setAttribute('aria-pressed', !orig && !vueP.large); $('#p-orig').setAttribute('aria-pressed', orig);
  };
  const montrer = async (i, garder) => {
    const p = P.panaches[i], q = ++n; cour = i; orig = false; choixP(i); { const l = el.querySelector('.pan-l'), r = el.querySelector(`[data-p="${i}"]`).closest('tr'); if (r.offsetTop < l.scrollTop + 40 || r.offsetTop > l.scrollTop + l.clientHeight - 60) l.scrollTop = r.offsetTop - 80; } choixD(i);
    $('#pan-tete').innerHTML = `<div><b>${dateFr(p.date)}, ${p.h.replace(':', ' h ')}</b><span>${nomSat(p)} · vent ${nf(p.vent, 1)} m/s${p.dir ? `, panache porté vers ${/^[eo]/.test(p.dir) ? 'l\'' : 'le '}${p.dir}` : ''}${p.surf ? ` · ${nf(p.surf, 1)} km²` : ''}</span></div><div class="debit"><span>Débit</span><b>${debitP(p)}</b></div>`;
    let I; try { I = await lireP(p); } catch (e) { if (q === n && carteP === c) { if (calq) calq.remove(); calq = lu = null; barreP.innerHTML = ''; $('#pan-leg').textContent = 'Cette image n\'a pas pu être chargée. Réessayez.'; } return; }
    if (q !== n || carteP !== c) return;
    const ghg = p.sat === 'ghg', a = ghg && !vueP.commune ? Math.max(0, p.base) : 0, b = !ghg ? 3000 : vueP.commune ? 200 : p.max;
    const pal = Array.from({length: 256}, (_, k) => couleur(PAL_CH4, (p.base + (k - 1) * p.pas - a) / (b - a)).match(/\d+/g).map(Number));
    const t = document.createElement('canvas'); t.width = I.l; t.height = I.h; const k = t.getContext('2d'), D = k.createImageData(I.l, I.h);
    for (let x = 0; x < I.d.length; x += 4) { const v = I.d[x]; if (v) { [D.data[x], D.data[x + 1], D.data[x + 2]] = pal[v]; D.data[x + 3] = 255; } }
    k.putImageData(D, 0, 0); if (calq) calq.remove(); lu = {p, I};
    calq = window.L.imageOverlay(t.toDataURL(), p.cadre, {className: 'px-net', alt: 'Panache de méthane du ' + dateFr(p.date)}).addTo(c);
    barreP.innerHTML = barreV({u: unite(p), pal: PAL_CH4, a, b});
    $('#pan-leg').textContent = (ghg ? `Méthane en excès par rapport à l'air voisin, moyenne de la colonne d'air. ${vueP.commune ? 'Échelle commune : le rouge vaut 200 ppb et plus.' : 'L\'échelle change à chaque date : le rouge est le maximum du jour.'}` : 'Méthane en excès dans l\'air. Le rouge vaut 3 000 ppm·m et plus. Cette unité ne se compare pas directement aux ppb de GHGSat.') + ' Contour rouge : limite de la décharge.';
    if (!garder) cadrer();
  };
  const origines = () => {
    n++; orig = true; lu = null; if (calq) calq.remove(); choixP(-1); choixD(-1);
    const O = P.origines.map(o => [...o, Date.parse(o[2])]), t = O.map(o => o[3]), a = Math.min(...t), b = Math.max(...t), pc = v => ((v - a) / (b - a) * 100).toFixed(1);
    calq = window.L.layerGroup(O.map(o => window.L.circleMarker([o[0], o[1]], {radius: 6, weight: 1.5, color: '#fff', fillColor: couleur(PAL_DATE, (o[3] - a) / (b - a)), fillOpacity: 1}).bindTooltip(dateFr(o[2])))).addTo(c);
    const M = []; for (let m = new Date(a); ;) { m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1)); if (+m > b) break; if (m.getUTCMonth() % 2 === 0) M.push(m); }
    barreP.innerHTML = `<div class="bv"><b>Date</b><div class="bv-c"><div class="bv-b" style="background:linear-gradient(0deg,${PAL_DATE.join(',')})"></div><div class="bv-t">${M.map(m => `<span style="bottom:${pc(+m)}%">${MOIS[m.getUTCMonth()]} ${m.getUTCFullYear()}</span>`).join('')}</div></div></div>`;
    $('#pan-tete').innerHTML = `<div><b>Origine des panaches, 2022</b><span>${O.length} points de départ vérifiés à la main dans le jeu de données GHGSat</span></div>`;
    $('#pan-leg').textContent = 'Chaque point est un endroit d\'où part un panache, coloré selon sa date. Contour rouge : limite utilisée par l\'application ; plusieurs panaches partent du sud-ouest, en dehors de ce contour. Les points de 2023-2024 ne sont pas publiés.'; cadrer();
  };
  c.on('mousemove', e => {
    if (!lu) return; const {p, I} = lu, [[S, O], [N, E]] = p.cadre, x = Math.floor((e.latlng.lng - O) / (E - O) * I.l), y = Math.floor((mercY(N) - mercY(e.latlng.lat)) / (mercY(N) - mercY(S)) * I.h);
    const v = x >= 0 && y >= 0 && x < I.l && y < I.h ? I.d[4 * (y * I.l + x)] : 0;
    if (v) info.setLatLng(e.latlng).setContent(`${nf(p.base + (v - 1) * p.pas, 0)} ${unite(p)}`).addTo(c); else info.remove();
  }).on('mouseout', () => info.remove());
  const filtrer = () => { el.querySelectorAll('[data-sat]').forEach(r => r.hidden = !!vueP.sat && r.dataset.sat !== vueP.sat); grapheDebit(P, montrer); };
  const premier = () => P.panaches.findIndex(p => p.sat === (vueP.sat || 'ghg') && p.debit != null);
  el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => montrer(+b.dataset.p));
  $('#pan-sat').onchange = e => { vueP.sat = e.target.value; filtrer(); montrer(premier()); };
  $('#p-large').onclick = () => { vueP.large = true; if (orig) montrer(cour); else cadrer(); };
  $('#p-zoom').onclick = () => { vueP.large = false; if (orig) montrer(cour); else cadrer(); };
  $('#p-orig').onclick = origines; $('#p-com').onchange = e => { vueP.commune = e.target.checked; montrer(cour, !orig); };
  filtrer(); requestAnimationFrame(() => { if (carteP === c) montrer(premier()); });
}
/* Débit de chaque passage chiffré, avec son incertitude */
const choixD = i => $('#g-debit').querySelectorAll('[data-d]').forEach(g => g.classList.toggle('choisi', +g.dataset.d === i));
function grapheDebit(P, montrer) {
  const petit = innerWidth <= 900, w = petit ? 440 : 1200, h = 250, g = 34, L = P.panaches.map((p, i) => ({p, i, t: Date.parse(p.date)})).filter(x => x.p.debit != null && (!vueP.sat || x.p.sat === vueP.sat));
  const T = P.panaches.filter(p => p.debit != null).map(p => Date.parse(p.date)), a = Math.min(...T) - 30 * 864e5, b = Math.max(...T) + 30 * 864e5, mx = Math.max(...P.panaches.map(p => (p.debit || 0) + (p.pm || 0))) / 1000 * 1.03;
  const [gr, d] = graduations(0, mx), X = t => g + (w - g - 8) * (t - a) / (b - a), Y = v => 8 + (h - 34) * (1 - v / mx), axe = [];
  for (let y = new Date(a).getUTCFullYear(); y <= new Date(b).getUTCFullYear(); y++) (petit ? [0] : [0, 6]).forEach(m => { const t = Date.UTC(y, m, 1); if (t >= a && t <= b - 40 * 864e5) axe.push([t, `${MOIS[m]} ${y}`]); });
  $('#g-debit').innerHTML = `<div class="cle-l">${Object.keys(SAT).filter(k => !vueP.sat || k === vueP.sat).map(k => `<span><i style="background:${C_SAT[k]};height:10px;width:10px;border-radius:50%"></i>${SAT[k]}</span>`).join('')}<span>t/h, trait vertical : incertitude</span></div>
  <svg class="graphe" viewBox="0 0 ${w} ${h}" role="img" aria-label="Débit de méthane à chaque passage de satellite">${gr.map(v => `<line x1="${g}" x2="${w - 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e9de"/><text x="${g - 7}" y="${Y(v) + 4}" text-anchor="end">${nf(v, d)}</text>`).join('')}${axe.map(([t, x]) => `<line x1="${X(t)}" x2="${X(t)}" y1="${h - 26}" y2="${h - 21}" stroke="#8a9484"/><text x="${X(t)}" y="${h - 6}" text-anchor="middle">${x}</text>`).join('')}${L.map(({p, i, t}) => `<g data-d="${i}" stroke="${C_SAT[p.sat]}" fill="${C_SAT[p.sat]}"><line x1="${X(t)}" x2="${X(t)}" y1="${Y((p.debit + p.pm) / 1000)}" y2="${Y(Math.max(0, p.debit - p.pm) / 1000)}" stroke-width="1.5" opacity=".45"/><circle cx="${X(t)}" cy="${Y(p.debit / 1000)}" r="5" stroke="#fff" stroke-width="1.5"/><circle cx="${X(t)}" cy="${Y(p.debit / 1000)}" r="11" fill="transparent" stroke="none"/></g>`).join('')}</svg>`;
  $('#g-debit').querySelectorAll('[data-d]').forEach(e => { const p = P.panaches[+e.dataset.d]; e.onclick = () => montrer(+e.dataset.d); e.onpointermove = ev => bulle(ev, `<b>${dateFr(p.date)}</b><br>${nomSat(p)}<br>${debitP(p)}`); e.onpointerleave = cacher; });
}

/* ---------- Graphiques ---------- */
const ROUGE = '#c62828', BLEU = '#1f5fa8';
function graduations(mn, mx, nb = 4) {
  const brut = (mx - mn) / nb || 1, p = 10 ** Math.floor(Math.log10(brut)), pas = [1, 2, 5, 10].map(k => k * p).find(k => k >= brut - 1e-9), t = [];
  for (let v = Math.ceil(mn / pas - 1e-9) * pas; v <= mx + pas * 1e-6; v += pas) t.push(Math.abs(v) < pas * 1e-6 ? 0 : v);
  return [t, Math.max(0, -Math.floor(Math.log10(pas) + 1e-9))];
}
const axeMois = (i, w) => i % (w > 500 ? 3 : 6) ? '' : MOIS[D.mois[i].slice(5) - 1] + (D.mois[i].endsWith('-01') || w <= 500 ? ' ' + D.mois[i].slice(0, 4) : '');
function courbes(sel, S, {u, d, w = 400, h = 190, zero}) {
  const el = $(sel), tous = S.flatMap(x => x.v || []).filter(x => x != null); if (!tous.length) { el.innerHTML = '<p class="note">Pas de mesure.</p>'; return; }
  let mn = zero ? 0 : Math.min(...tous), mx = Math.max(...tous); const e = (mx - mn) * .08 || 1; if (!zero) mn -= e; mx += e;
  const [gr, dg] = graduations(mn, mx), g = 14 + 7 * Math.max(...gr.map(v => nf(v, dg).length)), n = D.mois.length, X = i => g + (w - g - 14) * i / (n - 1), Y = v => 8 + (h - 34) * (1 - (v - mn) / (mx - mn));
  const trace = t => { let o = '', haut = false; t.forEach((v, i) => { if (v == null) { haut = false; return; } o += (haut ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); haut = true; }); return o; };
  const seuls = x => x.v.map((v, i) => v != null && x.v[i - 1] == null && x.v[i + 1] == null ? `<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="${x.c}"/>` : '').join('');
  el.innerHTML = `<div class="cle-l">${S.length > 1 ? S.map(x => `<span><i style="background:${x.c}"></i>${x.nom}</span>`).join('') : ''}<span>${u}</span></div><svg class="graphe" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(S.map(x => x.nom).join(' et '))} par mois">${gr.map(v => `<line x1="${g}" x2="${w - 14}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e9de"/><text x="${g - 7}" y="${Y(v) + 4}" text-anchor="end">${nf(v, dg)}</text>`).join('')}${D.mois.map((_, i) => axeMois(i, w) ? `<text x="${X(i)}" y="${h - 6}" text-anchor="${i ? 'middle' : 'start'}">${axeMois(i, w)}</text>` : '').join('')}<line class="viseur" y1="8" y2="${h - 26}" stroke="#626160" visibility="hidden"/>${S.slice().reverse().map(x => `<path d="${trace(x.v)}" fill="none" stroke="${x.c}" stroke-width="2" stroke-linejoin="round"/>${seuls(x)}`).join('')}<g class="pts"></g><rect x="${g - 8}" width="${w - g + 6}" height="${h}" fill="transparent"/></svg>`;
  const svg = el.querySelector('svg'), vis = svg.querySelector('.viseur'), pts = svg.querySelector('.pts');
  svg.onpointermove = ev => { const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((ev.clientX - r.left) * w / r.width - g) / (w - g - 14) * (n - 1))));
    vis.setAttribute('x1', X(i)); vis.setAttribute('x2', X(i)); vis.setAttribute('visibility', 'visible');
    pts.innerHTML = S.map(x => x.v[i] == null ? '' : `<circle cx="${X(i)}" cy="${Y(x.v[i])}" r="4.5" fill="${x.c}" stroke="#fff" stroke-width="2"/>`).join('');
    bulle(ev, `<b>${moisFr(D.mois[i])}</b><br>` + S.map(x => `${x.nom} : ${nf(x.v[i], d)} ${u}`).join('<br>')); };
  svg.onpointerleave = () => { vis.setAttribute('visibility', 'hidden'); pts.innerHTML = ''; cacher(); };
}
function barres(sel, v, {coul, u, d, dt = d, w = 400, h = 190, noms, axe}) {
  const el = $(sel), mx = Math.max(...v.map(x => x || 0)); if (!mx) { el.innerHTML = ''; return; }
  const [gr0, dg] = graduations(0, mx * 1.08), gr = gr0.filter(x => u !== 'jours de feu' || Number.isInteger(+x.toFixed(6))), g = 14 + 7 * Math.max(...gr.map(x => nf(x, u === 'jours de feu' ? 0 : dg).length)), l = (w - g - 6) / v.length, Y = x => 8 + (h - 34) * (1 - x / (mx * 1.08)), b = h - 26;
  const barre = (x, i) => { if (!x) return ''; const x0 = g + i * l + 1, la = Math.min(l - 2, 40), y = Y(x), r = Math.min(4, la / 2, b - y); return `<path d="M${x0} ${b}V${y + r}q0 ${-r} ${r} ${-r}h${la - 2 * r}q${r} 0 ${r} ${r}V${b}z" fill="${coul}"/>`; };
  el.innerHTML = `<div class="cle-l"><span>${u}</span></div><svg class="graphe" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(u)}">${gr.map(x => `<line x1="${g}" x2="${w - 6}" y1="${Y(x)}" y2="${Y(x)}" stroke="#e4e9de"/><text x="${g - 7}" y="${Y(x) + 4}" text-anchor="end">${nf(x, u === 'jours de feu' ? 0 : dg)}</text>`).join('')}${v.map((x, i) => barre(x, i) + ((axe ? axe(i) : axeMois(i, w)) ? `<text x="${g + i * l + 1}" y="${h - 6}">${axe ? axe(i) : axeMois(i, w)}</text>` : '')).join('')}${v.map((x, i) => `<rect data-i="${i}" x="${g + i * l}" y="0" width="${l}" height="${h}" fill="transparent"/>`).join('')}</svg>`;
  el.querySelectorAll('[data-i]').forEach(r => { const i = +r.dataset.i; r.onpointermove = ev => bulle(ev, `<b>${noms ? noms[i] : moisFr(D.mois[i])}</b><br>${nf(v[i], dt)} ${u}`); r.onpointerleave = cacher; });
}
function bulle(ev, t) {
  const b = $('#bulle'); if (b.parentNode !== $('#fiche')) $('#fiche').append(b); b.innerHTML = t; b.hidden = false;
  const r = b.getBoundingClientRect(); b.style.left = Math.min(innerWidth - r.width - 8, Math.max(8, ev.clientX + 14)) + 'px'; b.style.top = Math.max(8, ev.clientY - r.height - 12) + 'px';
}
function cacher() { const b = $('#bulle'); if (b) { b.hidden = true; if (b.parentNode !== document.body) document.body.append(b); } }

/* ---------- Exports ---------- */
const nomFic = s => 'decharge_' + String(s.id).padStart(2, '0') + '_' + s.commune.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '_');
const cel = v => v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : '"' + String(v).replace(/"/g, '""') + '"';
const versCsv = L => '\ufeff' + L.map(l => l.map(cel).join(';')).join('\r\n');
function colonnes(s) {
  const C = []; Object.keys(GAZ).forEach(k => { if (s.series[k]) C.push([k, `${GAZ[k].nom}${GAZ[k].u ? ' ' + GAZ[k].u : ''}, décharge`, s.series[k][0], Math.max(1, GAZ[k].d)], [k + 'r', 'référence', s.series[k][1], Math.max(1, GAZ[k].d)]); });
  C.push(['f', 'Jours de feu', D.mois.map(m => s.feux.filter(x => x[0].startsWith(m)).length), 0]);
  if (s.pm) C.push(['a', 'PM2,5 µg/m³', s.pm.PM25, 0], ['b', 'PM10 µg/m³', s.pm.PM10, 0]);
  if (s.meteo) C.push(['t', 'Température de l\'air °C', s.meteo.T, 1], ['h', 'Humidité %', s.meteo.HR, 0], ['p', 'Pluie mm', s.series.pluie[0], 1]);
  return C;
}
function tableMois(s) {
  let C = colonnes(s).filter(c => !/^(CO|SO2|HCHO|O3)/.test(c[0]));
  C = C.filter(c => c[1] !== 'référence').map(c => [c[0], c[1].replace(/, décharge$/, ''), c[2], c[3]]);
  return `<table><thead><tr><th>Mois</th>${C.map(c => `<th>${esc(c[1])}</th>`).join('')}</tr></thead><tbody>${D.mois.map((m, i) => `<tr><td>${moisFr(m)}</td>${C.map(c => `<td>${nf(c[2][i], c[3])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function csvMois(s) {
  const C = colonnes(s); let g = '';
  telecharger(nomFic(s) + '_mensuel.csv', versCsv([['Mois', ...C.map(c => { if (GAZ[c[0]]) g = GAZ[c[0]].nom; return c[1] === 'référence' ? g + ', référence' : c[1]; })], ...D.mois.map((m, i) => [m, ...C.map(c => c[2][i])])]), 'text/csv');
}
function csvFeux(s) { telecharger(nomFic(s) + '_feux.csv', versCsv([['Date', 'Puissance maximale (MW)'], ...s.feux]), 'text/csv'); }
function csvPanaches(s) { telecharger(nomFic(s) + '_panaches.csv', versCsv([['Date', 'Heure (UTC)', 'Satellite', 'Débit (kg/h)', 'Incertitude (kg/h)', 'Vent (m/s)', 'Direction du panache', 'Excès maximal (ppb)', 'Surface du panache (km²)', 'Source'], ...PAN.sites[s.id].panaches.map(p => [p.date, p.h, nomSat(p), p.debit, p.pm, p.vent, p.dir, p.max, p.surf, p.sat !== 'ghg' ? 'Carbon Mapper' : p.date < '2023' ? 'GHGSat, doi.org/10.5281/zenodo.16641834, CC BY-NC-SA 4.0' : 'GHGSat et SRON, doi.org/10.5281/zenodo.22856924, CC BY 4.0'])]), 'text/csv'); }
function geoSite(s) {
  const anneau = r => { const t = r.map(p => [p[1], p[0]]); t.push(t[0]); return [t]; };
  telecharger(nomFic(s) + '.geojson', JSON.stringify({type: 'FeatureCollection', features: [{type: 'Feature', properties: {type: 'limite', ...plat(s)}, geometry: {type: 'Polygon', coordinates: anneau(s.limite)}}, ...(pixels || []).map(p => ({type: 'Feature', properties: {type: 'pixel', temperature_sol: p[0]}, geometry: {type: 'Polygon', coordinates: anneau(p.slice(1))}}))]}), 'application/geo+json');
}
function imprimer() { document.body.classList.add('imprime'); addEventListener('afterprint', () => document.body.classList.remove('imprime'), {once: true}); $('#fiche').scrollTop = 0; print(); }
function telecharger(nom, texte, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], {type})); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function plat(s) {
  const o = {id: s.id, region: s.region, departement: s.dept, commune: s.commune, nom: s.nom, latitude: s.lat, longitude: s.lon, contour_reel: s.contour ? 'oui' : 'non', surface_ha: s.surface, source_contour: s.source || '', jours_feu: s.feux.length, feu_max_MW: INDIC.mw.v(s), pm25_modele: INDIC.pm25.v(s) == null ? null : +INDIC.pm25.v(s).toFixed(1), pm10_modele: INDIC.pm10.v(s) == null ? null : +INDIC.pm10.v(s).toFixed(1), temp_sol: s.lst.site, temp_sol_abords: s.lst.abords, temp_sol_ecart: s.lst.ecart};
  Object.keys(GAZ).forEach(g => { const x = s.gaz[g]; if (x) { o[g] = x.s; o[g + '_reference'] = x.r; o[g + '_ecart'] = x.e; o[g + '_net'] = x.net ? 'oui' : 'non'; } });
  return o;
}
function csv() {
  const L = filtres().map(plat); if (!L.length) return; const K = Object.keys(L[0]);
  telecharger('decharges_senegal.csv', versCsv([K, ...L.map(o => K.map(k => o[k]))]), 'text/csv');
}
function geojson() {
  telecharger('decharges_senegal.geojson', JSON.stringify({type: 'FeatureCollection', features: filtres().map(s => { const r = s.limite.map(p => [p[1], p[0]]); r.push(r[0]); return {type: 'Feature', properties: plat(s), geometry: {type: 'Polygon', coordinates: [r]}}; })}), 'application/geo+json');
}
async function demarrer() {
  try { const r = await fetch('data/decharges.json'); if (!r.ok) throw new Error(r.status); D = await r.json(); }
  catch (e) { $('main').innerHTML = '<p class="erreur">Les données n\'ont pas pu être chargées. Rechargez la page.</p>'; return; }
  try { const r = await fetch('data/panaches.json?v=2'); if (r.ok) PAN = await r.json(); } catch (e) { /* bloc masqué */ }
  // Lu sur la branche main : la mise à jour quotidienne est visible sans attendre la publication du site
  for (const u of ['https://raw.githubusercontent.com/ghostline1313/decharges-senegal/main/data/s5p.json', 'data/s5p.json']) {
    try { const r = await fetch(u); if (r.ok) { S5 = await r.json(); break; } } catch (e) { /* mesures mensuelles à la place */ }
  }
  Object.keys(GAZ).forEach(g => { if (D.sites.some(s => s.gaz[g])) INDIC[g] = {nom: 'Écart de ' + GAZ[g].nom + (GAZ[g].u ? ' en ' + GAZ[g].u : ''), v: s => s.gaz[g]?.e ?? null, f: v => sg(v, Math.max(1, GAZ[g].d)), pal: PAL_GAZ[g], gaz: true, u: GAZ[g].u}; });
  $('#periode').textContent = D.sites.length + ' sites suivis par satellite';
  $('#indic').innerHTML = Object.entries(INDIC).map(([k, i]) => `<option value="${k}">${esc(i.nom)}</option>`).join('');
  $('#region').innerHTML = '<option value="">Toutes</option>' + [...new Set(D.sites.map(s => s.region))].sort((a, b) => a.localeCompare(b, 'fr')).map(r => `<option>${esc(r)}</option>`).join('');
  carte = window.L.map('carte', {zoomControl: false, maxZoom: 19}); window.L.control.zoom({position: 'topright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer'}).addTo(carte);
  const fond = sat();
  const plan = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap'}).addTo(carte);
  window.L.control.layers({Plan: plan, Satellite: fond}, null, {position: 'topright'}).addTo(carte); damier(carte);
  points = window.L.layerGroup().addTo(carte);
  vue(); majListe();
  $('#region').onchange = majListe; $('#indic').onchange = e => { const k = e.target.value; couche = GAZ[k] ? serie = k : 'lst'; majListe(); }; $('#cherche').oninput = majListe;
  $('#sites').onclick = e => { const b = e.target.closest('button'); if (b) ouvrir(+b.dataset.id); };
  $('#b-anim').textContent = TITRE_ANIM; $('#b-anim').onclick = ouvrirAnim;
  $('#b-csv').onclick = csv; $('#b-geo').onclick = geojson;
  $('#fiche').addEventListener('close', apresFermeture);
  $('#fiche').addEventListener('click', e => { if (e.target === $('#fiche')) fermer(); });
  const h = +location.hash.slice(1); if (h) ouvrir(h);
}
demarrer();
