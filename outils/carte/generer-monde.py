# Traits de côte, fleuves et lacs du monde (Natural Earth 1/50 000 000), simplifiés et compressés.
# Ils servent à la page Globe : côtes nettes quand on zoome, et fonds en aplats des événements locaux.
# Usage : python3 generer-monde.py <dossier de cache> globe-traits.json
# (ne pas confondre avec monde.json, le fond de carte du jeu Placer)
import json, os, sys, urllib.request

CACHE, OUT = sys.argv[1], sys.argv[2]
SRC = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'

def charge(nom):
    f = f'{CACHE}/{nom}.geojson'
    if not os.path.exists(f):
        urllib.request.urlretrieve(f'{SRC}{nom}.geojson', f)
    return json.load(open(f))['features']

def simplifie(p, tol):
    if len(p) < 3: return p
    garde = [False] * len(p); garde[0] = garde[-1] = True; pile = [(0, len(p) - 1)]
    while pile:
        a, b = pile.pop(); ax, ay = p[a][:2]; bx, by = p[b][:2]; dx, dy = bx - ax, by - ay; L = (dx * dx + dy * dy) ** .5
        loin, i_loin = 0, None
        for i in range(a + 1, b):
            x, y = p[i][:2]
            d = abs(dy * x - dx * y + bx * ay - by * ax) / L if L > 0 else ((x - ax) ** 2 + (y - ay) ** 2) ** .5
            if d > loin: loin, i_loin = d, i
        if loin > tol: garde[i_loin] = True; pile += [(a, i_loin), (i_loin, b)]
    return [q for q, k in zip(p, garde) if k]

def lignes(features, tol, mini):
    out = []
    for f in features:
        g = f['geometry']
        if not g: continue
        t, c = g['type'], g['coordinates']
        anneaux = [c] if t == 'LineString' else c if t in ('MultiLineString', 'Polygon') else [r for poly in c for r in poly]
        for l in anneaux:
            xs = [q[0] for q in l]; ys = [q[1] for q in l]
            if max(xs) - min(xs) < mini and max(ys) - min(ys) < mini: continue
            s = simplifie(l, tol)
            if len(s) < 2: continue
            plat, px, py = [], 0, 0  # longitude et latitude en centièmes de degré, en écarts successifs
            for q in s:
                x, y = round(q[0] * 100), round(q[1] * 100); plat += [x - px, y - py]; px, py = x, y
            out.append(plat)
    return out

monde = {
    'terres': lignes(charge('ne_50m_land'), 0.04, 0.12),
    'lacs': lignes(charge('ne_50m_lakes'), 0.04, 0.25),
    'fleuves': lignes(charge('ne_50m_rivers_lake_centerlines'), 0.04, 0.3),
}
# petits fleuves (au 1/10 000 000) autour des événements locaux, ceux qui ont des noms de lieux dans globe-evenements.txt
centres = []
for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'globe-evenements.txt')):
    f = l.strip().split('|')
    if not l.startswith('#') and any(q.startswith('=') for q in f[7:]): centres.append((float(f[3]), float(f[4])))
def proche(q): return any(abs(q[1] - la) < 3 and abs(q[0] - lo) < 4.5 for la, lo in centres)
petits = [f for nom in ('ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_europe') for f in charge(nom)
          if f['geometry'] and any(proche(q) for l in ([f['geometry']['coordinates']] if f['geometry']['type'] == 'LineString' else f['geometry']['coordinates']) for q in l)]
monde['rivieres'] = lignes(petits, 0.008, 0.05)
json.dump(monde, open(OUT, 'w'), separators=(',', ':'))
for k, v in monde.items(): print(k, len(v), sum(len(l) // 2 for l in v))
print(os.path.getsize(OUT) // 1024, 'Ko')
