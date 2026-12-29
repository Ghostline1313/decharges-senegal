"""Cartes quotidiennes de poussières et de PM2,5 près du sol (modèle CAMS, Copernicus), via l'API Open-Meteo.

Écrit data/cartes/<POUS|PM25>-<jour>.png et data/cartes/modele.json, dans le même format que cartes_gaz.py.
Moyenne des 24 heures UTC, maille de 0,4° (environ 45 km), une case de couleur par maille. C'est un calcul, pas une mesure.
"""
import datetime as dt, glob, json, os, sys, time, urllib.parse, urllib.request, zlib
import numpy as np
from PIL import Image
from cartes_gaz import DOSSIER, EMPRISE, EST, H, L, NORD, OUEST, SUD, dessiner

JOURS, PAS = 30, .4
CARTES = {'POUS': dict(var='dust', base=0, pas=6, min=0, max=800), 'PM25': dict(var='pm2_5', base=0, pas=1.5, min=0, max=150)}
LAT, LON = np.round(np.arange(30, 43) * PAS, 1), np.round(np.arange(-45, -27) * PAS, 1)  # noeuds du modèle : 12,0 à 16,8 N, 18,0 à 11,2 O


def lire(points, debut, fin):
    q = urllib.parse.urlencode(dict(latitude=','.join(str(p[0]) for p in points), longitude=','.join(str(p[1]) for p in points),
        hourly=','.join(c['var'] for c in CARTES.values()), start_date=debut, end_date=fin, domains='cams_global', timezone='UTC'), safe=',')
    for essai in range(4):
        try:
            with urllib.request.urlopen('https://air-quality-api.open-meteo.com/v1/air-quality?' + q, timeout=120) as r: return json.load(r)
        except Exception as e:
            err = f'{type(e).__name__}: {e} {e.read()[:200] if hasattr(e, "read") else ""}'; print('nouvel essai,', err, file=sys.stderr); time.sleep(65)
    sys.exit('Open-Meteo : ' + err)


def main():
    os.makedirs(DOSSIER, exist_ok=True); chemin = DOSSIER + '/modele.json'
    ancien = json.load(open(chemin, encoding='utf8'))['gaz'] if os.path.exists(chemin) else {}
    ancien = {k: g for k, g in ancien.items() if k in CARTES and g['pas'] == CARTES[k]['pas']}  # codage changé : tout est refait
    auj = dt.datetime.now(dt.timezone.utc).date(); tous = [str(auj - dt.timedelta(days=i)) for i in range(JOURS, 0, -1)]
    manque = [j for j in tous if any(j not in ancien.get(k, {}).get('jours', {}) or not os.path.exists(f'{DOSSIER}/{k}-{j}.png') for k in CARTES)]
    debut = min(manque + [tous[-2]])  # les deux derniers jours sont toujours relus : le modèle est corrigé après coup
    P, R = [(a, o) for a in LAT for o in LON], []
    for i in range(0, len(P), 60):
        if i: time.sleep(15)
        R += lire(P[i:i + 60], debut, tous[-1])
    ecart = max(max(abs(r['latitude'] - p[0]), abs(r['longitude'] - p[1])) for r, p in zip(R, P))
    print(len(R), 'mailles, depuis', debut, ', écart maximal de position', round(ecart, 3))
    if ecart > .11: sys.exit('La grille du modèle a changé.')
    d = PAS / 2; lo = np.array([[o - d, o + d, o + d, o - d] for _, o in P]); la = np.array([[a - d, a - d, a + d, a + d] for a, _ in P])
    heures = np.array([h[:10] for h in R[0]['hourly']['time']]); index = dict(maj=dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M'), emprise=EMPRISE, gaz={})
    for k, c in CARTES.items():
        V = np.array([r['hourly'][c['var']] for r in R], dtype=float); jours = {j: v for j, v in ancien.get(k, {}).get('jours', {}).items() if j in tous}
        for j in sorted(set(heures)):
            v = V[:, heures == j]; ok = np.isfinite(v).sum(1) >= 18
            if not ok.any(): continue
            img = Image.new('L', (L, H), 0); dessiner(img, lo[ok], la[ok], np.nanmean(v[ok], 1), c['base'], c['pas'])
            img.save(f'{DOSSIER}/{k}-{j}.png', optimize=True); jours[j] = zlib.crc32(img.tobytes()) % 100000
        index['gaz'][k] = dict({x: c[x] for x in ('base', 'pas', 'min', 'max')}, jours=dict(sorted(jours.items())))
        for f in glob.glob(f'{DOSSIER}/{k}-*.png'):
            if os.path.basename(f)[len(k) + 1:-4] not in jours: os.remove(f)
        print(k, len(jours), 'jours, centiles 5/50/95/100 :', np.nanpercentile(V, [5, 50, 95, 100]).round(1))
    json.dump(index, open(chemin, 'w', encoding='utf8'), separators=(',', ':'))


if __name__ == '__main__': main()
