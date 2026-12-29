# SGED REPORTING

Carte web de 72 décharges du Sénégal : feux, température du sol, gaz et aérosols mesurés par satellite de janvier 2025 à décembre 2026.

**Application :** https://ghostline1313.github.io/decharges-senegal/

## Ce que montre l'application

- La liste des décharges, classée selon l'indicateur choisi, avec filtre par région et recherche.
- Un clic sur une décharge ouvre son tableau de bord : température du sol découpée sur la limite, gaz mesurés sur la décharge (la référence régionale, entre 15 et 30 km, est dans les exports), jours de feu, particules, température de l'air et pluie.
- La carte de la décharge suit l'élément choisi : pixels de température du sol, ou moyenne du gaz sélectionné, située entre le mois le plus faible et le plus fort de cette décharge. Un défilement mois par mois colore la décharge selon la valeur mesurée.
- Le tableau de bord de Mbeubeuss montre 39 passages GHGSat (2022 à 2024) et les 31 panaches de méthane publiés par Carbon Mapper (EMIT et Tanager-1), avec date, débit, image, courbe des débits et points d'origine de 2022. Couleurs, barre graduée et échelle à damier reprennent la présentation des cartes GHGSat. Ce bloc suit l'indicateur choisi : pour les autres gaz, et pour le méthane des 71 autres décharges (aucun panache publié au 26 décembre 2026 ; Mbeubeuss revérifié le 29), il affiche les mesures mensuelles Sentinel-5P.
- Chaque polluant a sa propre palette (`PAL_GAZ` dans `app.js`), sur la carte générale et dans le tableau de bord. Les couleurs vont de la plus faible à la plus forte valeur ; ce ne sont pas des seuils sanitaires.
- Sur la carte générale, une animation montre le NO₂, le CO ou l'indice d'aérosols (Sentinel-5P), ou les poussières et les PM2,5 près du sol (modèle CAMS), jour par jour sur les 30 derniers jours, découpé sur la frontière du Sénégal (Natural Earth, tracé simplifié). Les zones grises n'ont pas de mesure fiable.
- Les données de chaque site s'exportent en CSV, GeoJSON et PDF ; celles de tous les sites en CSV et GeoJSON.

## Contenu du dépôt

