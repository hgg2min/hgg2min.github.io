# Géographie détaillée du Globe (affichée quand on zoome) : côtes, lacs, fleuves, canaux, villes, mers, reliefs.
# Source : Natural Earth 1:10m et 1:50m (domaine public). Le relief, lui, vient des tuiles d'altitude AWS, lues par le navigateur.
# Usage : python3 generer-detail.py <dossier de cache> globe-detail.json   (nécessite shapely)
import json, os, sys, urllib.request
from shapely.geometry import shape

CACHE, OUT = sys.argv[1], sys.argv[2]
BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'

def load(name):
    f = f'{CACHE}/{name}.geojson'
    if not os.path.exists(f):
        urllib.request.urlretrieve(BASE + name + '.geojson', f)
    with open(f, encoding='utf-8') as fh:
        return json.load(fh)['features']

def ring(coords):  # entiers en millièmes de degré, chaque point écrit comme l'écart au précédent
    out, px, py = [], 0, 0
    for x, y, *_ in coords:
        X, Y = round(x * 1000), round(y * 1000)
        if out and X == px and Y == py:
            continue
        out += [X - px, Y - py]
        px, py = X, Y
    return out

def rings(geom, tol, min_area=0.0):
    g = shape(geom).simplify(tol, preserve_topology=False)
    polys = getattr(g, 'geoms', [g])
    out = []
    for p in polys:
        if p.is_empty:
            continue
        if p.geom_type == 'Polygon':
            if p.area < min_area:
                continue
            for r in [p.exterior, *p.interiors]:
                if len(r.coords) > 3:
                    out.append(ring(r.coords))
        elif p.geom_type == 'LineString' and len(p.coords) > 1:
            out.append(ring(p.coords))
    return out

data = {'terres': [], 'lacs': [], 'fleuves': [], 'canaux': [], 'cles': {}, 'pays': [], 'villes': [], 'mers': [], 'reliefs': []}

for f in load('ne_10m_land'):
    data['terres'] += rings(f['geometry'], 0.005, 0.0005)
for f in load('ne_10m_minor_islands'):
    data['terres'] += rings(f['geometry'], 0.003, 0.0003)
for f in load('ne_10m_lakes'):
    if (f['properties'].get('scalerank') or 0) <= 8:
        data['lacs'] += rings(f['geometry'], 0.004, 0.0005)

# les fleuves qui ont compté dans une guerre : montrés sur les cartes de bataille et d'événement (identifiant : noms, zone)
CLES = {
    'bug': ('Bug', ['Bug'], (21, 49, 27.5, 53.5)), 'niemen': ('Niémen', ['Neman', 'Nemunas'], (20, 52, 29, 56)),
    'dvina': ('Dvina', ['Daugava', 'Zapadnaya Dvina'], None), 'dniepr': ('Dniepr', ['Dnipro', 'Dnepr', 'Dnepre', 'Dnieper', 'Dnyapro'], None),
    'dniestr': ('Dniestr', ['Dniester', 'Dnister', 'Nistru'], None), 'don': ('Don', ['Don'], (37, 46, 46, 55)), 'donets': ('Donets', ['Donets'], (34, 46, 42, 52)),
    'volga': ('Volga', ['Volga'], None), 'vistule': ('Vistule', ['Vistula', 'Wisla'], None), 'oder': ('Oder', ['Oder', 'Odra'], (12, 49, 19, 54)),
    'rhin': ('Rhin', ['Rhine', 'Rhein', 'Rhin'], None), 'meuse': ('Meuse', ['Maas', 'Meuse'], None), 'marne': ('Marne', ['Marne'], None),
    'somme': ('Somme', ['Somme'], None), 'seine': ('Seine', ['Seine'], None), 'naktong': ('Naktong', ['Nakdong', 'Naktong'], None),
    'han': ('Han', ['Han'], (126, 36.5, 129, 38.5)), 'yalou': ('Yalou', ['Yalu'], (123, 39, 129, 42.5)), 'jourdain': ('Jourdain', ['Jordan'], (34, 30, 37, 34)),
    'piave': ('Piave', ['Piave'], None), 'ebre': ('Èbre', ['Ebro'], None), 'chatt': ('Chatt-el-Arab', ['Shatt al Arab'], None),
    'euphrate': ('Euphrate', ['Euphrates'], None), 'tigre': ('Tigre', ['Tigris'], None), 'oussouri': ('Oussouri', ['Ussuri', 'Wusuli'], None),
    'amour': ('Amour', ['Amur'], None), 'yangtze': ('Yangzi', ['Yangtze'], None), 'rouge': ('Fleuve Rouge', ['Red', 'Hong'], (102, 19.5, 107, 24)),
    'mekong': ('Mékong', ['Mekong'], None), 'danube': ('Danube', ['Danube', 'Donau', 'Dunarea', 'Duna', 'Dunaj', 'Dunărea'], (8, 43, 30, 50)), 'nil': ('Nil', ['Nile'], None), 'suez': ('Canal de Suez', ['Suez Canal'], None),
}

