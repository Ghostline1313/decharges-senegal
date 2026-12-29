"""Feux actifs VIIRS (375 m) au Sénégal, jour par jour, depuis NASA FIRMS.

Écrit data/feux.json : {jour: [[lat, lon, puissance en MW], ...]} pour les 30 derniers jours.
Avec la clé FIRMS_KEY (secret GitHub), les jours manquants sont demandés à l'API.
Sans clé, seuls les 7 derniers jours sont lisibles, dans les fichiers publics : le reste s'accumule au fil des passages du robot.
"""
import csv, datetime as dt, io, json, os, sys, time, urllib.request
import numpy as np

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
JOURS, EMPRISE = 30, (-17.7, 12.2, -11.2, 16.8)
PUBLIC = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/{}/csv/{}_VIIRS_C2_Northern_and_Central_Africa_7d.csv'
SATELLITES = {'VIIRS_SNPP_NRT': ('suomi-npp-viirs-c2', 'SUOMI'), 'VIIRS_NOAA20_NRT': ('noaa-20-viirs-c2', 'J1'), 'VIIRS_NOAA21_NRT': ('noaa-21-viirs-c2', 'J2')}
CLE = os.environ.get('FIRMS_KEY', '').strip()


def telecharger(url):
    err = ''
    for essai in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'decharges-senegal'}), timeout=120) as r: t = r.read().decode('utf8')
            if not t.startswith('latitude'): raise ValueError('réponse inattendue : ' + t[:80])
            return list(csv.DictReader(io.StringIO(t)))
        except Exception as e:
            err = f'{type(e).__name__}: {e}'
            if CLE: err = err.replace(CLE, '***')
            time.sleep(5)
    raise RuntimeError(err)


def au_senegal(lat, lon):
    dedans = np.zeros(len(lat), bool)
    for poly in json.load(open(ICI + '/senegal.json')):
        for anneau in poly:
            a = np.array(anneau); b = np.roll(a, 1, 0)
            for (y1, x1), (y2, x2) in zip(a, b):
                if y1 != y2: dedans ^= ((y1 > lat) != (y2 > lat)) & (lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1)
    return dedans


def main():
    chemin, fin = ICI + '/feux.json', dt.datetime.now(dt.timezone.utc).date()
    debut = fin - dt.timedelta(days=JOURS)
    ancien = json.load(open(chemin, encoding='utf8'))['jours'] if os.path.exists(chemin) else {}
    ancien = {j: v for j, v in ancien.items() if j >= str(debut)}
    L, lus = [], None
    if CLE:
        # Les 5 derniers jours sont toujours relus : les détections arrivent avec un délai
        a_lire = [d for d in (debut + dt.timedelta(days=i) for i in range(JOURS + 1)) if str(d) not in ancien or (fin - d).days < 5]
        blocs = []
        for d in a_lire:
            if not blocs or (d - blocs[-1]).days >= 5: blocs.append(d)
        try:
            for s in SATELLITES:
                for d in blocs: L += telecharger(f'https://firms.modaps.eosdis.nasa.gov/api/area/csv/{CLE}/{s}/{",".join(map(str, EMPRISE))}/5/{d}')
            lus = {str(d + dt.timedelta(days=i)) for d in blocs for i in range(5)}
        except RuntimeError as e: print('API FIRMS :', e, file=sys.stderr); L = []
    if lus is None:
        print('Lecture des fichiers publics (7 jours)')
        for dossier, nom in SATELLITES.values(): L += telecharger(PUBLIC.format(dossier, nom))
        # Le premier jour du fichier est incomplet
        lus = {str(fin - dt.timedelta(days=i)) for i in range(7)}
    lus = {j for j in lus if str(debut) <= j <= str(fin)}
    o, s, e, n = EMPRISE
    L = [x for x in L if x['acq_date'] in lus and x['confidence'][:1].lower() != 'l' and s < float(x['latitude']) < n and o < float(x['longitude']) < e]
    nouveau = {j: [] for j in lus}
    if L:
        ok = au_senegal(np.array([float(x['latitude']) for x in L]), np.array([float(x['longitude']) for x in L]))
        for x, k in zip(L, ok):
            if k: nouveau[x['acq_date']].append([round(float(x['latitude']), 3), round(float(x['longitude']), 3), round(float(x['frp'] or 0), 1)])
    for j, v in nouveau.items():
        if len(v) >= len(ancien.get(j, [])): ancien[j] = sorted(v)
    json.dump(dict(maj=dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M'), jours=dict(sorted(ancien.items()))), open(chemin, 'w', encoding='utf8'), separators=(',', ':'))
    print('clé' if CLE else 'sans clé', {j: len(v) for j, v in sorted(ancien.items())})


if __name__ == '__main__': main()
