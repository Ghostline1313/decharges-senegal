"""Mesures Sentinel-5P récentes sur chaque décharge, depuis Microsoft Planetary Computer.

Écrit data/s5p.json : pour chaque gaz, la valeur du pixel satellite qui contient la décharge,
à chaque passage des 30 derniers jours. Les passages déjà lus ne sont pas relus.
"""
import datetime as dt, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import fsspec, numpy as np, xarray as xr

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
API, COLLECTION = 'https://planetarycomputer.microsoft.com/api/stac/v1', 'sentinel-5p-l2-netcdf'
BBOX, JOURS = [-17.6, 12.3, -11.3, 16.7], 30
# produit : clé de l'appli, variables possibles, facteur vers l'unité de l'appli, qualité minimale, décimales
GAZ = {
    'no2': ('NO2', ['nitrogendioxide_tropospheric_column'], 1e6, .75, 2),
    'aer-ai': ('AER', ['aerosol_index_354_388'], 1, .8, 3),
    'co': ('CO', ['carbonmonoxide_total_column_corrected', 'carbonmonoxide_total_column'], 1e3, .5, 3),
    'so2': ('SO2', ['sulfurdioxide_total_vertical_column'], 1e6, .5, 1),
    'hcho': ('HCHO', ['formaldehyde_tropospheric_vertical_column'], 1e6, .5, 1),
    'o3': ('O3', ['ozone_total_vertical_column'], 1e3, .5, 2),
}


def dans(px, py, x, y):
    """Le point (px, py) est-il dans le quadrilatère x, y ?"""
    c = False
    for i in range(4):
        j = i - 1
        if (y[i] > py) != (y[j] > py) and px < (x[j] - x[i]) * (py - y[i]) / (y[j] - y[i]) + x[i]: c = not c
    return c


def lire(source, produit, sites):
    """{id: valeur} pour les sites couverts ; None si la mesure est écartée (nuages, qualité)."""
    _, noms, facteur, qmin, dec = GAZ[produit]
    with fsspec.open(source).open() as f:
        with xr.open_dataset(f, group='PRODUCT', engine='h5netcdf', decode_times=False) as ds:
            nom = next(n for n in noms if n in ds)
            lat, lon, qa, val = (ds[k].values[0] for k in ('latitude', 'longitude', 'qa_value', nom))
        with xr.open_dataset(f, group='PRODUCT/SUPPORT_DATA/GEOLOCATIONS', engine='h5netcdf', decode_times=False) as g:
            la, lo = g['latitude_bounds'].values[0], g['longitude_bounds'].values[0]
    r = {}
    for s in sites:
        d = (lat - s['lat']) ** 2 + ((lon - s['lon']) * np.cos(np.radians(s['lat']))) ** 2
        for k in np.argsort(np.where(np.isfinite(d), d, np.inf), axis=None)[:9]:
            i, j = np.unravel_index(k, d.shape)
            if dans(s['lon'], s['lat'], lo[i, j], la[i, j]):
                v = val[i, j] * facteur
                r[str(s['id'])] = round(float(v), dec) if qa[i, j] > qmin and np.isfinite(v) else None
                break
    return r


def tache(a):
    item, produit, quand, sites = a
    for essai in range(3):
        try:
            import planetary_computer
            return produit, quand, lire(planetary_computer.sign(item), produit, sites), None
        except Exception as e:
            err = f'{type(e).__name__}: {e}'
    return produit, quand, None, err


def fusionner(ancien, nouveaux, debut, maj):
    """nouveaux : [(produit, quand, {id: valeur})]"""
    G = {}
    for k, *_ in GAZ.values():
        L = {q: v for q, v in ancien.get('gaz', {}).get(k, []) if q >= debut}
        G[k] = L
    for produit, quand, r in nouveaux: G[GAZ[produit][0]][quand] = r
    return dict(maj=maj, jours=JOURS, gaz={k: sorted(([q, v] for q, v in L.items()), reverse=True) for k, L in G.items()})


def main():
    import pystac_client
    sites = [{k: s[k] for k in ('id', 'lat', 'lon')} for s in json.load(open(ICI + '/decharges.json', encoding='utf8'))['sites']]
    fin = dt.datetime.now(dt.timezone.utc); debut = fin - dt.timedelta(days=JOURS); chemin = ICI + '/s5p.json'
    ancien = json.load(open(chemin, encoding='utf8')) if os.path.exists(chemin) else {}
    faits = {(k, q) for k, L in ancien.get('gaz', {}).items() for q, _ in L}
    cat, T = pystac_client.Client.open(API), []
    for p in GAZ:
        for it in cat.search(collections=[COLLECTION], bbox=BBOX, datetime=[debut, fin], query={'s5p:product_name': {'eq': p}}).items():
            quand = it.datetime.strftime('%Y-%m-%dT%H:%M')
            if (GAZ[p][0], quand) not in faits: T.append((it.assets[p].href, p, quand, sites))
    print(len(T), 'fichiers à lire'); N, rates = [], 0
    with ProcessPoolExecutor(6) as ex:
        for p, q, r, err in ex.map(tache, T):
            if r is None: rates += 1; print('échec', p, q, err, file=sys.stderr)
            else: N.append((p, q, r))
    if T and rates > len(T) / 2: sys.exit('Trop d\'échecs : fichier inchangé.')
    R = fusionner(ancien, N, debut.strftime('%Y-%m-%dT%H:%M'), fin.strftime('%Y-%m-%dT%H:%M'))
    json.dump(R, open(chemin, 'w', encoding='utf8'), separators=(',', ':'))
    print({k: (len(L), sum(v is not None for _, r in L for v in r.values())) for k, L in R['gaz'].items()}, rates, 'échecs')


if __name__ == '__main__': main()