| Dossier | Rôle |
|---|---|
| `index.html`, `app.js`, `style.css` | L'application, sans étape de compilation |
| `data/decharges.json` | Sites, moyennes et séries mensuelles |
| `data/panaches.json`, `data/panaches/` | Panaches de méthane en niveaux de gris (0 = pas de mesure, sinon valeur = `base` + (code - 1) × `pas`). `emi*` et `tan*` : Carbon Mapper (https://data.carbonmapper.org), ppm·m, usage non commercial avec mention de la source, valeurs approchées relues sur les images en couleurs. `ghg2022*` : © GHGSat, Dogniaux et al. (https://doi.org/10.5281/zenodo.16641834), ppb, licence CC BY-NC-SA 4.0, conservée pour ces fichiers dérivés. `ghg2023*` et `ghg2024*` : Lama et al., SRON (https://doi.org/10.5281/zenodo.22856924), ppb, licence CC BY 4.0. Fichiers GHGSat reprojetés et réunis par passage avec `outils/panaches_ghgsat.py` |
| `data/cartes/`, `data/senegal.json` | Cartes quotidiennes de NO₂, CO et aérosols (PNG en niveaux de gris, valeur = base + (code - 1) × pas, voir `index.json`) et frontière du pays |
| `data/pixels/` | Pixels Landsat de 30 m découpés, un fichier par site |
| `gee/carte_decharges.js` | Script Earth Engine interactif, un bilan par décharge |
| `gee/calcul_donnees.js` | Calcul Earth Engine qui produit les données de l'application |
| `outils/` | Liste des sites et assemblage des données |

## Mettre à jour

1. Modifier `outils/sites.json`, par exemple pour ajouter un `contour` (`[[lon, lat], ...]`), et reporter le changement en tête de `gee/calcul_donnees.js`.
2. Lancer `gee/calcul_donnees.js` dans Earth Engine et réunir les morceaux affichés dans la console (`ZQ|clé|numéro|total|texte|`) dans un fichier `atmosphere.json`.
3. Lancer `python outils/construire_donnees.py atmosphere.json outils/sites.json` (nécessite `numpy scipy pyproj shapely`).

Le calcul complet consomme une part importante du quota mensuel gratuit d'Earth Engine.

Essai en local : `python -m http.server`, puis http://localhost:8000.

Les passages récents des gaz autres que le méthane (`data/s5p.json`) viennent de Microsoft Planetary Computer. `outils/maj_s5p.py` les calcule, `outils/cartes_gaz.py` dessine les cartes de l'animation, et `.github/workflows/s5p.yml` le lance chaque jour.

Le bloc « Air mesuré au sol » de Mbeubeuss (`data/air_mbeubeuss.json`) réunit les PM2,5 horaires d'un capteur AirGradient de kaikai.dev à Keur Massar et d'un capteur témoin à Tiaroye (licence CC BY-SA 4.0), et la direction du vent d'Open-Meteo. `outils/air_mbeubeuss.py` les ajoute chaque jour ; l'historique vient du service de la carte AirGradient, non documenté, qui peut changer sans préavis.

Les poussières et les PM2,5 de l'animation (`data/cartes/modele.json`) sont des moyennes journalières du modèle mondial CAMS, maille de 0,4°, lues par `outils/cartes_cams.py` sur l'API gratuite d'Open-Meteo (usage non commercial, licence CC BY 4.0).

Les feux affichés dans l'animation (`data/feux.json`) viennent de NASA FIRMS (VIIRS sur Suomi NPP, NOAA-20 et NOAA-21, détections de faible confiance exclues). `outils/feux.py` les lit chaque jour. Avec une clé gratuite (https://firms.modaps.eosdis.nasa.gov/api/map_key/) enregistrée dans le secret GitHub `FIRMS_KEY`, il remonte sur 30 jours ; sans clé, il part des 7 derniers jours et accumule. Les jours de feu de chaque décharge restent ceux du calcul Earth Engine.

## Limites

- GHGSat : quand un passage montre deux panaches, débits et incertitudes sont additionnés (sauf si la source donne déjà le total). La direction est calculée de la source au centre de masse du panache. L'équivalent CO₂ annuel suppose un débit constant (PRG à 100 ans de 27, GIEC AR6, méthane non fossile) : c'est un ordre de grandeur.
- Poussières CAMS : en décembre 2026, le modèle donnait chaque jour dans le Ferlo (vers 15° N, 14,6° O) une moyenne d'environ 1 200 µg/m³, au moins deux fois plus que les zones voisines, alors que l'indice d'aérosols Sentinel-5P y était identique. À considérer comme un défaut probable du modèle ; les PM2,5 en sont aussi affectées.
- 29 sites ont un contour réel : 25 numérisés sur image haute résolution, Sindia (tracée sur Sentinel-2, 10 m), Thiès Ouest, Dahra et Gamadji Saré (OpenStreetMap). La source de chaque contour est dans `outils/sites.json`. Les 43 autres sont des points GPS représentés par un disque de 150 m, faute de limite nette sur l'image.
- Un pixel Sentinel-5P mesure environ 5,5 km : les valeurs de gaz incluent le voisinage de la décharge et ne prouvent pas l'origine d'un écart.
- PM2,5, PM10 et météo viennent de modèles régionaux.
- Les deux points de Sindia (n° 2 et 3), situés dans la même décharge, sont réunis sous le n° 2. Le n° 3 n'est pas réattribué.
- Mbeubeuss : le contour (94 ha) comprend depuis le 29 décembre 2026 la plateforme de latérite au sud-ouest, et s'arrête au début de la route d'accès. Température et feux ont été recalculés sur ce contour.
- Pour les sites à contour réel (hors Bakhya et Mbeubeuss, déjà calculés ainsi), la température et les feux ont été recalculés sur le contour. Les gaz restent ceux du calcul initial, car le pixel de 5,5 km couvre déjà tout le site.
- Goudiry garde son disque : les déchets y forment plusieurs petits tas dispersés dans la carrière, sans limite nette.
- À Thioffack, la décharge borde l'eau : les pixels de rive mêlent eau et déchets, ce qui abaisse la température moyenne.
- Sous 1 ha, la température est peu précise : le capteur thermique de Landsat mesure à 100 m, même si les pixels sont livrés à 30 m.

## Sources

Copernicus Sentinel-5P, USGS/NASA Landsat 8 et 9, NASA LANCE VIIRS, ECMWF CAMS et ERA5-Land, via Google Earth Engine. Positions des sites : SONAGED. Contours de Thiès Ouest, Dahra et Gamadji Saré : © contributeurs OpenStreetMap, licence ODbL. Fond de carte : Esri et OpenStreetMap. Carte : Leaflet (licence BSD).
