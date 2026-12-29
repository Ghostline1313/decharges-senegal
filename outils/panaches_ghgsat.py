"""Ajoute à data/panaches.json les panaches GHGSat publiés pour Mbeubeuss, et les met au même format d'image que ceux de Carbon Mapper.

Sources :
  2021-2022 : Dogniaux et al. (2025), https://doi.org/10.5281/zenodo.16641834 (CC BY-NC-SA 4.0)
  2023-2024 : Lama et al. (2026), https://doi.org/10.5281/zenodo.22856924 (CC BY 4.0)

Usage : python outils/panaches_ghgsat.py DOSSIER_2022 DOSSIER_2024   (archives décompressées ; nécessite numpy, pillow, rasterio)
Image : niveaux de gris, 0 = pas de mesure, sinon valeur en ppb = base + (code - 1) * pas.
"""
import csv, glob, json, math, os, re, sys
import numpy as np, rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.warp import reproject, transform, transform_bounds

ID, SOURCE = '73', (14.8038767, -17.31077206)  # source indiquée par le jeu 2023-2024
R = 6378137.0
mx = lambda lo: math.radians(lo) * R
my = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2)) * R
lon = lambda x: math.degrees(x / R)
lat = lambda y: math.degrees(2 * math.atan(math.exp(y / R)) - math.pi / 2)
ROSE = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest']


def lire(f):
    with rasterio.open(f) as d:
        a = d.read(1).astype('float32'); a[a == 0] = np.nan
        return a, d.transform, d.crs


def direction(f, src):
    """Vers où le panache est porté : de la source au centre de masse du méthane."""
    a, t, crs = lire(f); l, c = np.where(a > 0); p = a[l, c]
    x, y = t.c + (c + .5) * t.a, t.f + (l + .5) * t.e
    (sx,), (sy,) = transform('EPSG:4326', crs, [src[1]], [src[0]])
    dx, dy = (x * p).sum() / p.sum() - sx, (y * p).sum() / p.sum() - sy
    return None if math.hypot(dx, dy) < 150 else ROSE[round(math.degrees(math.atan2(dx, dy)) / 45) % 8]


def image(fichiers, sortie):
    """Réunit les panaches d'un même passage, projette pour la carte web et écrit l'image."""
    a, t, crs = lire(fichiers[0])
    for f in fichiers[1:]:
        b, t2, _ = lire(f); assert t2 == t and b.shape == a.shape
        a = np.where(np.isfinite(a), a, b)
    l, c = np.where(np.isfinite(a)); surf = l.size * t.a ** 2 / 1e6
    l0, l1, c0, c1 = l.min(), l.max() + 1, c.min(), c.max() + 1
    a = a[l0:l1, c0:c1]; t = t * rasterio.Affine.translation(c0, l0)
    o, s, e, n = transform_bounds(crs, 'EPSG:3857', t.c, t.f + (l1 - l0) * t.e, t.c + (c1 - c0) * t.a, t.f)
    r = t.a / 3 / math.cos(math.radians(14.8)); w, h = math.ceil((e - o) / r), math.ceil((n - s) / r)
    g = np.full((h, w), np.nan, 'float32')
    reproject(a, g, src_transform=t, src_crs=crs, src_nodata=np.nan, dst_transform=from_origin(o, n, r, r), dst_crs='EPSG:3857', dst_nodata=np.nan, resampling=Resampling.nearest)
    mn, mxi = float(np.nanmin(a)), float(np.nanmax(a)); pas = (mxi - mn) / 254
    code = np.where(np.isfinite(g), np.round((np.nan_to_num(g) - mn) / pas) + 1, 0).astype('uint8')
    Image.fromarray(code, 'L').save(sortie, optimize=True)
    return {'cadre': [[round(lat(n - h * r), 6), round(lon(o), 6)], [round(lat(n), 6), round(lon(o + w * r), 6)]], 'base': round(mn, 3), 'pas': round(pas, 5), 'max': round(mxi, 1), 'surf': round(surf, 2)}


