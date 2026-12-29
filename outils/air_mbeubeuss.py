"""PM2,5 mesurées près de Mbeubeuss, heure par heure, avec la direction du vent.

Écrit data/air_mbeubeuss.json. Capteurs AirGradient de kaikai.dev (CC BY-SA 4.0) ; vent : Open-Meteo.
L'historique vient du service de la carte AirGradient (non documenté) : chaque passage relit 5 jours et garde les anciens.
"""
import datetime as dt, json, math, os, sys, time, urllib.parse, urllib.request

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
CHEMIN = ICI + '/air_mbeubeuss.json'
STATION = dict(id=17455333, nom='École Medina Gana Sarr, Keur Massar', lat=14.792, lon=-17.312)
TEMOIN = dict(id=17441916, nom='Mairie de Tivaouane Diacksao, Tiaroye', lat=14.747, lon=-17.363)
SITE = 'Malika'


def lire(url):
    for essai in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'decharges-senegal'}), timeout=60) as r: return json.load(r)
        except Exception as e: err = f'{type(e).__name__}: {e}'; time.sleep(10)
    sys.exit(f'{urllib.parse.urlparse(url).netloc} : {err}')


def mesures(i, debut, fin):
    q = urllib.parse.urlencode(dict(start=debut, end=fin, bucketSize='1h', measure='pm25', excludeOutliers='true'))
    d = lire(f'https://map-data.airgradient.com/map/api/v1/locations/{i}/measures/history?{q}')['data']
    return {x['timebucket'][:13]: round(float(x['value']), 1) for x in d if x['value'] is not None and 0 <= float(x['value']) < 1000}


def secteur(limite):
    """Directions (en degrés, sens horaire depuis le nord) sous lesquelles la station voit la décharge, et distance au bord en km."""
    P = [((lo - STATION['lon']) * math.cos(math.radians(STATION['lat'])), la - STATION['lat']) for la, lo in limite]
    cx, cy = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P); c = math.degrees(math.atan2(cx, cy))
    e = [(math.degrees(math.atan2(x, y)) - c + 180) % 360 - 180 for x, y in P]
    return [round((c + min(e)) % 360), round((c + max(e)) % 360)], round(111.2 * min(math.hypot(*p) for p in P), 1)


def main():
    H = {h[0]: h for h in json.load(open(CHEMIN, encoding='utf8'))['heures']} if os.path.exists(CHEMIN) else {}
    fin = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)
    # Reprise après une interruption : on repart de la dernière heure connue, 30 jours au plus
    dernier = dt.datetime.strptime(max(H), '%Y-%m-%dT%H').replace(tzinfo=dt.timezone.utc) if H else fin - dt.timedelta(days=30)
    n = min(30, max(5, (fin - dernier).days + 5)); debut = (fin - dt.timedelta(days=n)).replace(hour=0)
    a, b = debut.strftime('%Y-%m-%dT%H:00:00.000Z'), fin.strftime('%Y-%m-%dT%H:00:00.000Z')
    K, T = mesures(STATION['id'], a, b), mesures(TEMOIN['id'], a, b)
    v = lire(f'https://api.open-meteo.com/v1/forecast?latitude={STATION["lat"]}&longitude={STATION["lon"]}&hourly=wind_direction_10m,wind_speed_10m&past_days={n + 1}&forecast_days=1&timezone=UTC')['hourly']
    for t, d, f in zip(v['time'], v['wind_direction_10m'], v['wind_speed_10m']):
        h = t[:13]
        if h < b[:13] and (h in K or h in T): H[h] = [h, K.get(h), T.get(h), d, f]
    site = next(s for s in json.load(open(ICI + '/decharges.json', encoding='utf8'))['sites'] if s['commune'] == SITE)
    sect, dist = secteur(site['limite'])
    L = [H[h] for h in sorted(H)]
    json.dump(dict(maj=dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M'), site=site['id'], station=STATION, temoin=TEMOIN, secteur=sect, distance=dist, heures=L), open(CHEMIN, 'w', encoding='utf8'), separators=(',', ':'))
    print(len(L), 'heures, de', L[0][0], 'à', L[-1][0], 'secteur', sect, 'distance', dist)


if __name__ == '__main__': main()