def inside(line, box):
    w, s, e, n = box
    return any(w <= x <= e and s <= y <= n for x, y, *_ in line)

def lines(geom):
    if geom['type'] == 'LineString':
        return [geom['coordinates']]
    return geom['coordinates'] if geom['type'] == 'MultiLineString' else []

CANAUX = {'Suez Canal': 'Canal de Suez', 'Panama Canal': 'Canal de Panama', 'Kiel Canal': 'Canal de Kiel'}
rivers = load('ne_10m_rivers_lake_centerlines')
europe = load('ne_10m_rivers_europe')
for f in rivers:
    p = f['properties']
    if not f['geometry']:
        continue
    rank = p.get('scalerank') or 10
    name = p.get('name_fr') or p.get('name') or ''
    canal = 'Canal' in (p.get('name') or '') or p.get('featurecla') == 'Canal'
    if canal:
        data['canaux'] += [[CANAUX.get(p.get('name'), ''), r] for r in rings(f['geometry'], 0.002)]
    elif rank <= 6:
        data['fleuves'] += [[int(rank), r] for r in rings(f['geometry'], 0.004)]

found = set()
for f in rivers + europe:
    if not f['geometry']:
        continue
    nm = f['properties'].get('name') or ''
    for key, (label, names, box) in CLES.items():
        if nm in names and (not box or any(inside(l, box) for l in lines(f['geometry']))):
            data['cles'].setdefault(key, {'nom': label, 'l': []})['l'] += rings(f['geometry'], 0.004)
            found.add(key)
missing = sorted(set(CLES) - found)
if missing:
    print('fleuves clés introuvables :', ', '.join(missing))

# villes : [nom, lat, lon, rang] (rang petit = visible de loin)
for f in load('ne_10m_populated_places'):
    p = f['properties']
    rank = p.get('SCALERANK') or 0
    if rank > 6 and p.get('NAME') not in ('Ismailia', 'Al Ismailiyah'):
        continue
    x, y = f['geometry']['coordinates'][:2]
    data['villes'].append([p.get('NAME_FR') or p.get('NAME'), round(y, 3), round(x, 3), int(rank)])
data['villes'].sort(key=lambda v: v[3])

for f in load('ne_50m_admin_0_countries'):
    p = f['properties']
    if p.get('LABEL_X') is not None and (p.get('LABELRANK') or 9) <= 6:
        data['pays'].append([p.get('NAME_FR') or p.get('NAME'), round(p['LABEL_Y'], 2), round(p['LABEL_X'], 2), int(p.get('LABELRANK') or 0)])
data['pays'].sort(key=lambda v: v[3])

def label_point(geom):
    g = shape(geom)
    if hasattr(g, 'geoms'):
        g = max(g.geoms, key=lambda q: q.area)
    q = g.representative_point()
    return round(q.y, 2), round(q.x, 2)

for f in load('ne_10m_geography_marine_polys'):
    p = f['properties']
    name = p.get('name_fr')
    if name and f['geometry']:
        data['mers'].append([name, *label_point(f['geometry']), int(p.get('scalerank') or 0)])
KINDS = {'Range/mtn': 'm', 'Desert': 'd', 'Peninsula': 'p', 'Plateau': 'h', 'Depression': 'b', 'Basin': 'b', 'Plain': 'b', 'Isthmus': 'p', 'Delta': 'b', 'Island group': 'i', 'Island': 'i', 'Gorge': 'b', 'Pass': 'p', 'Valley': 'b'}
for f in load('ne_10m_geography_regions_polys'):
    p = f['properties']
    name, kind = p.get('NAME_FR'), KINDS.get(p.get('FEATURECLA'))
    anglais = name and name.endswith((' Mountain', ' Mountains', ' Range', ' Ranges', ' Desert', ' Plain', ' Hills', ' Basin', ' Peninsula', ' Highland', ' Valley'))  # pas de nom français dans la source
    if name and kind and not anglais and f['geometry'] and (p.get('SCALERANK') or 0) <= 6:
        data['reliefs'].append([name, *label_point(f['geometry']), int(p.get('SCALERANK') or 0), kind])

with open(OUT, 'w', encoding='utf-8') as fh:
    json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
print(OUT, os.path.getsize(OUT) // 1024, 'Ko', {k: len(v) for k, v in data.items()})
