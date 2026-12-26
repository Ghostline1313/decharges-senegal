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
const PAL_FEU = ['#fff3c4', '#fdbb63', '#f0702f', '#b3200f'];
const PAL_DIV = ['#2166ac', '#92c5de', '#f7f7f7', '#f4a582', '#b2182b'];
const PAL_T = ['#313695', '#74add1', '#fee090', '#f46d43', '#a50026'];
const INDIC = {
  feux: {nom: 'Jours de feu détectés', v: s => s.feux.length, f: v => nf(v, 0) + ' j', pal: PAL_FEU, seq: true},
  lst:  {nom: 'Sol plus chaud que ses abords (°C)', v: s => s.lst.ecart, f: v => sg(v, 1) + ' °C', pal: PAL_DIV}
};
let D, carte, points, couche, courant = null, serie = 'NO2', demande = 0;

function couleur(pal, t) {
  t = Math.max(0, Math.min(1, t)) * (pal.length - 1);
  const i = Math.min(pal.length - 2, Math.floor(t)), k = t - i;
  const h = c => [1, 3, 5].map(j => parseInt(c.substr(j, 2), 16)), a = h(pal[i]), b = h(pal[i + 1]);
  return 'rgb(' + a.map((x, j) => Math.round(x + (b[j] - x) * k)).join(',') + ')';
}
function bornes(ind) {
  const v = D.sites.map(ind.v).filter(x => x != null);
  if (ind.seq) return [0, Math.max(1, ...v)];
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
  if (!courant) legende(ind.nom, ind.pal, b.map(ind.f), ind.seq ? 'Échelle resserrée vers les fortes valeurs' : 'Écart par rapport au voisinage');
}
function L_point(s, c, txt) {
  window.L.circleMarker([s.lat, s.lon], {radius: s.id === courant ? 0 : 9, color: '#1b241c', weight: 1.5, fillColor: c, fillOpacity: s.id === courant ? 0 : .95, opacity: s.id === courant ? 0 : 1})
    .bindTooltip(`<b>${esc(s.commune)}</b> · ${esc(s.nom)}<br>${txt}`).on('click', () => ouvrir(s.id)).addTo(points);
}
function legende(t, pal, b, note) {
  $('#legende').innerHTML = `<b>${esc(t)}</b><div class="barre" style="background:linear-gradient(90deg,${pal.join(',')})"></div><div class="bornes"><span>${b[0]}</span><span>${b[1]}</span></div><span>${esc(note)}</span>`;
}
async function ouvrir(id, zoom = true) {
  const s = D.sites.find(x => x.id === id); if (!s) return;
  courant = id; const n = ++demande; history.replaceState(null, '', '#' + id);
  if (!s.series[serie]) serie = Object.keys(s.series)[0];
  majListe(); fiche(s); couche.clearLayers(); carte.invalidateSize();
  const lim = window.L.polygon(s.limite, {color: '#e0201b', weight: 3, fill: false, interactive: false}).addTo(couche);
  if (zoom) carte.fitBounds(lim.getBounds(), {padding: [40, 40], maxZoom: 18, animate: false});
  if (innerWidth <= 900) $('#carte-zone').scrollIntoView();
  legende('Température du sol (°C)', PAL_T, ['…', '…'], 'Chargement des pixels');
  try {
    const r = await fetch(`data/pixels/${id}.json`); if (!r.ok) throw 0;
    const px = await r.json(); if (n !== demande) return;
    const v = px.map(p => p[0]).sort((a, b) => a - b), a = v[Math.floor(v.length * .02)], b = Math.max(v[Math.floor((v.length - 1) * .98)], a + .5);
    const rendu = window.L.canvas({padding: .3, pane: 'pixels'});
    px.forEach(p => { const c = couleur(PAL_T, (p[0] - a) / (b - a));
      window.L.polygon(p.slice(1), {renderer: rendu, stroke: true, weight: 1, color: c, fillColor: c, fillOpacity: 1, opacity: 1, pane: 'pixels'}).bindTooltip(nf(p[0], 1) + ' °C', {sticky: true}).addTo(couche); });
    lim.bringToFront();
    legende('Température moyenne du sol (°C)', PAL_T, [nf(a, 1), nf(b, 1)], s.contour ? 'Pixels découpés sur la limite réelle' : 'Pixels découpés sur un disque de 150 m');
  } catch (e) { if (n === demande) legende('Température du sol (°C)', PAL_T, ['', ''], 'Pixels indisponibles pour ce site'); }
}
function fermer() {
  courant = null; demande++; couche.clearLayers(); $('#fiche').hidden = true; history.replaceState(null, '', location.pathname);
  carte.invalidateSize(); majListe(); vue();
}
function vue() { carte.fitBounds(D.sites.map(s => [s.lat, s.lon]), {padding: [30, 30], animate: false}); }
function moy(t) { const v = t.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
function fiche(s) {
  const f = $('#fiche'), der = s.feux.slice().reverse(), m = s.meteo;
  f.hidden = false; f.scrollTop = 0;
  f.innerHTML = `<button id="fermer" type="button" aria-label="Fermer la fiche">×</button>
  <h2>${esc(s.commune)} · ${esc(s.nom)}</h2><p class="lieu">${esc(s.dept)}, région de ${esc(s.region)} · ${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}</p>
  <div class="cles"><div><b>${s.feux.length}</b><span>jours de feu détectés</span></div><div><b>${sg(s.lst.ecart, 1)} °C</b><span>sol, par rapport aux abords</span></div><div><b>${s.surface ? nf(s.surface, 1) + ' ha' : 'n.d.'}</b><span>${s.surface ? 'surface tracée' : 'surface à tracer'}</span></div></div>
  ${s.contour ? '' : '<p class="note">Ce site est un point GPS : la limite affichée est un disque de 150 m, pas son contour réel.</p>'}
  <h3>Gaz et aérosols</h3><table><thead><tr><th>Paramètre</th><th>Site</th><th>Référence</th><th>Écart</th></tr></thead><tbody>${Object.keys(GAZ).filter(g => s.gaz[g]).map(g => { const x = s.gaz[g], d = GAZ[g].d, k = x.net ? 'net ' + (x.e > 0 ? 'haut' : 'bas') : '';
    return `<tr><td><button type="button" data-g="${g}">${esc(GAZ[g].nom)}</button></td><td>${nf(x.s, d)}</td><td>${nf(x.r, d)}</td><td class="${k}">${sg(x.e, Math.max(d, 1))}${x.net ? ' net' : ''}</td></tr>`; }).join('')}</tbody></table>
  <p class="note">« net » : écart régulier d'un mois à l'autre. Référence : 15 à 30 km autour. Le pixel de gaz (5,5 km) inclut le voisinage.</p>
  <h3>Évolution mensuelle</h3><select id="serie" aria-label="Paramètre du graphique">${options(s)}</select><div id="graphe"></div>
  <h3>Feux détectés</h3>${barresFeux(s)}<p class="jours">${der.length ? 'Derniers : ' + der.slice(0, 5).map(x => dateFr(x[0])).join(' · ') : 'Aucun feu détecté sur la période.'}</p>
  ${m ? `<h3>Conditions régionales</h3><table><tbody><tr><td>Température de l'air</td><td>${nf(moy(m.T), 1)} °C</td></tr><tr><td>Humidité</td><td>${nf(moy(m.HR), 0)} %</td></tr><tr><td>Vent de novembre à avril</td><td>vient ${m.sec}</td></tr><tr><td>Vent de juin à septembre</td><td>vient ${m.hum}</td></tr>${s.pm ? `<tr><td>PM2,5 / PM10 (modèle)</td><td>${nf(moy(s.pm.PM25), 0)} / ${nf(moy(s.pm.PM10), 0)} µg/m³</td></tr>` : ''}</tbody></table>` : ''}`;
  $('#fermer').onclick = fermer;
  f.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { serie = b.dataset.g; $('#serie').value = serie; graphe(s); $('#graphe').scrollIntoView({block: 'nearest'}); });
  $('#serie').onchange = e => { serie = e.target.value; graphe(s); };
  graphe(s);
}
function options(s) { return Object.keys(s.series).map(k => `<option value="${k}" ${k === serie ? 'selected' : ''}>${esc(nomSerie(k))}</option>`).join(''); }
function nomSerie(k) { return GAZ[k] ? GAZ[k].nom : {T: 'Température de l\'air', HR: 'Humidité', pluie: 'Pluie', PM25: 'PM2,5 (modèle)', PM10: 'PM10 (modèle)'}[k]; }
function uniteSerie(k) { return GAZ[k] ? GAZ[k].u : {T: '°C', HR: '%', pluie: 'mm', PM25: 'µg/m³', PM10: 'µg/m³'}[k]; }
function dateFr(j) { const [a, m, d] = j.split('-'); return `${+d} ${MOIS[m - 1]} ${a}`; }
function moisFr(m) { const [a, b] = m.split('-'); return MOIS[b - 1] + ' ' + a; }
function graphe(s) {
  const [a, b] = s.series[serie], W = 360, H = 170, g = 44, h = 10, bas = 24, n = D.mois.length;
  const tous = a.concat(b || []).filter(x => x != null); if (!tous.length) { $('#graphe').innerHTML = '<p class="note">Pas de mesure.</p>'; return; }
  let mn = Math.min(...tous), mx = Math.max(...tous); const e = (mx - mn) * .08 || 1; mn -= e; mx += e;
  const brut = (mx - mn) / 4, p10 = 10 ** Math.floor(Math.log10(brut)), pas = [1, 2, 5, 10].map(k => k * p10).find(k => k >= brut);
  const d = Math.max(0, -Math.floor(Math.log10(pas)));
  const X = i => g + (W - g - 8) * i / (n - 1), Y = v => h + (H - h - bas) * (1 - (v - mn) / (mx - mn));
  const ligne = t => { let o = '', haut = false; t.forEach((v, i) => { if (v == null) { haut = false; return; } o += (haut ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); haut = true; }); return o; };
  const pts = (t, c) => t.map((v, i) => v == null ? '' : `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.6" fill="${c}"/>`).join('');
  let grille = ''; for (let v = Math.ceil(mn / pas) * pas; v <= mx; v += pas) grille += `<line x1="${g}" x2="${W - 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="#dfe5d8"/><text x="${g - 6}" y="${Y(v) + 4}" text-anchor="end">${nf(v, d)}</text>`;
  const abs = D.mois.map((m, i) => i % 6 ? '' : `<text x="${X(i)}" y="${H - 7}" text-anchor="${i ? 'middle' : 'start'}">${MOIS[m.slice(5) - 1]} ${m.slice(0, 4)}</text>`).join('');
  const zones = D.mois.map((m, i) => `<rect x="${X(i) - 6}" y="${h}" width="13" height="${H - h - bas}" fill="transparent"><title>${moisFr(m)} : ${nf(a[i], d + 1)}${b ? ' (référence ' + nf(b[i], d + 1) + ')' : ''} ${uniteSerie(serie)}</title></rect>`).join('');
  $('#graphe').innerHTML = `<div class="cle-l"><span><i style="background:#c62828"></i>${GAZ[serie] ? 'Décharge' : 'Région du site'}</span>${b ? '<span><i style="background:#1f5fa8"></i>Référence</span>' : ''}<span>${uniteSerie(serie)}</span></div>
  <svg class="graphe" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(nomSerie(serie))} par mois">${grille}${abs}${b ? `<path d="${ligne(b)}" fill="none" stroke="#1f5fa8" stroke-width="2"/>${pts(b, '#1f5fa8')}` : ''}<path d="${ligne(a)}" fill="none" stroke="#c62828" stroke-width="2"/>${pts(a, '#c62828')}${zones}</svg>`;
}
function barresFeux(s) {
  if (!s.feux.length) return '';
  const c = D.mois.map(m => s.feux.filter(x => x[0].startsWith(m)).length), mx = Math.max(...c), W = 360, H = 78, l = (W - 8) / c.length;
  return `<svg class="graphe" viewBox="0 0 ${W} ${H}" role="img" aria-label="Jours de feu par mois, maximum ${mx}">` + c.map((v, i) => `<rect x="${4 + i * l}" y="${58 - 44 * v / mx}" width="${l - 2}" height="${44 * v / mx}" fill="#d9541e" rx="1.5"><title>${moisFr(D.mois[i])} : ${v} jour(s)</title></rect>${v === mx && c.indexOf(mx) === i ? `<text x="${4 + i * l + l / 2 - 1}" y="${54 - 44 * v / mx}" text-anchor="middle">${v}</text>` : ''}${i % 6 ? '' : `<text x="${4 + i * l}" y="${H - 5}">${MOIS[D.mois[i].slice(5) - 1]} ${D.mois[i].slice(0, 4)}</text>`}`).join('') + `<line x1="4" x2="${W - 4}" y1="58" y2="58" stroke="#b9c2b0"/></svg>`;
}
function telecharger(nom, texte, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], {type})); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function plat(s) {
  const o = {id: s.id, region: s.region, departement: s.dept, commune: s.commune, nom: s.nom, latitude: s.lat, longitude: s.lon, contour_reel: s.contour ? 'oui' : 'non', surface_ha: s.surface, jours_feu: s.feux.length, temp_sol: s.lst.site, temp_sol_abords: s.lst.abords, temp_sol_ecart: s.lst.ecart};
  Object.keys(GAZ).forEach(g => { const x = s.gaz[g]; if (x) { o[g] = x.s; o[g + '_reference'] = x.r; o[g + '_ecart'] = x.e; o[g + '_net'] = x.net ? 'oui' : 'non'; } });
  return o;
}
function csv() {
  const L = filtres().map(plat); if (!L.length) return; const K = Object.keys(L[0]);
  const c = v => v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : '"' + String(v).replace(/"/g, '""') + '"';
  telecharger('decharges_senegal.csv', '\ufeff' + [K.join(';'), ...L.map(o => K.map(k => c(o[k])).join(';'))].join('\r\n'), 'text/csv');
}
function geojson() {
  telecharger('decharges_senegal.geojson', JSON.stringify({type: 'FeatureCollection', features: filtres().map(s => { const r = s.limite.map(p => [p[1], p[0]]); r.push(r[0]); return {type: 'Feature', properties: plat(s), geometry: {type: 'Polygon', coordinates: [r]}}; })}), 'application/geo+json');
}
async function demarrer() {
  try { const r = await fetch('data/decharges.json'); if (!r.ok) throw new Error(r.status); D = await r.json(); }
  catch (e) { $('main').innerHTML = '<p class="erreur">Les données n\'ont pas pu être chargées. Rechargez la page.</p>'; return; }
  Object.keys(GAZ).forEach(g => { if (D.sites.some(s => s.gaz[g])) INDIC[g] = {nom: 'Écart de ' + GAZ[g].nom + (GAZ[g].u ? ' en ' + GAZ[g].u : ''), v: s => s.gaz[g]?.e ?? null, f: v => sg(v, Math.max(1, GAZ[g].d)), pal: PAL_DIV}; });
  $('#periode').textContent = D.sites.length + ' sites suivis par satellite, ' + moisFr(D.mois[0]) + ' à ' + moisFr(D.mois.at(-1));
  $('#indic').innerHTML = Object.entries(INDIC).map(([k, i]) => `<option value="${k}">${esc(i.nom)}</option>`).join('');
  $('#region').innerHTML = '<option value="">Toutes</option>' + [...new Set(D.sites.map(s => s.region))].sort((a, b) => a.localeCompare(b, 'fr')).map(r => `<option>${esc(r)}</option>`).join('');
  carte = window.L.map('carte', {zoomControl: false, maxZoom: 19}); window.L.control.zoom({position: 'topright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer'}).addTo(carte);
  const sat = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 19, attribution: 'Imagerie © Esri, Maxar, Earthstar Geographics'}).addTo(carte);
  const plan = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap'});
  window.L.control.layers({Satellite: sat, Plan: plan}, null, {position: 'topright'}).addTo(carte); window.L.control.scale({imperial: false, position: 'bottomright'}).addTo(carte);
  carte.createPane('pixels').style.cssText += ';z-index:390;opacity:.85';
  points = window.L.layerGroup().addTo(carte); couche = window.L.featureGroup().addTo(carte);
  vue(); majListe();
  ['indic', 'region'].forEach(i => $('#' + i).onchange = majListe); $('#cherche').oninput = majListe;
  $('#sites').onclick = e => { const b = e.target.closest('button'); if (b) ouvrir(+b.dataset.id); };
  $('#b-csv').onclick = csv; $('#b-geo').onclick = geojson; $('#b-meth').onclick = () => $('#methode').showModal();
  addEventListener('keydown', e => { if (e.key === 'Escape' && courant && !$('#methode').open) fermer(); });
  const h = +location.hash.slice(1); if (h) ouvrir(h);
}
demarrer();