def gris(p):
    """Images Carbon Mapper déjà en couleurs : retour à la valeur (0 à 3 000 ppm·m) pour les recolorer dans l'application."""
    im = Image.open(p)
    if im.mode == 'L': return
    A = np.array([[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]], float); T = np.linspace(0, 1, 255)
    L = np.stack([np.interp(T * 4, range(5), A[:, k]) for k in range(3)], 1)
    q = np.array(im.convert('RGBA')).astype(float); d = np.linalg.norm(q[:, :, None, :3] - L, axis=3)
    vu = q[:, :, 3] > 0; assert d.min(2)[vu].max() < 25, (p, d.min(2)[vu].max())
    Image.fromarray(np.where(vu, d.argmin(2) + 1, 0).astype('uint8'), 'L').save(p, optimize=True)


def main(d22, d24):
    P = json.load(open('data/panaches.json', encoding='utf-8')); S = P['sites'][ID]
    for p in S['panaches']:
        if p['sat'] != 'ghg': gris(f"data/panaches/{p['id']}.png"); p['base'], p['pas'] = 0, round(3000 / 254, 5)
    tif = {os.path.basename(f): f for d in (d22, d24) for f in glob.glob(d + '/**/*_CH4PL.tif', recursive=True) if not os.path.basename(f).startswith('.')}
    obs, origines, vus = {}, [], set()
    for r in csv.DictReader(open(glob.glob(d22 + '/**/GHGSat_detected_plumes.csv', recursive=True)[0])):
        if r['site_ID'] != '113': continue
        vus.add(r['obs_ID'])
        if not r['plume_tif_file_name']: continue
        o = obs.setdefault(r['obs_ID'], {'t': r['date'], 'q': [], 'e': [], 'vent': float(r['wind_speed_m_per_s']), 'f': [], 'src': (float(r['lat']), float(r['lon'])), 'c': r['sat_ID'], 'jeu': 22})
        q = float(r['Q_t_per_hr'])
        o['f'].append(tif[r['plume_tif_file_name']])
        if not o['q'] or q > max(o['q']): o['f'].insert(0, o['f'].pop()); o['src'] = (float(r['lat']), float(r['lon']))
        o['q'].append(q); o['e'].append(float(r['Q_error_t_per_hr']))
        origines += [[*map(float, x.split(';')), r['date'][:10]] for x in r['manually_pinned_sources'].strip('()').split('//')]
    nb22 = len(vus)
    for r in csv.DictReader(open(glob.glob(d24 + '/**/all_landfill_daily_emissions.csv', recursive=True)[0], encoding='utf-8')):
        if r['Landfill'] != 'Mbeubeuss': continue
        i, q = r['Observation ID'], float(r['Emission rate [t/hr]'])
        f = sorted((x for n, x in tif.items() if f'_{i}_' in n), key=lambda x: -np.isfinite(lire(x)[0]).sum())
        obs[i] = {'t': r['Observation Date [UTC]'], 'q': [q], 'e': [q * float(r['Emission rate uncertainty [%]']) / 100], 'vent': float(r['Wind speed (m/s)']), 'f': f, 'src': SOURCE, 'c': re.match(r'C(\d+)', os.path.basename(f[0]))[1], 'jeu': 24}
    L = [p for p in S['panaches'] if p['sat'] != 'ghg']
    for i, o in obs.items():
        n = 'ghg' + o['t'][:10].replace('-', '') + '-' + o['t'][11:16].replace(':', '')
        # Panaches d'un même passage : débits et incertitudes ajoutés, car l'erreur de vent leur est commune
        L.append({'id': n, 'sat': 'ghg', 'c': int(o['c']), 'date': o['t'][:10], 'h': o['t'][11:16], 'debit': round(1000 * sum(o['q'])), 'pm': round(1000 * sum(o['e'])), 'vent': round(o['vent'], 1), 'dir': direction(o['f'][0], o['src']), **image(o['f'], f'data/panaches/{n}.png')})
    L.sort(key=lambda p: (p['date'], p['h']), reverse=True)
    S['panaches'] = L; S['origines'] = origines
    S['ghgsat'] = {'passages_2021_2022': nb22, 'avec_methane_2021_2022': sum(o['jeu'] == 22 for o in obs.values())}
    P['format'] = 2
    json.dump(P, open('data/panaches.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main(*sys.argv[1:3])
