"""Assemble data/decharges.json et data/pixels/*.json.
Entrées : atmosphere.json (résultats Earth Engine de gee/calcul_donnees.js) et sites.json (liste des sites).
Usage : python outils/construire_donnees.py atmosphere.json outils/sites.json"""
import json, sys, os, warnings
warnings.filterwarnings("ignore", category=DeprecationWarning)
import numpy as np
from scipy import stats
from pyproj import Transformer
from shapely.geometry import Point, Polygon, box
from shapely.ops import transform
R = json.load(open(sys.argv[1])); S = json.load(open(sys.argv[2])); ici = os.path.join(os.path.dirname(__file__), '..', 'data')
mois = [f'{a}-{m:02d}' for a in (2025, 2026) for m in range(1, 13)]
V = Transformer.from_crs(32628, 4326, always_xy=True).transform; U = Transformer.from_crs(4326, 32628, always_xy=True).transform
DEC = dict(CH4=1, CO=3, NO2=2, SO2=1, HCHO=1, O3=2, AER=3)
rd = lambda v, d: None if v is None else round(float(v), d)
def table(cle, i, col, z=None):
    t = [None] * 24
    for k, L in R.get(cle, {}).items():
        for r in L:
            if r[0] == i and (z is None or r[1] == z): t[int(k)] = r[col]
    return t
VENT = ["du nord", "du nord-est", "de l'est", "du sud-est", "du sud", "du sud-ouest", "de l'ouest", "du nord-ouest"]
def vent(u, v, ms):
    a = np.mean([u[k] for k in range(24) if k % 12 in ms and u[k] is not None]); b = np.mean([v[k] for k in range(24) if k % 12 in ms and v[k] is not None])
    return VENT[int(round(((np.degrees(np.arctan2(a, b)) + 180) % 360) / 45)) % 8]
sites, tests = [], []
os.makedirs(ici + '/pixels', exist_ok=True)
for i, s in enumerate(S):
    if s.get('fusion'): continue  # doublon absorbé par un autre site ; les numéros restent stables
    lim = transform(U, Polygon(s['contour'])) if s.get('contour') else Point(s['x'], s['y']).buffer(150, quad_segs=16)
    c = lim.centroid if s.get('contour') else Point(s['x'], s['y']); lo, la = V(c.x, c.y)
    o = dict(id=i + 1, region=s['region'], dept=s['dept'], commune=s['commune'], nom=s['nom'], lat=round(la, 6), lon=round(lo, 6), contour=bool(s.get('contour')),
             surface=s.get('surface_ha'), **({'source': s['source']} if s.get('source') else {}), limite=[[round(q, 6), round(p, 6)] for p, q in transform(V, lim).exterior.coords[:-1]], gaz={}, series={})
    for g, d in DEC.items():
        if g not in R: continue
        a, b = table(g, i, 2, 0), table(g, i, 2, 1); ok = [k for k in range(24) if a[k] is not None and b[k] is not None]
        if len(ok) < 6: continue
        e = np.array([a[k] - b[k] for k in ok]); p = stats.ttest_1samp(e, 0).pvalue
        o['gaz'][g] = dict(s=rd(np.mean([a[k] for k in ok]), d), r=rd(np.mean([b[k] for k in ok]), d), e=rd(e.mean(), d), n=len(ok)); tests.append((o['gaz'][g], p))
        o['series'][g] = [[rd(x, d) for x in a], [rd(x, d) for x in b]]
    if 'MET' in R:
        T, Td, u, v, P = (table('MET', i, k) for k in range(1, 6)); es = lambda t: np.exp(17.625 * t / (t + 243.04))
        T = [None if x is None else x - 273.15 for x in T]; Td = [None if x is None else x - 273.15 for x in Td]
        H = [None if x is None else round(100 * es(y) / es(x)) for x, y in zip(T, Td)]
        o['meteo'] = dict(T=[rd(x, 1) for x in T], HR=H, sec=vent(u, v, (10, 11, 0, 1, 2, 3)), hum=vent(u, v, (5, 6, 7, 8)))
        o['series'].update(T=[o['meteo']['T']], HR=[H], pluie=[[None if x is None else round(x * 1000, 1) for x in P]])
    if 'PM' in R:
        o['pm'] = dict(PM25=[rd(x, 0) for x in table('PM', i, 1)], PM10=[rd(x, 0) for x in table('PM', i, 2)]); o['series'].update(PM25=[o['pm']['PM25']], PM10=[o['pm']['PM10']])
    feu = {}
    for L in R.get('FEU', {}).values():
        for r in L:
            if r[0] == i: feu[r[1]] = max(feu.get(r[1], 0), r[2])
    o['feux'] = [[j, round(f, 1)] for j, f in sorted(feu.items())]
    o['lst'] = s['lst']
    px = []
    for t, x, y in R.get('LST', {}).get(str(i), []):
        q = box(x * 30, y * 30, x * 30 + 30, y * 30 + 30).intersection(lim)
        for z in ([q] if q.geom_type == 'Polygon' else getattr(q, 'geoms', [])):
            if z.geom_type == 'Polygon' and z.area > 1: px.append([round(t, 1)] + [[round(b, 6), round(a, 6)] for a, b in transform(V, z).exterior.coords[:-1]])
    if px: json.dump(px, open(f'{ici}/pixels/{i+1}.json', 'w'), separators=(',', ':'))
    sites.append(o)
if tests:
    for (g, _), q in zip(tests, stats.false_discovery_control([p for _, p in tests])): g['net'] = bool(q < .05)
json.dump(dict(mois=mois, sites=sites), open(ici + '/decharges.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(sites), 'sites,', sum(bool(s['gaz']) for s in sites), 'avec gaz,', sum(len(s['feux']) for s in sites), 'jours-site de feu,', len(os.listdir(ici + '/pixels')), 'fichiers de pixels')
