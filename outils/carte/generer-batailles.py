# Fonds de carte des batailles de la page « Globe » : terres, lacs et fleuves (Natural Earth, domaine public)
# découpés autour de chaque champ de bataille et projetés (équirectangulaire, largeur 1000).
# Usage : python3 generer-batailles.py <dossier> batailles-fond.json
# Le dossier contient world-atlas-2.0.2/package/land-10m.json (npm pack world-atlas@2.0.2) et, depuis
# github.com/nvkelso/natural-earth-vector/tree/master/geojson : ne_10m_rivers_lake_centerlines,
# ne_10m_rivers_europe et ne_10m_lakes (.geojson, renommés ne_rivers, ne_rivers_eu et ne_lakes).
import json, math, sys

D = sys.argv[1]
ZONES = {  # ouest, sud, est, nord
    'tsushima':   (126.6, 33.0, 132.4, 36.4),
    'stalingrad': (41.8, 47.3, 45.6, 49.9),
    'normandie':  (-2.15, 48.45, 0.35, 49.85),
    'coree':      (123.6, 33.8, 131.0, 42.6),
    'sixjours':   (30.6, 27.6, 36.8, 33.8),
}

topo = json.load(open(D + '/pkg/world-atlas-2.0.2/package/land-10m.json'))
sx, sy = topo['transform']['scale']; tx, ty = topo['transform']['translate']
def arc(i):
    a = topo['arcs'][~i if i < 0 else i]
    x = y = 0; out = []
    for dx, dy in a:
        x += dx; y += dy; out.append((x * sx + tx, y * sy + ty))
    return out[::-1] if i < 0 else out
def ring(ids):
    pts = []
    for i in ids:
        a = arc(i); pts.extend(a if not pts else a[1:])
    return pts
polys = []
def geoms(o):
    if o['type'] == 'GeometryCollection':
        for g in o['geometries']: geoms(g)
    elif o['type'] == 'Polygon': polys.append([ring(r) for r in o['arcs']])
    elif o['type'] == 'MultiPolygon':
        for p in o['arcs']: polys.append([ring(r) for r in p])
geoms(topo['objects']['land'])

def clip(poly, box):  # Sutherland-Hodgman
    w, s, e, n = box
    for axis, lim, keep in ((0, w, 1), (0, e, -1), (1, s, 1), (1, n, -1)):
        if not poly: return []
        out = []
        for i, p in enumerate(poly):
            q = poly[i - 1]
            pin = (p[axis] - lim) * keep >= 0; qin = (q[axis] - lim) * keep >= 0
            if pin != qin:
                t = (lim - q[axis]) / (p[axis] - q[axis])
                out.append((q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t))
            if pin: out.append(p)
        poly = out
    return poly

def simplify(pts, tol):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
        best = 0; k = -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * px - dx * py + bx * ay - by * ax) / L if L else math.hypot(px - ax, py - ay)
            if d > best: best, k = d, i
        if best > tol: keep[k] = True; stack += [(a, k), (k, b)]
    return [p for p, kp in zip(pts, keep) if kp]

lakes = json.load(open(D + '/ne_lakes.geojson'))['features']
rivers = json.load(open(D + '/ne_rivers.geojson'))['features'] + json.load(open(D + '/ne_rivers_eu.geojson'))['features']

out = {}
for key, (w, s, e, n) in ZONES.items():
    k = 1000 / ((e - w) * math.cos(math.radians((s + n) / 2)))
    cx = math.cos(math.radians((s + n) / 2))
    proj = lambda lon, lat: ((lon - w) * cx * k, (n - lat) * k)
    H = round((n - s) * k, 1)
    big = (w - (e - w) * 0.9, s - (n - s) * 0.6, e + (e - w) * 0.9, n + (n - s) * 0.6)
    def path(rings, close=True):
        d = []
        for r in rings:
            pts = simplify([proj(*p) for p in r], 0.7)
            if len(pts) < (3 if close else 2): continue
            d.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ('Z' if close else ''))
        return ''.join(d)
    def rings_in(geom):
        if geom['type'] == 'Polygon': return [geom['coordinates']]
        if geom['type'] == 'MultiPolygon': return geom['coordinates']
        return []
    land = [clip(r, big) for p in polys for r in p]
    lk = [clip([tuple(c[:2]) for c in r], big) for f in lakes if f['geometry'] for p in rings_in(f['geometry']) for r in p]
    lines = []
    for f in rivers:
        g = f['geometry']
        if not g: continue
        for line in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
            cur = []
            for c in line:
                if big[0] <= c[0] <= big[2] and big[1] <= c[1] <= big[3]: cur.append((c[0], c[1]))
                else:
                    if len(cur) > 1: lines.append(cur)
                    cur = []
            if len(cur) > 1: lines.append(cur)
    out[key] = {'w': 1000, 'h': H, 'bbox': [w, s, e, n], 'land': path([r for r in land if r]), 'lacs': path([r for r in lk if r]), 'fleuves': path(lines, False)}
    print(key, H, {k2: len(out[key][k2]) for k2 in ('land', 'lacs', 'fleuves')})
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
