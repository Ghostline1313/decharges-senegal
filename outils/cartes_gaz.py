"""Cartes quotidiennes de gaz sur le Sénégal, pour l'animation de l'application.

Écrit data/cartes/<GAZ>-<jour>.png (une image par jour) et data/cartes/index.json.
Chaque PNG est en niveaux de gris : 0 = pas de mesure fiable, sinon valeur = base + (code - 1) * pas.
Les lignes sont régulières en projection Web Mercator, comme la carte. Les jours déjà faits ne sont pas relus.
"""
import datetime as dt, glob, json, os, shutil, sys, tempfile, urllib.request
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
import numpy as np, xarray as xr
from PIL import Image, ImageDraw
from maj_s5p import API, COLLECTION, GAZ, ICI, JOURS

DOSSIER = os.path.join(ICI, 'cartes')
OUEST, SUD, EST, NORD = EMPRISE = [-17.7, 12.2, -11.2, 16.8]
# base et pas : codage des valeurs ; min et max : échelle de couleurs, dans l'unité de l'appli
CARTES = {
    'no2': dict(base=0, pas=.5, min=0, max=60),
    'co': dict(base=0, pas=.25, min=25, max=50),
    'aer-ai': dict(base=-3, pas=.03, min=-1, max=2),
}
merc = lambda la: np.degrees(np.log(np.tan(np.pi / 4 + np.radians(la) / 2)))
L = 650
H = round(L * (merc(NORD) - merc(SUD)) / (EST - OUEST))


def dessiner(img, lo, la, val, base, pas):
    """Ajoute les pixels satellite (coins lo, la : n x 4) à l'image."""
    d = ImageDraw.Draw(img)
    x = (lo - OUEST) / (EST - OUEST) * L
    y = (merc(NORD) - merc(la)) / (merc(NORD) - merc(SUD)) * H
    code = np.clip(np.round((val - base) / pas), 0, 254).astype(int) + 1
    for a, b, c in zip(x, y, code): d.polygon(list(zip(a.tolist(), b.tolist())), fill=int(c))


def lire(source, produit):
    _, noms, facteur, qmin, _ = GAZ[produit]
    # Copie locale temporaire : la lecture à distance restait parfois bloquée
    with tempfile.TemporaryDirectory() as t:
        f = t + '/s5p.nc'
        with urllib.request.urlopen(source, timeout=120) as r, open(f, 'wb') as g: shutil.copyfileobj(r, g)
        with xr.open_dataset(f, group='PRODUCT', engine='h5netcdf', decode_times=False) as ds:
            nom = next(n for n in noms if n in ds)
            lat, lon, qa, val = (ds[k].values[0] for k in ('latitude', 'longitude', 'qa_value', nom))
        with xr.open_dataset(f, group='PRODUCT/SUPPORT_DATA/GEOLOCATIONS', engine='h5netcdf', decode_times=False) as g:
            la, lo = g['latitude_bounds'].values[0], g['longitude_bounds'].values[0]
    m = (lon > OUEST - .3) & (lon < EST + .3) & (lat > SUD - .3) & (lat < NORD + .3) & (qa > qmin) & np.isfinite(val)
    return lo[m], la[m], val[m] * facteur


def tache(a):
    produit, jour, items = a
    for essai in range(3):
        try:
            import planetary_computer
            img = Image.new('L', (L, H), 0)
            for _, href in items: dessiner(img, *lire(planetary_computer.sign(href), produit), CARTES[produit]['base'], CARTES[produit]['pas'])
            if img.getbbox(): img.save(f'{DOSSIER}/{GAZ[produit][0]}-{jour}.png', optimize=True)
            return produit, jour, bool(img.getbbox()), None
        except Exception as e:
            err = f'{type(e).__name__}: {e}'
    return produit, jour, False, err


def main():
    import pystac_client
    os.makedirs(DOSSIER, exist_ok=True); chemin = DOSSIER + '/index.json'
    ancien = json.load(open(chemin, encoding='utf8')) if os.path.exists(chemin) else {}
    fin = dt.datetime.now(dt.timezone.utc); debut = (fin - dt.timedelta(days=JOURS)).replace(hour=0, minute=0, second=0, microsecond=0)
    cat, index, rates = pystac_client.Client.open(API), dict(maj=fin.strftime('%Y-%m-%dT%H:%M'), emprise=EMPRISE, gaz={}), 0
    for p, c in CARTES.items():
        k, jours = GAZ[p][0], defaultdict(list)
        for it in cat.search(collections=[COLLECTION], bbox=EMPRISE, datetime=[debut, fin], query={'s5p:product_name': {'eq': p}}).items():
            jours[it.datetime.strftime('%Y-%m-%d')].append((it.properties.get('s5p:processing_mode'), it.id, it.assets[p].href))
        # Un même passage existe parfois en version rapide (NRTI) et en version complète : on garde une seule version par jour
        choix = {j: sorted((i, h) for m, i, h in v if m == ('NRTI' if any(x[0] == 'NRTI' for x in v) else v[0][0])) for j, v in jours.items()}
        faits = ancien.get('gaz', {}).get(k, {}).get('jours', {})
        ok = {j: n for j, n in faits.items() if j >= debut.strftime('%Y-%m-%d') and os.path.exists(f'{DOSSIER}/{k}-{j}.png')}
        T = [(p, j, v) for j, v in sorted(choix.items()) if j not in ok or ok[j] < len(v)]
        print(k, len(T), 'jours à lire')
        with ProcessPoolExecutor(4) as ex:
            for _, j, plein, err in ex.map(tache, T):
                if err: rates += 1; print('échec', k, j, err, file=sys.stderr)
                elif plein: ok[j] = len(choix[j])
        index['gaz'][k] = dict(**c, jours=dict(sorted(ok.items())))
        for f in glob.glob(f'{DOSSIER}/{k}-*.png'):
            if os.path.basename(f)[len(k) + 1:-4] not in ok: os.remove(f)
        print(k, len(ok), 'jours,', rates, 'échecs au total')
    if not any(g['jours'] for g in index['gaz'].values()): sys.exit('Aucune carte : index inchangé.')
    json.dump(index, open(chemin, 'w', encoding='utf8'), separators=(',', ':'))


if __name__ == '__main__': main()
