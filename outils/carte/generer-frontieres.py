# Frontières de chaque époque pour le Globe (cartes par camps).
# Source : historical-basemaps d'André Ourednik et contributeurs, licence GPL-3.0
# (https://github.com/aourednik/historical-basemaps). Les fichiers produits gardent cette licence :
# voir LICENCE-frontieres.txt. Simplification seule, aucun tracé ajouté.
# Usage : python3 generer-frontieres.py <dossier de cache> <dossier de sortie>   (nécessite shapely)
import json, os, sys, urllib.request
from shapely.geometry import shape

CACHE, OUT = sys.argv[1], sys.argv[2]
BASE = 'https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/'
ANNEES = [1914, 1938, 1945, 1960, 2000, 2010]

def ring(coords):
    out, px, py = [], 0, 0
    for x, y, *_ in coords:
        X, Y = round(x * 1000), round(y * 1000)
        if out and X == px and Y == py:
            continue
        out += [X - px, Y - py]
        px, py = X, Y
    return out

for an in ANNEES:
    f = f'{CACHE}/world_{an}.geojson'
    if not os.path.exists(f):
        urllib.request.urlretrieve(f'{BASE}world_{an}.geojson', f)
    pays = {}
    for feat in json.load(open(f, encoding='utf-8'))['features']:
        nom = feat['properties'].get('NAME')
        if not feat['geometry'] or not nom or nom == 'Antarctica':
            continue
        g = shape(feat['geometry']).simplify(0.03, preserve_topology=False)
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type == 'Polygon' and not p.is_empty and p.area > 0.02 and len(p.exterior.coords) > 3:
                pays.setdefault(nom, []).append(ring(p.exterior.coords))
    dest = f'{OUT}/globe-front-{an}.json'
    with open(dest, 'w', encoding='utf-8') as fh:
        json.dump(sorted(pays.items()), fh, ensure_ascii=False, separators=(',', ':'))
    print(dest, os.path.getsize(dest) // 1024, 'Ko', len(pays), 'pays')
