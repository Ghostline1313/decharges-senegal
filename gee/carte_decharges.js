// ============================================================================
// 72 DÉCHARGES DU SÉNÉGAL : ÉTAT ATMOSPHÉRIQUE SUR LA DÉCHARGE SEULE (GEE)
// Source des sites : couche SONAGED Decharge_SN2026 (coordonnées UTM 28N)
// Choisir une décharge dans la liste en haut de la carte pour lancer son bilan
// (compter une à deux minutes par site).
// ============================================================================
// [région, département, commune, nom, X UTM 28N, Y UTM 28N]
var SITES = [
  ["Thiès","Tivaouane","Tivaouane","Sortie vers Pire",307746,1655441],
  ["Thiès","Mbour","Sindia","Sortie vers Dakar (RN1)",284700,1602426],
  ["Thiès","Mbour","Sindia","Sortie vers Dakar (RN1)",284877,1602491],
  ["Thiès","Thies","Thies Ouest","Sortie vers Sindia",290126,1632426],
  ["Thiès","Tivaouane","Mekhe","Sortie vers Louga",323217,1671219],
  ["Thiès","Tivaouane","Darou Khoudoss","Darou Lindiane",295965,1673239],
  ["Thiès","Mbour","Thiadiaye","ROUTE FISSEL EN FACE LYCEE",317299,1595987],
  ["Thiès","Mbour","Thiadiaye","Deuxième site",316337,1594085],
  ["Thiès","Mbour","Popenguine","Sans nom",272832,1611400],
  ["Thiès","Tivaouane","Cherif Lo","SUR LA ROUTE A L’INTERIEUR",302291,1649683],
  ["Thiès","Mbour","Sindia","Sans nom",278681,1602493],
  ["Louga","Linguere","Dahra","Derrière le château d'eau",449525,1697160],
  ["Louga","Kebemer","Darou Mousty","SITE 1",386754,1664167],
  ["Louga","Kebemer","Darou Mousty","SITE2",388512,1664288],
  ["Louga","Kebemer","Sagatta Gueth","Sortie vers Touba",375082,1688878],
  ["Louga","Kebemer","Kebemer","Derrière Cimetière",346035,1700010],
  ["Louga","Louga","Coki","SITE 1 PRES DES MAISONS",393906,1714672],
  ["Louga","Louga","Coki","SITE2 SUR LA ROUTE",394979,1714925],
  ["Louga","Kebemer","Ngourane Ouolof","PRES DE LA ROUTE",356758,1710913],
  ["Louga","Kebemer","Ngourane Ouolof","CVD",357542,1711621],
  ["Louga","Linguere","Linguere","SUR LA ROUTE",489453,1701671],
  ["Louga","Linguere","Linguere","DERRIER LES EAUX ET FORETS",488725,1701259],
  ["Louga","Linguere","Linguere","SITE 3 MEME CHEMIN DERRIER EAUX ET FORETS",488921,1701602],
  ["Louga","Louga","Nguidile","Sortis lompoule",365317,1729623],
  ["Louga","Louga","Louga","CET SERAS",370455,1725509],
  ["Diourbel","Mbacke","Touba Mosquee","BAKHYA",409147,1645355],
  ["Diourbel","Diourbel","Tocky Gare","SUR LA ROUTE",370439,1617173],
  ["Diourbel","Bambey","Ngogom","Sans nom",343595,1626882],
  ["Kaolack","Nioro Du Rip","Nioro Du Rip","Sortie vers Paoskoto",415546,1521594],
  ["Kaolack","Guinguineo","Gagnick","Décharge de Guinguinéo",396040,1576404],
  ["Kaolack","Nioro Du Rip","Wack Ngouna","carrière",385608,1521492],
  ["Kaolack","Nioro Du Rip","Keur Mandongo","CEVT",385449,1529113],
  ["Kaolack","Nioro Du Rip","Keur Mandongo","CET",385448,1529061],
  ["Kaolack","Nioro Du Rip","Keur Mandongo","DECHARGE",385528,1529072],
  ["Kaolack","Nioro Du Rip","Porokhane","Décharge sur carrière",409386,1511816],
  ["Kaffrine","Birkilane","Keur Mboucki","Pres du lycée",420613,1561649],
  ["Kaolack","Guinguineo","Ngathie Naoude","Sans nom",403996,1562536],
  ["Kaolack","Guinguineo","Mbadakhoune","Thioffack",386678,1568273],
  ["Fatick","Fatick","Mbelacadiao","Décharge de Fatick",348474,1576953],
  ["Fatick","Gossas","Ouadiour","GOSSAS délibération sur 2ha sur carrière",384998,1600007],
  ["Fatick","Foundiougne","Passy","Décharge avec incinérateur et clôturée",364140,1545651],
  ["Fatick","Foundiougne","Diossong","Décharge Sokone",351644,1536203],
  ["Fatick","Foundiougne","Toubacouta","Décharge de Karang avec délibération",346707,1506530],
  ["Fatick","Foundiougne","Foundiougne","Décharge cite Benoit HLM",342629,1561542],
  ["Kaffrine","Malem Hodar","Malem Hoddar","Décharge clôturée",468897,1559229],
  ["Kaffrine","Kaffrine","Kaffrine","Décharge de Kaffrine",442887,1560888],
  ["Kaffrine","Koungheul","Koungheul","Décharge sortie vers Tamba",522455,1544867],
  ["Saint-Louis","Saint-Louis","Gandon","GANDON",346828,1763879],
  ["Saint-Louis","Podor","Fanaye","RD TOLL",482502,1818738],
  ["Saint-Louis","Dagana","Dagana","Dagana",447311,1826004],
  ["Saint-Louis","Dagana","Diama","ROSS BETHIO",377165,1800336],
  ["Saint-Louis","Dagana","Diama","Sans nom",377963,1798384],
  ["Saint-Louis","Dagana","Diama","Sans nom",377950,1798586],
  ["Saint-Louis","Dagana","Diama","Décharge principale",376935,1798984],
  ["Saint-Louis","Podor","Guede Village","Sortie vers aérodrome",503399,1843568],
  ["Saint-Louis","Podor","Gamadji Sare","Ndioum",535120,1824777],
  ["Matam","Matam","Matam","Décharge MATAM",685675,1733738],
  ["Matam","Matam","Agnam Civol","SITE 1",643001,1769685],
  ["Matam","Matam","Agnam Civol","SITE 2",643695,1766932],
  ["Matam","Matam","Ogo","Sans nom",679091,1724054],
  ["Tambacounda","Bakel","Bakel","Sortie vers Ouarassogui",770675,1646883],
  ["Tambacounda","Tambacounda","Netteboulou","Décharge Tamba",644133,1517653],
  ["Tambacounda","Bakel","Kidira","Décharge clôturée",797975,1599228],
  ["Tambacounda","Goudiry","Goudiry","Décharge sur carrière",744507,1569432],
  ["Tambacounda","Tambacounda","Sinthiou Maleme","Décharge loin de la route",615595,1528211],
  ["Tambacounda","Tambacounda","Koussanar","Sur la route de makka koulibanta",597616,1531525],
  ["Tambacounda","Koumpentoum","Maleme Niani","Derrière le village sur carrière",577152,1541877],
  ["Tambacounda","Koumpentoum","Koumpentoum","Décharge Koumpentoum",546590,1544088],
  ["Kédougou","Kedougou","Kedougou","Décharge de Kédoudou",808324,1392340],
  ["Ziguinchor","Ziguinchor","Enampore","MAMATORO",355863,1387727],
  ["Ziguinchor","Oussouye","Djembering","DIEMBERING",308925,1374908],
  ["Ziguinchor","Bignona","Tenghory","BIGNONA",366127,1417955],
  ["Dakar","Gudiawaye","Malika","Mbeubeuss",250752,1637719]
];
// Contours réels numérisés sur image haute résolution (indice du site : contour)
var CONTOURS = {
  0: [[-16.788196,14.968381],[-16.787867,14.968698],[-16.787539,14.96866],[-16.787447,14.968381],[-16.787447,14.967873],[-16.787473,14.967429],[-16.787736,14.967175],[-16.787447,14.966921],[-16.787408,14.966477],[-16.787605,14.965906],[-16.787933,14.965715],[-16.788196,14.965906],[-16.788327,14.966286],[-16.788656,14.966223],[-16.788984,14.966121],[-16.789378,14.966248],[-16.789615,14.96654],[-16.789575,14.966985],[-16.789313,14.967175],[-16.789076,14.967175],[-16.78905,14.967365],[-16.789247,14.967619],[-16.789181,14.967873],[-16.788787,14.968],[-16.788524,14.968127]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  5: [[-16.899155,15.128195],[-16.89863,15.12822],[-16.898695,15.127941],[-16.8988,15.127561],[-16.898892,15.127244],[-16.899155,15.12718],[-16.89951,15.12718],[-16.899681,15.127307],[-16.899615,15.127408],[-16.899352,15.127561],[-16.899195,15.127814]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  15: [[-16.434457,15.372995],[-16.434168,15.372957],[-16.434063,15.372742],[-16.43384,15.372717],[-16.433866,15.372235],[-16.434037,15.372172],[-16.434326,15.37221],[-16.434588,15.372172],[-16.434917,15.372362],[-16.434786,15.372615],[-16.434654,15.372843]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  16: [[-15.989251,15.507665],[-15.988962,15.507766],[-15.988699,15.507665],[-15.988607,15.507412],[-15.988739,15.507133],[-15.989028,15.507095],[-15.98929,15.507222],[-15.989422,15.507475]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  18: [[-16.335759,15.471995],[-16.335431,15.471893],[-16.334971,15.471868],[-16.334643,15.471742],[-16.334537,15.471488],[-16.334643,15.471108],[-16.334905,15.471172],[-16.335234,15.471298],[-16.335628,15.471172],[-16.335759,15.471362],[-16.335759,15.471678]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  24: [[-16.20887,15.604847],[-16.20841,15.604784],[-16.208016,15.604784],[-16.207688,15.604531],[-16.207622,15.604088],[-16.207228,15.603898],[-16.206965,15.603708],[-16.207359,15.60362],[-16.207556,15.603329],[-16.207754,15.603114],[-16.208082,15.603076],[-16.20841,15.603114],[-16.208936,15.603114],[-16.209264,15.603266],[-16.209291,15.603645],[-16.209133,15.603898],[-16.209225,15.604215],[-16.20887,15.604215]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  26: [[-16.204344,14.62493],[-16.203884,14.625311],[-16.203358,14.625502],[-16.202964,14.625565],[-16.202728,14.625374],[-16.202767,14.624993],[-16.202938,14.624612],[-16.20303,14.62423],[-16.203095,14.623785],[-16.203161,14.623633],[-16.203555,14.623913],[-16.203949,14.624294],[-16.204212,14.624612]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  27: [[-16.452609,14.712368],[-16.452083,14.712432],[-16.451361,14.71247],[-16.451321,14.711987],[-16.451426,14.711606],[-16.4514,14.711161],[-16.451689,14.710869],[-16.452215,14.710869],[-16.452714,14.710907],[-16.452714,14.711606],[-16.452674,14.711987]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  39: [[-16.069577,14.471998],[-16.069052,14.471998],[-16.068658,14.471705],[-16.068198,14.471425],[-16.067738,14.471234],[-16.06741,14.470853],[-16.067239,14.470471],[-16.067278,14.47009],[-16.06741,14.469772],[-16.067673,14.469772],[-16.067935,14.47009],[-16.068264,14.470471],[-16.068421,14.47098],[-16.068789,14.471234],[-16.069249,14.471616],[-16.069577,14.471807]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  40: [[-16.258657,13.978587],[-16.257764,13.978587],[-16.257737,13.977134],[-16.258631,13.977121]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  45: [[-15.530916,14.118566],[-15.530457,14.118668],[-15.529997,14.118732],[-15.529537,14.118796],[-15.529274,14.118732],[-15.52888,14.118668],[-15.528486,14.118732],[-15.528092,14.118796],[-15.52779,14.118668],[-15.527763,14.118222],[-15.527895,14.11784],[-15.528263,14.117623],[-15.528617,14.117458],[-15.529011,14.117394],[-15.529406,14.11733],[-15.5298,14.117267],[-15.530062,14.117203],[-15.530259,14.117458],[-15.530719,14.117458],[-15.530916,14.117776],[-15.530982,14.118159]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  47: [[-16.432076,15.951248],[-16.432024,15.951601],[-16.431419,15.951728],[-16.430631,15.951627],[-16.430106,15.951323],[-16.430027,15.950944],[-16.429711,15.950566],[-16.429501,15.949934],[-16.429554,15.949302],[-16.429396,15.948671],[-16.429501,15.948039],[-16.430106,15.947534],[-16.430894,15.947029],[-16.431682,15.947155],[-16.432339,15.947534],[-16.432733,15.948166],[-16.432339,15.94862],[-16.431945,15.948873],[-16.43247,15.949176],[-16.432549,15.949681],[-16.431945,15.949883],[-16.431603,15.950313],[-16.431761,15.950566],[-16.432076,15.950818]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  49: [[-15.494442,16.515253],[-15.494113,16.515504],[-15.493719,16.515567],[-15.493259,16.515504],[-15.493062,16.51529],[-15.492905,16.515064],[-15.492865,16.514686],[-15.492905,16.514308],[-15.492997,16.513955],[-15.493588,16.513955],[-15.494245,16.513955],[-15.494507,16.514056],[-15.494376,16.514434],[-15.494481,16.514812]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  53: [[-16.151391,16.269512],[-16.151036,16.269575],[-16.150707,16.269386],[-16.150681,16.269008],[-16.150904,16.268693],[-16.150944,16.268478],[-16.150773,16.268377],[-16.150773,16.267999],[-16.15097,16.267848],[-16.151299,16.267898],[-16.151561,16.267684],[-16.151824,16.267873],[-16.15189,16.268251],[-16.151995,16.26844],[-16.151627,16.26863],[-16.15143,16.268819],[-16.151522,16.269134]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  56: [[-13.267431,15.675517],[-13.267102,15.675416],[-13.266708,15.675391],[-13.266183,15.675327],[-13.26592,15.675075],[-13.266117,15.674569],[-13.26638,15.674316],[-13.266774,15.674252],[-13.267102,15.674442],[-13.267431,15.674885],[-13.267562,15.675201]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  58: [[-13.657404,15.977872],[-13.657049,15.978049],[-13.656721,15.978074],[-13.656432,15.977961],[-13.656563,15.977708],[-13.65659,15.977392],[-13.656918,15.977165],[-13.657115,15.977241],[-13.657181,15.977519],[-13.657378,15.977645]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  60: [[-12.485332,14.88323],[-12.485069,14.883421],[-12.484806,14.883294],[-12.484543,14.883256],[-12.484281,14.88304],[-12.483952,14.882697],[-12.484281,14.882697],[-12.484675,14.882748],[-12.485069,14.882786],[-12.485397,14.882786],[-12.485463,14.882976],[-12.485332,14.883078]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  62: [[-12.237514,14.449879],[-12.237278,14.449942],[-12.237186,14.449688],[-12.237028,14.449561],[-12.236989,14.449306],[-12.237186,14.449204],[-12.237514,14.449306],[-12.23758,14.449586]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  69: [[-16.32719,12.550424],[-16.326428,12.550488],[-16.326297,12.550296],[-16.326297,12.549398],[-16.326494,12.549168],[-16.326954,12.549206],[-16.327111,12.549527],[-16.32719,12.549911],[-16.327348,12.550104]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  70: [[-16.758207,12.432135],[-16.757853,12.432225],[-16.75759,12.43216],[-16.757367,12.432032],[-16.757196,12.431968],[-16.757262,12.431776],[-16.757459,12.431583],[-16.757367,12.431327],[-16.75759,12.431237],[-16.757984,12.431224],[-16.758247,12.431288],[-16.758116,12.431519],[-16.758247,12.43184]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  37: [[-16.048494,14.186786],[-16.048074,14.186829],[-16.047632,14.186764],[-16.047466,14.186496],[-16.047466,14.185961],[-16.04708,14.185821],[-16.046881,14.185639],[-16.046837,14.185157],[-16.046726,14.184836],[-16.046859,14.1846],[-16.047025,14.184536],[-16.04708,14.184193],[-16.047356,14.183711],[-16.047522,14.183389],[-16.047765,14.183496],[-16.047853,14.183711],[-16.048405,14.183786],[-16.049013,14.183818],[-16.049179,14.184086],[-16.04951,14.184246],[-16.049731,14.184568],[-16.049565,14.184836],[-16.049344,14.185136],[-16.048737,14.185371],[-16.048461,14.185639],[-16.048538,14.186121]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  68: [[-12.162834,12.580429],[-12.163405,12.57964],[-12.163077,12.579339],[-12.162702,12.579044],[-12.162256,12.579352],[-12.16221,12.579672],[-12.16217,12.579865],[-12.16242,12.580185],[-12.162584,12.580429]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  61: [[-13.666372,13.725226],[-13.666208,13.725143],[-13.666208,13.724951],[-13.665814,13.724951],[-13.665715,13.724728],[-13.665768,13.724472],[-13.665683,13.724185],[-13.665814,13.723834],[-13.666077,13.723483],[-13.666372,13.723387],[-13.666635,13.723355],[-13.666898,13.723228],[-13.667226,13.723196],[-13.667555,13.723291],[-13.667785,13.723068],[-13.668212,13.722877],[-13.668606,13.722813],[-13.669,13.722698],[-13.669328,13.722749],[-13.669328,13.72294],[-13.669,13.723068],[-13.668606,13.723291],[-13.668212,13.723387],[-13.667949,13.723579],[-13.667883,13.723898],[-13.66762,13.724153],[-13.667555,13.724409],[-13.667292,13.7246],[-13.666964,13.724504],[-13.666766,13.724792],[-13.666569,13.725015]], // Tracé sur image haute résolution, contrôlé sur Sentinel-2 (oct.-déc. 2026)
  1: [[-16.997991,14.488312],[-16.996829,14.48841],[-16.996278,14.488495],[-16.995813,14.488446],[-16.995727,14.487921],[-16.995483,14.487615],[-16.995397,14.487187],[-16.99536,14.486759],[-16.99514,14.48627],[-16.995299,14.486026],[-16.995788,14.485696],[-16.995874,14.485329],[-16.996462,14.485207],[-16.997196,14.485182],[-16.997624,14.485207],[-16.998175,14.485414],[-16.998297,14.485842],[-16.998542,14.486148],[-16.998542,14.486759],[-16.998297,14.487248],[-16.997991,14.487493],[-16.998175,14.48786]], // Tracé sur Sentinel-2 (oct.-déc. 2026)
  3: [[-16.950351,14.758727],[-16.95132,14.756566],[-16.950526,14.756322],[-16.949732,14.756657],[-16.9496,14.756968],[-16.949112,14.757095],[-16.948635,14.756958],[-16.948576,14.756815],[-16.947948,14.756561],[-16.947937,14.75675],[-16.948168,14.756948],[-16.94827,14.757363],[-16.948117,14.757702],[-16.948305,14.758296],[-16.948938,14.75854],[-16.949327,14.758551],[-16.949276,14.758421],[-16.949761,14.75832],[-16.949874,14.758735]], // OpenStreetMap, way 1419356442
  11: [[-15.471247,15.351839],[-15.471379,15.351615],[-15.471524,15.35063],[-15.47113,15.35055],[-15.470938,15.350376],[-15.470671,15.350121],[-15.470658,15.350153],[-15.470654,15.350278],[-15.470307,15.350381],[-15.470134,15.350364],[-15.469974,15.350346],[-15.469889,15.350475],[-15.469333,15.350466],[-15.469293,15.350222],[-15.469254,15.350201],[-15.469133,15.350325],[-15.468951,15.350282],[-15.468649,15.350128],[-15.468457,15.350724],[-15.468126,15.351058],[-15.468404,15.352156],[-15.468756,15.352224],[-15.469329,15.352361],[-15.469707,15.352271],[-15.470409,15.352156],[-15.470712,15.35207],[-15.470801,15.352136],[-15.47098,15.352048]], // OpenStreetMap, way 305699374
  55: [[-14.671453,16.504832],[-14.671482,16.503737],[-14.670565,16.503814],[-14.670052,16.503859],[-14.669137,16.503937],[-14.669131,16.50488],[-14.670272,16.504858],[-14.671044,16.504854]], // OpenStreetMap, way 335907998
  25: [[-15.847796,14.887296],[-15.847152,14.886861],[-15.846294,14.887856],[-15.845007,14.887815],[-15.84447,14.887275],[-15.843183,14.887027],[-15.842968,14.886301],[-15.84329,14.885575],[-15.843462,14.884745],[-15.843183,14.884227],[-15.843397,14.883397],[-15.843462,14.882464],[-15.843612,14.881738],[-15.843793,14.881082],[-15.844712,14.880397],[-15.845895,14.880371],[-15.847077,14.880549],[-15.849179,14.880397],[-15.849298,14.880464],[-15.850371,14.880506],[-15.851229,14.880319],[-15.85241,14.880506],[-15.85359,14.880381],[-15.854555,14.880672],[-15.855012,14.881209],[-15.854697,14.882225],[-15.854907,14.882936],[-15.855616,14.883494],[-15.855414,14.884123],[-15.85359,14.884579],[-15.851229,14.884787],[-15.850371,14.885575],[-15.849298,14.886197],[-15.848654,14.886985]],
  72: [[-17.315339,14.806788],[-17.314481,14.806954],[-17.313837,14.805958],[-17.313193,14.806249],[-17.311691,14.806456],[-17.310618,14.806871],[-17.309116,14.806788],[-17.308043,14.806996],[-17.307185,14.806456],[-17.306842,14.805626],[-17.307185,14.804589],[-17.307957,14.803967],[-17.308043,14.803137],[-17.308687,14.802307],[-17.30976,14.801685],[-17.310618,14.800855],[-17.311477,14.80044],[-17.312764,14.800647],[-17.313837,14.800232],[-17.31491,14.799817],[-17.315768,14.79961],[-17.316412,14.799403],[-17.3164,14.79907],[-17.31711,14.79837],[-17.31761,14.79761],[-17.31797,14.79702],[-17.32012,14.79707],[-17.32016,14.79745],[-17.32063,14.79793],[-17.32105,14.79882],[-17.32146,14.79934],[-17.32154,14.8002],[-17.32146,14.80107],[-17.32096,14.80194],[-17.3203,14.80212],[-17.3196,14.80217],[-17.31933,14.8021],[-17.319201,14.803137],[-17.318343,14.803967],[-17.317914,14.804506],[-17.316626,14.805004],[-17.315768,14.805834]]
};

// Doublons (indice du site absorbé : indice conservé)
var FUSION = {2: 1};
var dechargesRaw = SITES.map(function(s, i) {
  return {id: i + 1, region: s[0], dept: s[1], commune: s[2],
    nom: (i < 9 ? '0' : '') + (i + 1) + ' - ' + s[2] + ' - ' + s[3],
    x_utm: s[4], y_utm: s[5], crs: 'EPSG:32628', contour: CONTOURS[i] || null};
}).filter(function(d) { return !((d.id - 1) in FUSION); });

var DATE_DEBUT = '2025-01-01';
var DATE_FIN   = '2026-12-26';   // borne exclue
var R_FOND_INT = 15000;          // anneau de fond régional : 15 à 30 km
var R_FOND_EXT = 30000;

// ---------------------------------------------------------------------------
// 1. DÉLIMITATION
// ---------------------------------------------------------------------------
var decharges = ee.FeatureCollection(dechargesRaw.map(function(d) {
  var pt = ee.Geometry.Point([d.x_utm, d.y_utm], d.crs).transform('EPSG:4326', 1);
  var g = d.contour ? ee.Geometry.Polygon([d.contour]) : pt.buffer(150);
  return ee.Feature(g, {
    id: d.id, region: d.region, dept: d.dept, commune: d.commune, nom: d.nom,
    x_utm: d.x_utm, y_utm: d.y_utm,
    contour_reel: d.contour ? 1 : 0,
    surface_ha: g.area(1).divide(1e4),
    perimetre_m: g.perimeter(1)
  });
}));
// Masque terre : évite de mélanger océan et continent sur la côte
var terre = ee.ImageCollection('ESA/WorldCover/v200')
  .filterBounds(ee.Geometry.Rectangle([-18, 12, -11, 17])).mosaic().neq(80).unmask(0);

// ---------------------------------------------------------------------------
// 2. OUTILS
// ---------------------------------------------------------------------------
var debut = ee.Date(DATE_DEBUT), fin = ee.Date(DATE_FIN);
var nMois = fin.difference(debut, 'month').ceil();
var mois = ee.List.sequence(0, nMois.subtract(1)).map(function(i) {
  return debut.advance(i, 'month');
});

// Moyenne mensuelle robuste : un mois sans image donne null, pas une erreur
function moyMois(col, bandes, d) {
  d = ee.Date(d);
  var vide = ee.Image.constant(bandes.map(function() { return 0; }))
    .rename(bandes).toDouble().updateMask(0);
  return col.filterDate(d, d.advance(1, 'month'))
    .map(function(i) { return i.toDouble(); })
    .merge(ee.ImageCollection([vide])).mean();
}
function reduire(img, geom, echelle) {
  return img.reduceRegion({reducer: ee.Reducer.mean(), geometry: geom,
    scale: echelle, maxPixels: 1e9, tileScale: 4});
}

// ---------------------------------------------------------------------------
// 3. SENTINEL-5P : 7 paramètres (f = facteur d'affichage)
// ---------------------------------------------------------------------------
var P = 'COPERNICUS/S5P/OFFL/L3_';
var gaz = [
  {id: 'CH4',  col: P + 'CH4',    b: 'CH4_column_volume_mixing_ratio_dry_air', f: 1,    u: 'ppb'},
  {id: 'CO',   col: P + 'CO',     b: 'CO_column_number_density',               f: 1e3,  u: 'mmol/m²'},
  {id: 'NO2',  col: P + 'NO2',    b: 'tropospheric_NO2_column_number_density', f: 1e6,  u: 'µmol/m²', nuage: 'cloud_fraction'},
  {id: 'SO2',  col: P + 'SO2',    b: 'SO2_column_number_density',              f: 1e6,  u: 'µmol/m²', nuage: 'cloud_fraction'},
  {id: 'HCHO', col: P + 'HCHO',   b: 'tropospheric_HCHO_column_number_density', f: 1e6, u: 'µmol/m²', nuage: 'cloud_fraction'},
  {id: 'O3',   col: P + 'O3',     b: 'O3_column_number_density',               f: 1e3,  u: 'mmol/m²'},
  {id: 'AER',  col: P + 'AER_AI', b: 'absorbing_aerosol_index',                f: 1,    u: 'indice'}
];
function colGaz(g) {
  return ee.ImageCollection(g.col).filterDate(debut, fin).map(function(i) {
    var v = i.select([g.b], [g.id]).multiply(g.f);
    if (g.nuage) v = v.updateMask(i.select(g.nuage).lt(0.3));
    return v.copyProperties(i, ['system:time_start']);
  });
}
// Série mensuelle : zone locale, fond régional, écart
function serieGaz(g, geom) {
  var c = ee.Geometry(geom).centroid(1);
  var local = ee.Geometry(geom); // pixels qui recouvrent la décharge
  var fond = c.buffer(R_FOND_EXT).difference(c.buffer(R_FOND_INT), 10);
  var col = colGaz(g).filterBounds(c);
  return ee.FeatureCollection(mois.map(function(d) {
    var im = moyMois(col, [g.id], d).updateMask(terre);
    var a = reduire(im, local, 1113.2).get(g.id);
    var b = reduire(im, fond, 1113.2).get(g.id);
    return ee.Feature(null, {gaz: g.id, unite: g.u, mois: ee.Date(d).format('YYYY-MM'),
      'system:time_start': ee.Date(d).millis(), local: a, fond: b})
      .set('ok', ee.List([a, b]).removeAll([null]).size());
  })).filter(ee.Filter.eq('ok', 2)).map(function(f) {
    return f.set('ecart', f.getNumber('local').subtract(f.getNumber('fond')));
  });
}
// Bilan : moyennes, écart et intervalle à 95 % sur les écarts mensuels
function bilan(fc) {
  var n = fc.size();
  var sd = ee.Number(fc.aggregate_sample_sd('ecart'));
  var m = ee.Number(fc.aggregate_mean('ecart'));
  return ee.Dictionary({n: n, local: fc.aggregate_mean('local'), fond: fc.aggregate_mean('fond'),
    ecart: m, ic95: sd.divide(n.sqrt()).multiply(2.07)}); // t(0,975) pour ~23 ddl
}

// ---------------------------------------------------------------------------
// 4. PARTICULES : AOD MAIAC 1 km + PM2,5 / PM10 du modèle CAMS (~44 km)
// ---------------------------------------------------------------------------
var aod = ee.ImageCollection('MODIS/061/MCD19A2_GRANULES').filterDate(debut, fin)
  .map(function(i) {
    var ok = i.select('AOD_QA').rightShift(8).bitwiseAnd(15).eq(0); // meilleure qualité
    return i.select(['Optical_Depth_055'], ['AOD']).multiply(0.001).updateMask(ok)
      .copyProperties(i, ['system:time_start']);
  });
var cams = ee.ImageCollection('ECMWF/CAMS/NRT').filterDate(debut, fin)
  .filter(ee.Filter.eq('model_initialization_hour', 0))
  .filter(ee.Filter.inList('model_forecast_hour', [3, 9, 15, 21]))
  .select(['particulate_matter_d_less_than_25_um_surface',
           'particulate_matter_d_less_than_10_um_surface'], ['PM25', 'PM10'])
  .map(function(i) { return i.multiply(1e9).copyProperties(i, ['system:time_start']); });

// ---------------------------------------------------------------------------
// 5. MÉTÉO : ERA5-Land journalier
// ---------------------------------------------------------------------------
var BM = ['temperature_2m', 'dewpoint_temperature_2m', 'u_component_of_wind_10m',
          'v_component_of_wind_10m', 'total_precipitation_sum'];
var NM = ['T', 'Td', 'u', 'v', 'pluie'];
var era = ee.ImageCollection('ECMWF/ERA5_LAND/DAILY_AGGR').filterDate(debut, fin).select(BM, NM);

function serieAir(geom) {
  var c = ee.Geometry(geom).centroid(1);
  return ee.FeatureCollection(mois.map(function(d) {
    d = ee.Date(d);
    var m = reduire(moyMois(era, NM, d), c.buffer(12000), 11132) /* 12 km : évite les pixels mer */;
    var p = reduire(moyMois(cams, ['PM25', 'PM10'], d), c, 44528);
    var a = reduire(moyMois(aod.filterBounds(c), ['AOD'], d), ee.Geometry(geom), 1000);
    return ee.Feature(null, m.combine(p).combine(a))
      .set({mois: d.format('YYYY-MM'), 'system:time_start': d.millis(),
            jours: era.filterDate(d, d.advance(1, 'month')).size()});
  })).filter(ee.Filter.notNull(['T', 'Td', 'u', 'v', 'pluie'])).map(function(f) {
    var T = f.getNumber('T').subtract(273.15), Td = f.getNumber('Td').subtract(273.15);
    var es = function(t) { return t.multiply(17.625).divide(t.add(243.04)).exp(); };
    var u = f.getNumber('u'), v = f.getNumber('v');
    return f.set({
      temp_C: T, humidite_pct: es(Td).divide(es(T)).multiply(100),
      vent_ms: u.hypot(v), // vent moyen vectoriel
      vent_deg: dirVent(u, v),
      pluie_mm: f.getNumber('pluie').multiply(1000).multiply(f.getNumber('jours'))
    });
  });
}
// Direction D'OÙ vient le vent (0 = nord, 90 = est)
function dirVent(u, v) {
  return ee.Number(v).atan2(ee.Number(u)).multiply(180 / Math.PI).add(180).mod(360);
}

// ---------------------------------------------------------------------------
// 6. THERMIQUE : Landsat 8/9, décharge comparée à ses abords (500 m à 2 km)
// ---------------------------------------------------------------------------
function lst(id, geom) {
  return ee.ImageCollection(id).filterDate(debut, fin).filterBounds(geom)
    .map(function(i) {
      var qa = i.select('QA_PIXEL');
      // bits 0 à 4 : hors image, nuage dilaté, cirrus, nuage, ombre
      var clair = qa.bitwiseAnd(31).eq(0).and(i.select('ST_QA').multiply(0.01).lt(5));
      return i.select('ST_B10').multiply(0.00341802).add(149).subtract(273.15)
        .rename('LST').updateMask(clair).copyProperties(i, ['system:time_start']);
    });
}
function colLst(geom) {
  return lst('LANDSAT/LC08/C02/T1_L2', geom).merge(lst('LANDSAT/LC09/C02/T1_L2', geom));
}
function serieLst(geom) {
  geom = ee.Geometry(geom);
  var abords = geom.buffer(2000, 5).difference(geom.buffer(500, 5), 5);
  var tot = geom.area(1).divide(900);
  return ee.FeatureCollection(colLst(geom).map(function(i) {
    i = ee.Image(i).updateMask(terre);
    var r = i.reduceRegion({reducer: ee.Reducer.mean().combine(ee.Reducer.count(), '', true),
      geometry: geom, scale: 30});
    return ee.Feature(null, {'system:time_start': i.get('system:time_start'),
      date: i.date().format('YYYY-MM-dd'),
      decharge: r.get('LST_mean'), couv: ee.Number(r.get('LST_count')).divide(tot),
      abords: reduire(i, abords, 30).get('LST')});
  })).filter(ee.Filter.gt('couv', 0.8)).filter(ee.Filter.notNull(['decharge', 'abords']))
    .map(function(f) {
      return f.set('ecart', f.getNumber('decharge').subtract(f.getNumber('abords')));
    }).sort('system:time_start');
}

// ---------------------------------------------------------------------------
// 7. COMBUSTION : foyers Sentinel-2 (20 m) et feux actifs VIIRS (375 m)
// ---------------------------------------------------------------------------
// INDICATIF : peut aussi réagir à des reflets (toits, bords de nuages). VIIRS est plus fiable.
// Pixel chaud : (B12 - B11) / B8A > 0,45 et B12 > 0,25 (réflectance TOA)
function foyers(geom) {
  return ee.ImageCollection('COPERNICUS/S2_HARMONIZED').filterDate(debut, fin)
    .filterBounds(geom).filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30))
    .map(function(i) {
      var r = i.select(['B12', 'B11', 'B8A']).divide(10000);
      var chaud = r.select('B12').subtract(r.select('B11')).divide(r.select('B8A')).gt(0.45)
        .and(r.select('B12').gt(0.25));
      return chaud.rename('chaud').set('jour', i.date().format('YYYY-MM-dd'))
        .copyProperties(i, ['system:time_start']);
    });
}
function serieFoyers(geom) {
  return ee.FeatureCollection(foyers(geom).map(function(i) {
    i = ee.Image(i);
    return ee.Feature(null, {jour: i.get('jour'), 'system:time_start': i.get('system:time_start'),
      px: i.reduceRegion({reducer: ee.Reducer.sum(), geometry: geom, scale: 20}).get('chaud')});
  })).filter(ee.Filter.notNull(['px'])).sort('px', false).distinct('jour');
}
function feuxViirs(geom) {
  var z = ee.Geometry(geom).buffer(375, 5);
  return ee.FeatureCollection(ee.ImageCollection('NASA/LANCE/SNPP_VIIRS/C2')
    .merge(ee.ImageCollection('NASA/LANCE/NOAA20_VIIRS/C2'))
    .filterDate(debut, fin).map(function(i) {
      return ee.Feature(null, {jour: i.date().format('YYYY-MM-dd'),
        frp: i.select('frp').reduceRegion({reducer: ee.Reducer.max(), geometry: z, scale: 375}).get('frp')});
    })).filter(ee.Filter.notNull(['frp']));
}

// ---------------------------------------------------------------------------
// 8. AFFICHAGE
// ---------------------------------------------------------------------------
var panneau = ui.Panel({style: {position: 'bottom-left', width: '430px', maxHeight: '420px', padding: '8px'}});
Map.add(panneau);
function ligne(t, gras) {
  var l = ui.Label(t, {margin: '2px 4px', fontSize: gras ? '14px' : '12px',
    fontWeight: gras ? 'bold' : 'normal'});
  panneau.add(l);
  return l;
}
function nb(x, d) { return x === null || x === undefined ? 'n.d.' : Number(x).toFixed(d); }
var ROSE = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

var courant = null;
var PAL_LST = ['313695', '74add1', 'fee090', 'f46d43', 'a50026'];
var legende = ui.Panel({style: {position: 'bottom-right', padding: '4px'}});
Map.add(legende);
function coucheSites() {
  Map.addLayer(decharges.style({color: 'ff0000', fillColor: 'ff000033', width: 3}), {}, 'Décharges (contour réel ou point)');
}
function analyser(nom) {
  panneau.clear();
  Map.layers().reset();
  var raw = dechargesRaw.filter(function(d) { return d.nom === nom; })[0];
  var geom = raw.contour ? ee.Geometry.Polygon([raw.contour]) :
    ee.Geometry.Point([raw.x_utm, raw.y_utm], raw.crs).transform('EPSG:4326', 1).buffer(150);
  var c = geom.centroid(1);
  var f = ee.Feature(geom, {surface_ha: geom.area(1).divide(1e4), perimetre_m: geom.perimeter(1)});
  Map.setOptions('SATELLITE');
  Map.centerObject(geom, raw.contour ? 16 : 17);
  courant = nom;
  legende.clear();

  // Couches
  gaz.forEach(function(g) {
    var im = colGaz(g).filterBounds(c).mean().clip(geom);
    var vis = {CH4: [1890, 1950], CO: [28, 42], NO2: [5, 30], SO2: [-50, 150],
               HCHO: [50, 200], O3: [115, 125], AER: [-0.5, 1.5]}[g.id];
    Map.addLayer(im, {min: vis[0], max: vis[1],
      palette: ['2b83ba', 'abdda4', 'ffffbf', 'fdae61', 'd7191c']}, 'S5P ' + g.id + ' (' + g.u + ')', false);
  });
  var foyersDec = foyers(geom).sum().selfMask().toFloat().clip(geom);
  Map.addLayer(foyersDec, {min: 1, max: 10,
    palette: ['ffff00', 'ff8800', 'ff0000']}, 'Foyers S2 indicatifs (nombre de dates)', false);
  var limite = ee.FeatureCollection([f]).style({color: 'ff0000', fillColor: '00000000', width: 3});
  Map.addLayer(limite, {}, 'Limite de la décharge');

  // Température du sol découpée sur la limite, couleurs calées sur le site (centiles 2 à 98)
  var lstDec = colLst(geom).mean().updateMask(terre).clip(geom);
  lstDec.reduceRegion({reducer: ee.Reducer.percentile([2, 98]), geometry: geom, scale: 30})
    .evaluate(function(r, e) {
      if (courant !== nom) return; // une autre décharge a été choisie entre-temps
      if (e || !r || r.LST_p2 === null) { legende.add(ui.Label('Température : ' + (e || 'aucune donnée'))); return; }
      var a = r.LST_p2, b = Math.max(r.LST_p98, r.LST_p2 + 0.5);
      Map.addLayer(lstDec, {min: a, max: b, palette: PAL_LST}, 'Température du sol découpée (°C)');
      Map.addLayer(limite, {}, 'Limite (au-dessus)');
      legende.add(ui.Label('Température moyenne du sol (°C)', {fontWeight: 'bold', margin: '2px 6px'}));
      legende.add(ui.Thumbnail({image: ee.Image.pixelLonLat().select(0),
        params: {bbox: [0, 0, 1, 0.1], dimensions: '200x14', format: 'png', min: 0, max: 1, palette: PAL_LST},
        style: {margin: '2px 6px', width: '200px', height: '14px'}}));
      legende.add(ui.Panel([ui.Label(nb(a, 1), {margin: '0 6px'}), ui.Label(nb(b, 1), {margin: '0 6px 0 136px'})],
        ui.Panel.Layout.flow('horizontal')));
      legende.add(ui.Label(raw.contour ? 'Découpe : contour réel' : 'Découpe : disque de 150 m (contour à numériser)',
        {fontSize: '11px', margin: '2px 6px'}));
    });

  ligne('Décharge ' + nom + ' — ' + DATE_DEBUT + ' au ' + DATE_FIN, true);
  var lSurf = ligne('Surface : calcul...');
  f.toDictionary(['surface_ha', 'perimetre_m']).evaluate(function(r, e) {
    lSurf.setValue(e ? 'Surface : ' + e : 'Surface ' + (raw.contour ? nb(r.surface_ha, 1) + ' ha ; périmètre ' + nb(r.perimetre_m, 0) + ' m' : 'non mesurée (point GPS, contour à numériser)'));
  });

  // Gaz et aérosols
  gaz.forEach(function(g) {
    var s = serieGaz(g, geom);
    print(ui.Chart.feature.byFeature(s, 'system:time_start', ['local', 'fond'])
      .setOptions({title: g.id + ' (' + g.u + ') : ' + nom + ' et référence régionale (15 à 30 km)',
        colors: ['d7191c', '2b83ba'], lineWidth: 2, pointSize: 3, vAxis: {title: g.u}}));
    var lg = ligne(g.id + ' : calcul...');
    bilan(s).evaluate(function(r, e) {
      var d = {CH4: 1, CO: 2, NO2: 2, SO2: 1, HCHO: 1, O3: 2, AER: 3}[g.id];
      lg.setValue(e ? g.id + ' : ' + e : g.id + ' : ' + nb(r.local, d) + ' ' + g.u + ' | fond ' + nb(r.fond, d) +
        ' | écart ' + nb(r.ecart, d) + ' ± ' + nb(r.ic95, d) + ' (' + r.n + ' mois)');
    });
  });

  var lT = ligne('LST : calcul...'), lV = ligne('Feux VIIRS : calcul...'), lS = ligne('Foyers S2 : calcul...');

  // Météo et particules
  var air = serieAir(geom);
  air.evaluate(function(r, e) {
    if (e) { ligne('Air/météo : ' + e); return; }
    ligne('Mois | T °C | HR % | vent m/s (de) | pluie mm | PM2,5 | PM10 | AOD', true);
    r.features.forEach(function(x) {
      var p = x.properties;
      ligne(p.mois + ' | ' + nb(p.temp_C, 1) + ' | ' + nb(p.humidite_pct, 0) + ' | ' + nb(p.vent_ms, 1) +
        ' (' + ROSE[Math.round(p.vent_deg / 45) % 8] + ') | ' + nb(p.pluie_mm, 0) + ' | ' +
        nb(p.PM25, 0) + ' | ' + nb(p.PM10, 0) + ' | ' + nb(p.AOD, 2));
    });
  });
  print(ui.Chart.feature.byFeature(air, 'system:time_start', ['PM25', 'PM10'])
    .setOptions({title: 'PM2,5 et PM10 (µg/m³, modèle CAMS)', lineWidth: 2, pointSize: 3}));
  print(ui.Chart.feature.byFeature(air, 'system:time_start', ['temp_C', 'humidite_pct', 'pluie_mm'])
    .setOptions({title: 'Température (°C), humidité (%), pluie (mm)', lineWidth: 2, pointSize: 3}));

  // Thermique
  var t = serieLst(geom);
  print(ui.Chart.feature.byFeature(t, 'system:time_start', ['decharge', 'abords'])
    .setOptions({title: 'Température de surface Landsat (°C)', colors: ['d7191c', '777777'], lineWidth: 1, pointSize: 3}));
  ee.Dictionary({n: t.size(), a: t.aggregate_mean('decharge'), b: t.aggregate_mean('abords'),
    m: t.aggregate_mean('ecart'), s: t.aggregate_sample_sd('ecart'), mx: t.aggregate_max('decharge')})
    .evaluate(function(r, e) {
      lT.setValue(e ? 'LST : ' + e : 'LST : décharge ' + nb(r.a, 1) + ' °C | abords ' + nb(r.b, 1) + ' | écart ' + nb(r.m, 2) +
        ' ± ' + nb(2 * r.s / Math.sqrt(r.n), 2) + ' (' + r.n + ' dates) | max ' + nb(r.mx, 1));
    });

  // Feux
  var s2 = serieFoyers(geom);
  ee.Dictionary({n: s2.size(), k: s2.filter(ee.Filter.gt('px', 0)).size(), mx: s2.aggregate_max('px')})
    .evaluate(function(r, e) {
      lS.setValue(e ? 'Foyers S2 : ' + e : 'Foyers S2 (indicatif) : ' + r.k + ' dates sur ' + r.n + ' | max ' + nb(r.mx, 0) + ' pixels de 20 m');
    });
  var v = feuxViirs(geom);
  ee.Dictionary({k: v.aggregate_count_distinct('jour'), mx: v.aggregate_max('frp')})
    .evaluate(function(r, e) {
      lV.setValue(e ? 'Feux VIIRS : ' + e : 'Feux VIIRS : ' + r.k + ' jours | puissance max ' + nb(r.mx, 1) + ' MW');
    });

  var court = 'Decharge_' + nom.slice(0, 2);
  // Exports (à lancer depuis l'onglet Tasks)
  var tous = ee.FeatureCollection(gaz.map(function(g) { return serieGaz(g, geom); })).flatten();
  Export.table.toDrive({collection: tous, description: court + '_S5P_mensuel', fileFormat: 'CSV',
    selectors: ['gaz', 'unite', 'mois', 'local', 'fond', 'ecart']});
  Export.table.toDrive({collection: air, description: court + '_meteo_particules', fileFormat: 'CSV',
    selectors: ['mois', 'temp_C', 'humidite_pct', 'vent_ms', 'vent_deg', 'pluie_mm', 'PM25', 'PM10', 'AOD']});
  // Rasters découpés sur la limite, pour QGIS
  Export.image.toDrive({image: lstDec.toFloat(), description: court + '_LST_decoupe', region: geom, scale: 30, crs: 'EPSG:32628', maxPixels: 1e9});
  Export.image.toDrive({image: foyersDec, description: court + '_foyers_S2_decoupe', region: geom, scale: 20, crs: 'EPSG:32628', maxPixels: 1e9});
  Export.table.toDrive({collection: t, description: court + '_LST_Landsat', fileFormat: 'CSV',
    selectors: ['date', 'decharge', 'abords', 'ecart', 'couv']});
}

Export.table.toDrive({collection: decharges, description: 'Decharges_SN_sites', fileFormat: 'SHP'});

// Vue nationale au démarrage
Map.setOptions('HYBRID');
Map.setCenter(-14.6, 14.6, 7);
coucheSites();
ligne('72 décharges du Sénégal', true);
ligne('Choisissez une décharge dans la liste en haut de la carte.');
var noms = dechargesRaw.map(function(d) { return d.nom; });
Map.add(ui.Select({items: noms, placeholder: 'Choisir une décharge...', onChange: analyser,
  style: {position: 'top-center', width: '320px'}}));
