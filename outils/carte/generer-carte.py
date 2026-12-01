# Convertit le fond de carte world-atlas (Natural Earth, 1:50m) en tracés SVG projetés (projection de Miller),
# avec les noms de pays en français. Résultat : outils/carte/monde.json (utilisé par la page « Placer »).
# Usage : python3 generer-carte.py <dossier contenant world-atlas-2.0.2 et i18n-iso-countries-7.11.0 (npm pack)> monde.json
import json, math, sys

D = sys.argv[1]
topo = json.load(open(D + '/world-atlas-2.0.2/package/countries-50m.json'))
codes = json.load(open(D + '/i18n-iso-countries-7.11.0/package/codes.json'))
fr = json.load(open(D + '/i18n-iso-countries-7.11.0/package/langs/fr.json'))['countries']
num2a2 = {c[2]: c[0] for c in codes}
FIX = {'N. Cyprus': 'Chypre du Nord', 'Indian Ocean Ter.': "Territoires australiens de l'océan Indien", 'Siachen Glacier': 'Glacier de Siachen',
       "États-Unis d'Amérique": 'États-Unis', "Royaume d'Eswatini": 'Eswatini', 'République Tchèque': 'Tchéquie', 'République unie de Tanzanie': 'Tanzanie',
       'Brunei Darussalam': 'Brunei', 'Arabie Saoudite': 'Arabie saoudite', 'Émirats Arabes Unis': 'Émirats arabes unis',
       'République Centrafricaine': 'Centrafrique', 'République Dominicaine': 'République dominicaine'}

W = 1000.0
TOL = 0.6   # tolérance de simplification (px) : frontières un peu plus grossières, mais sans trous
LAT_T, LAT_B = 83.0, -56.0
def my(lat): return 1.25 * math.log(math.tan(math.pi / 4 + 0.4 * math.radians(lat)))
Y0, Y1 = my(LAT_T), my(LAT_B)
K = W / (2 * math.pi)
H = (Y0 - Y1) * K
def proj(lon, lat):
    lat = max(min(lat, 89), -89)
    return ((lon + 180) / 360 * W, (Y0 - my(lat)) * K)

def dp(pts, tol):
    """Simplification de Douglas-Peucker."""
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy)
        best, bi = 0, -1
        for i in range(a + 1, b):
            x, y = pts[i]
            dist = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / L if L > 1e-9 else math.hypot(x - x1, y - y1)
            if dist > best: best, bi = dist, i
        if best > tol: keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

sx, sy = topo['transform']['scale']; tx, ty = topo['transform']['translate']
# Chaque frontière (arc) est projetée et simplifiée UNE fois : les deux pays qui la partagent
# utilisent exactement les mêmes points, donc aucun trou entre voisins.
arcs = []; raw = []   # raw : tracé non simplifié, pour les tout petits pays
for a in topo['arcs']:
    x = y = 0; pts = []
    for dx, dy in a:
        x += dx; y += dy
        px, py = proj(x * sx + tx, y * sy + ty)
        if pts:   # arc continu même s'il traverse l'antiméridien
            while px - pts[-1][0] > W / 2: px -= W
            while pts[-1][0] - px > W / 2: px += W
        pts.append((px, py))
    raw.append([(round(x * 4) / 4, round(y * 4) / 4) for x, y in pts])
    pts = dp(pts, TOL)
    arcs.append([(round(x * 2) / 2, round(y * 2) / 2) for x, y in pts])

def ring(idx, src=None):
    src = src or arcs
    out = []
    for i in idx:
        pts = src[i] if i >= 0 else src[~i][::-1]
        if out:
            dxw = out[-1][0] - pts[0][0]
            k = round(dxw / W)
            pts = [(x + k * W, y) for x, y in pts]
            pts = pts[1:]
        out.extend(pts)
    return out

def area(seg):
    return abs(sum(seg[i][0] * seg[i - 1][1] - seg[i - 1][0] * seg[i][1] for i in range(len(seg)))) / 2

res = []
for g in topo['objects']['countries']['geometries']:
    if g.get('type') is None: continue
    polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
    rings = []
    for poly in polys:
        for r in poly:
            pts = ring(r)
            if len(set(pts)) < 4: pts = ring(r, raw)   # trop petit une fois simplifié : tracé d'origine
            # anneau qui traverse l'antiméridien : on le « déroule » pour qu'il reste continu,
            # puis on le recopie de l'autre côté de la carte (chaque copie reste un polygone fermé)
            un = [pts[0]]
            for (x, y) in pts[1:]:
                px = un[-1][0]
                while x - px > W / 2: x -= W
                while px - x > W / 2: x += W
                un.append((x, y))
            copies = [un]
            if max(p[0] for p in un) > W: copies.append([(x - W, y) for x, y in un])
            if min(p[0] for p in un) < 0: copies.append([(x + W, y) for x, y in un])
            for c in copies:
                seg = []
                for p in c:
                    if not seg or p != seg[-1]: seg.append(p)
                if len(seg) > 2: rings.append(seg)
    if not rings: continue
    big = [s for s in rings if area(s) >= 0.8]          # on retire les îlots minuscules…
    rings = big or sorted(rings, key=area)[-1:]          # …sauf s'ils sont tout le pays
    inside = [(x, y) for s in rings for x, y in s if 0 <= x <= W]
    minx = min(p[0] for p in inside); maxx = max(p[0] for p in inside)
    miny = min(p[1] for p in inside); maxy = max(p[1] for p in inside)
    path = ''.join('M' + 'L'.join(f'{x:g} {y:g}' for x, y in s) + 'Z' for s in rings)
    nid = g.get('id')
    a2 = num2a2.get(nid)
    name = fr.get(a2) if a2 else None
    if isinstance(name, list): name = name[0]
    if not name: name = g['properties'].get('name')
    name = FIX.get(name, name)
    c = {'id': nid or g['properties'].get('name'), 'n': name, 'd': path}
    if (maxx - minx) * (maxy - miny) < 6: c['dot'] = [round((minx + maxx) / 2, 1), round((miny + maxy) / 2, 1)]
    res.append(c)

out = {'w': W, 'h': round(H, 1), 'latT': LAT_T, 'latB': LAT_B, 'countries': res,
       'source': 'Natural Earth (domaine public) via world-atlas 2.0.2 (ISC) ; noms : i18n-iso-countries (MIT)'}
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(sys.argv[2], 'w').write(s)
print(len(res), 'pays', round(len(s) / 1024), 'Ko')
