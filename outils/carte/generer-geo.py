# Données des jeux de géographie de « Placer » (pays, capitales, fleuves, drapeaux).
# Résultats : outils/carte/geo.json (carte du monde plus fine, zones, capitales, fleuves, carte de France)
#             outils/assets/drapeaux/*.svg (drapeaux des États du jeu)
# Usage : python3 -I generer-geo.py <dossier des données> <dossier du dépôt>
# Le dossier des données contient (téléchargés une fois, jamais publiés tels quels) :
#   world-atlas-2.0.2/package/countries-50m.json et countries-10m.json   (npm world-atlas, ISC ; Natural Earth)
#   i18n-iso-countries-7.11.0/package/codes.json et langs/fr.json          (npm i18n-iso-countries, MIT)
#   flag-icons-7.2.3/package/flags/4x3/*.svg et LICENSE                    (npm flag-icons, MIT)
#   ne_50m_admin_0_countries.geojson, ne_50m_populated_places.geojson,
#   ne_10m_rivers_lake_centerlines.geojson, ne_10m_rivers_europe.geojson  (Natural Earth, domaine public)
import json, math, os, shutil, sys

D, REPO = sys.argv[1], sys.argv[2]
OUT = os.path.join(REPO, 'outils', 'carte', 'geo.json')
FLAGS = os.path.join(REPO, 'outils', 'assets', 'drapeaux')
MONDE = json.load(open(os.path.join(REPO, 'outils', 'carte', 'monde.json')))
NAME = {c['id']: c['n'] for c in MONDE['countries']}

# ---------------------------------------------------------------- projection (la même que monde.json)
W = 1000.0
LAT_T, LAT_B = 83.0, -56.0
def my(lat): return 1.25 * math.log(math.tan(math.pi / 4 + 0.4 * math.radians(max(min(lat, 89), -89))))
Y0, Y1 = my(LAT_T), my(LAT_B)
K = W / (2 * math.pi)
H = (Y0 - Y1) * K
def proj(lon, lat): return ((lon + 180) / 360 * W, (Y0 - my(lat)) * K)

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

def area(seg): return abs(sum(seg[i][0] * seg[i - 1][1] - seg[i - 1][0] * seg[i][1] for i in range(len(seg)))) / 2
def num(v):
    t = f'{v:.1f}'.rstrip('0').rstrip('.')
    t = t.replace('-0.', '-.') if t.startswith('-0.') else t[1:] if t.startswith('0.') else t
    return t if t not in ('', '-0', '-') else '0'
def path(rings, close=True):
    """Tracé SVG compact : premier point absolu, puis déplacements relatifs (calculés sur les points arrondis : aucune dérive)."""
    out = []
    for s in rings:
        q = [(round(x * 10), round(y * 10)) for x, y in s]
        q = [p for i, p in enumerate(q) if not i or p != q[i - 1]]
        if len(q) < 2: continue
        t = 'M' + num(q[0][0] / 10) + ' ' + num(q[0][1] / 10) + 'l'
        parts = []
        for i in range(1, len(q)):
            for v in (q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]):
                a = num(v / 10)
                parts.append(a if not parts or a[0] == '-' or (a[0] == '.' and '.' in parts[-1]) else ' ' + a)
        out.append(t + ''.join(parts) + ('z' if close else ''))
    return ''.join(out)

def clip(poly, x0, y0, x1, y1):
    """Découpe d'un polygone par un rectangle (Sutherland-Hodgman)."""
    def cut(pts, inside, inter):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            if inside(b):
                if not inside(a): out.append(inter(a, b))
                out.append(b)
            elif inside(a): out.append(inter(a, b))
        return out
    def ix(a, b, x): t = (x - a[0]) / (b[0] - a[0]); return (x, a[1] + t * (b[1] - a[1]))
    def iy(a, b, y): t = (y - a[1]) / (b[1] - a[1]); return (a[0] + t * (b[0] - a[0]), y)
    p = poly
    for inside, inter in ((lambda q: q[0] >= x0, lambda a, b: ix(a, b, x0)), (lambda q: q[0] <= x1, lambda a, b: ix(a, b, x1)),
                          (lambda q: q[1] >= y0, lambda a, b: iy(a, b, y0)), (lambda q: q[1] <= y1, lambda a, b: iy(a, b, y1))):
        if not p: break
        p = cut(p, inside, inter)
    return p

# ---------------------------------------------------------------- pays (TopoJSON world-atlas)
def countries(topo, P, tol, box=None):
    """Tracés des pays : chaque frontière est projetée et simplifiée une seule fois (aucun trou entre voisins)."""
    sx, sy = topo['transform']['scale']; tx, ty = topo['transform']['translate']
    arcs, raw = [], []
    for a in topo['arcs']:
        x = y = 0; pts = []
        for dx, dy in a:
            x += dx; y += dy
            px, py = P(x * sx + tx, y * sy + ty)
            if pts and not box:
                while px - pts[-1][0] > W / 2: px -= W
                while pts[-1][0] - px > W / 2: px += W
            pts.append((px, py))
        raw.append(pts)
        arcs.append(dp(pts, tol))
    def ring(idx, src):
        out = []
        for i in idx:
            pts = src[i] if i >= 0 else src[~i][::-1]
            if out:
                if not box:
                    k = round((out[-1][0] - pts[0][0]) / W)
                    pts = [(x + k * W, y) for x, y in pts]
                pts = pts[1:]
            out.extend(pts)
        return out
    res = {}
    for g in topo['objects']['countries']['geometries']:
        if g.get('type') is None: continue
        polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
        rings = []
        for poly in polys:
            for r in poly:
                pts = ring(r, arcs)
                if len(set(pts)) < 4: pts = ring(r, raw)
                if box:
                    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
                    if max(xs) < box[0] or min(xs) > box[2] or max(ys) < box[1] or min(ys) > box[3]: continue
                    pts = clip(pts, *box)
                    if len(pts) > 2: rings.append(pts)
                    continue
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
                        p = (round(p[0], 1), round(p[1], 1))
                        if not seg or p != seg[-1]: seg.append(p)
                    if len(seg) > 2: rings.append(seg)
        if not rings: continue
        big = [s for s in rings if area(s) >= (0.15 if not box else 1)]
        rings = big or sorted(rings, key=area)[-1:]
        res[g.get('id') or g['properties'].get('name')] = rings
    return res

topo50 = json.load(open(os.path.join(D, 'world-atlas-2.0.2/package/countries-50m.json')))
WORLD = countries(topo50, proj, 0.2)

# ---------------------------------------------------------------- métadonnées Natural Earth
ADM = {}
for f in json.load(open(os.path.join(D, 'ne_50m_admin_0_countries.geojson')))['features']:
    p = f['properties']; n = p['ISO_N3_EH'] if p['ISO_N3_EH'] != '-99' else p['ISO_N3']
    ADM.setdefault(n, p)
ADM['Kosovo'] = {'ISO_A2_EH': 'XK', 'TYPE': 'Sovereign country', 'CONTINENT': 'Europe', 'SUBREGION': 'Southern Europe'}

UE = set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split())
MO = set('EG IL PS LB SY JO IQ IR TR SA YE OM AE QA BH KW'.split())
EUX = set('TR CY GE AM AZ'.split())            # rattachés aussi à l'Europe (Conseil de l'Europe)
SOUV = set('US GB NZ NL FR FI DK CN AU IL PS KZ CU'.split())   # États dont Natural Earth range la métropole à part
ZFIX = {'SC': ['af'], 'MU': ['af'], 'MV': ['as']}                # îles rangées « en haute mer » par Natural Earth
PART = {'Somaliland': '706', 'N. Cyprus': '196'}                 # un clic dessus vaut pour le pays « parent »
ZONES = {   # titre, emprise (lon ouest, lat sud, lon est, lat nord)
    'monde': ('Monde', None),
    'eu': ('Europe', (-25, 34, 50, 71.5)),
    'ue': ('Union européenne', (-11, 34.5, 35, 70.5)),
    'af': ('Afrique', (-19, -36, 53, 38)),
    'mo': ('Moyen-Orient', (24, 11, 64, 43)),
    'as': ('Asie', (25, -11, 150, 56)),
    'am': ('Amériques', (-170, -57, -30, 74)),
    'oc': ('Océanie', (110, -48, 200, 12)),
}
def vbox(b):
    if not b: return [0, 0, W, round(H, 1)]
    x0, y1 = proj(b[0], b[1]); x1, y0 = proj(b[2], b[3])
    return [round(x0, 1), round(y0, 1), round(x1 - x0, 1), round(y1 - y0, 1)]

# ---------------------------------------------------------------- capitales
CAPS = {}
for f in json.load(open(os.path.join(D, 'ne_50m_populated_places.geojson')))['features']:
    p = f['properties']
    if p['FEATURECLA'] in ('Admin-0 capital', 'Admin-0 capital alt'):
        CAPS.setdefault(p['ISO_A2'], {})[p['NAME_FR'] or p['NAME']] = (p['LONGITUDE'], p['LATITUDE'])
# nom affiché ← nom dans Natural Earth (capitales officielles ; None = pas de capitale au jeu)
CAPFIX = {'TZ': ('Dodoma', 'Dodoma'), 'SZ': ('Mbabane', 'Mbabane'), 'LK': ('Sri Jayawardenapura Kotte', 'Sri Jayawardenapura'),
          'ZA': ('Pretoria', 'Pretoria'), 'PH': ('Manille', 'Manille'), 'NG': ('Abuja', 'Abuja'), 'NL': ('Amsterdam', 'Amsterdam'),
          'MA': ('Rabat', 'Rabat'), 'MY': ('Kuala Lumpur', 'Kuala Lumpur'), 'JP': ('Tokyo', 'Tokyo'), 'CI': ('Yamoussoukro', 'Yamoussoukro'),
          'BJ': ('Porto-Novo', 'Porto-Novo'), 'BO': ('Sucre', 'Sucre'), 'MM': ('Naypyidaw', 'Naypyidaw'), 'CL': ('Santiago', 'Santiago'),
          'KZ': ('Astana', 'Noursoultan'), 'PW': ('Ngerulmud', 'Melekeok'), 'PY': ('Asunción', 'Asuncion'), 'GT': ('Guatemala', 'Guatemala-Ville'),
          'KW': ('Koweït', 'Koweït'), 'IL': None, 'PS': None, 'NR': None}
EXTRA = {'XK': ('Pristina', (21.166, 42.663))}

# ---------------------------------------------------------------- pays du jeu
flagdir = os.path.join(D, 'flag-icons-7.2.3/package/flags/4x3')
pays = []
for c in MONDE['countries']:
    cid = c['id']
    if cid not in WORLD: continue
    p = ADM.get(cid, {})
    a2 = (p.get('ISO_A2_EH') or '').upper()
    rings = WORLD[cid]
    xs = [x for s in rings for x, _ in s if 0 <= x <= W] or [x for s in rings for x, _ in s]
    ys = [y for s in rings for _, y in s]
    bb = [round(min(xs), 1), round(min(ys), 1), round(max(xs), 1), round(max(ys), 1)]
    o = {'id': cid, 'n': NAME[cid], 'd': path(rings), 'b': bb}
    if c.get('dot'): o['dot'] = c['dot']
    if cid in PART: o['part'] = PART[cid]
    quiz = p.get('TYPE') in ('Sovereign country', 'Sovereignty') or a2 in SOUV or cid == 'Kosovo'
    if a2 in ('EH', 'AQ') or cid in PART: quiz = False
    if quiz:
        cont, sub = p.get('CONTINENT'), p.get('SUBREGION')
        z = []
        if cont == 'Europe' or a2 in EUX: z.append('eu')
        if a2 in UE: z.append('ue')
        if cont == 'Africa': z.append('af')
        if a2 in MO: z.append('mo')
        if cont == 'Asia': z.append('as')
        if cont in ('North America', 'South America'): z.append('am')
        if cont == 'Oceania': z.append('oc')
        z += ZFIX.get(a2, [])
        o['z'] = z
        o['a2'] = a2.lower()
        if not os.path.exists(os.path.join(flagdir, a2.lower() + '.svg')): print('⚠ pas de drapeau', a2, NAME[cid])
        cap = None
        if a2 in EXTRA: nm, ll = EXTRA[a2]; cap = (nm, ll)
        elif a2 in CAPFIX:
            if CAPFIX[a2]:
                nm, src = CAPFIX[a2]
                ll = CAPS.get(a2, {}).get(src)
                if not ll: print('⚠ capitale introuvable', a2, src)
                else: cap = (nm, ll)
        else:
            cs = CAPS.get(a2, {})
            if len(cs) == 1: cap = next(iter(cs.items()))
            elif cs: print('⚠ plusieurs capitales', a2, list(cs))
            else: print('⚠ pas de capitale', a2, NAME[cid])
        if cap:
            x, y = proj(*cap[1])
            o['cap'] = [cap[0], round(x, 2), round(y, 2)]
    pays.append(o)

# ---------------------------------------------------------------- fleuves
RIV = []
for fn in ('ne_10m_rivers_lake_centerlines.geojson', 'ne_10m_rivers_europe.geojson'):
    for f in json.load(open(os.path.join(D, fn)))['features']:
        g = f['geometry']
        if not g: continue
        RIV.append((fn[7:9] if 'europe' not in fn else 'eu', f['properties'].get('name') or '', g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]))
# clé, nom avec article, zones, noms Natural Earth, emprise facultative (lon0, lat0, lon1, lat1)
FLEUVES = [
    ('seine', 'la Seine', 'fr eu', ['Seine']), ('loire', 'la Loire', 'fr eu', ['Loire']),
    ('rhone', 'le Rhône', 'fr eu', ['Rhône', 'Rhne']), ('rhin', 'le Rhin', 'fr eu', ['Rhein', 'Rhin', 'Rhine', 'Waal']),
    ('garonne', 'la Garonne', 'fr eu', ['Garonne']), ('dordogne', 'la Dordogne', 'fr', ['Dordogne']),
    ('meuse', 'la Meuse', 'fr', ['Maas']), ('moselle', 'la Moselle', 'fr', ['Mosel']),
    ('saone', 'la Saône', 'fr', ['Saône', 'Sane']), ('marne', 'la Marne', 'fr', ['Marne']),
    ('allier', "l'Allier", 'fr', ['Allier']), ('durance', 'la Durance', 'fr', ['Durance']),
    ('lot', 'le Lot', 'fr', ['Lot']), ('charente', 'la Charente', 'fr', ['Charente']),
    ('somme', 'la Somme', 'fr', ['Somme']), ('escaut', "l'Escaut", 'fr', ['Schelde']),
    ('vilaine', 'la Vilaine', 'fr', ['Vilaine']), ('adour', "l'Adour", 'fr', ['Adour']),
    ('vienne', 'la Vienne', 'fr', ['Vienne']), ('tarn', 'le Tarn', 'fr', ['Tarn']),
    ('danube', 'le Danube', 'eu monde', ['Donau', 'Danube']), ('elbe', "l'Elbe", 'eu', ['Elbe']),
    ('oder', "l'Oder", 'eu', ['Oder']), ('vistule', 'la Vistule', 'eu', ['Vistula']),
    ('volga', 'la Volga', 'eu monde', ['Volga']), ('dniepr', 'le Dniepr', 'eu', ['Dnipro', 'Dnepre']),
    ('don', 'le Don', 'eu', ['Don'], (36, 46, 45, 55)), ('dniestr', 'le Dniestr', 'eu', ['Dniester']),
    ('po', 'le Pô', 'eu', ['Po'], (6, 44, 13, 46)), ('tage', 'le Tage', 'eu', ['Tajo', 'Tejo']),
    ('ebre', "l'Èbre", 'eu', ['Ebro']), ('douro', 'le Douro', 'eu', ['Duero']),
    ('guadalquivir', 'le Guadalquivir', 'eu', ['Guadalquivir']), ('tamise', 'la Tamise', 'eu', ['Thames'], (-3, 51, 1, 52.5)),
    ('oural', "l'Oural", 'eu', ['Ural'], (48, 45, 62, 56)), ('daugava', 'la Daugava (Dvina occidentale)', 'eu', ['Daugava']),
    ('dvina', 'la Dvina septentrionale', 'eu', ['Severnaya Dvina']),
    ('nil', 'le Nil', 'monde', ['Nile', 'Bahr el Jebel', 'El Bahr el Abyad', 'Albert Nile', 'Victoria Nile', 'Damietta Branch', 'Rosetta Branch']),
    ('amazone', "l'Amazone", 'monde', ['Amazonas']), ('mississippi', 'le Mississippi', 'monde', ['Mississippi']),
    ('missouri', 'le Missouri', 'monde', ['Missouri']), ('mackenzie', 'le Mackenzie', 'monde', ['Mackenzie'], (-140, 55, -100, 72)),
    ('yukon', 'le Yukon', 'monde', ['Yukon']), ('colorado', 'le Colorado', 'monde', ['Colorado'], (-120, 30, -104, 42)),
    ('riogrande', 'le Rio Grande', 'monde', ['Rio Grande'], (-110, 24, -95, 40)), ('parana', 'le Paraná', 'monde', ['Paraná']),
    ('orenoque', "l'Orénoque", 'monde', ['Orinoco']), ('congo', 'le Congo', 'monde', ['Congo', 'Lualaba']),
    ('niger', 'le Niger', 'monde', ['Niger']), ('zambeze', 'le Zambèze', 'monde', ['Zambezi']),
    ('orange', "l'Orange", 'monde', ['Orange'], (14, -32, 30, -26)), ('limpopo', 'le Limpopo', 'monde', ['Limpopo']),
    ('senegal', 'le Sénégal', 'monde', ['Sénégal', 'Bafing']), ('tigre', 'le Tigre', 'monde', ['Tigris', 'Dicle']),
    ('euphrate', "l'Euphrate", 'monde', ['Euphrates', 'Firat', 'Al Furat']), ('indus', "l'Indus", 'monde', ['Indus']),
    ('gange', 'le Gange', 'monde', ['Ganges']), ('brahmapoutre', 'le Brahmapoutre', 'monde', ['Brahmaputra', 'Yarlung', 'Dihang']),
    ('mekong', 'le Mékong', 'monde', ['Mekong', 'Lancang']), ('yangzi', 'le Yangzi Jiang (Yangtsé)', 'monde', ['Chang Jiang', 'Yangtze', 'Jinsha', 'Tongtian']),
    ('huanghe', 'le Huang He (fleuve Jaune)', 'monde', ['Huang']), ('amour', "l'Amour", 'monde', ['Amur', 'Heilong Jiang']),
    ('ob', "l'Ob", 'monde', ['Ob']), ('ienissei', "l'Ienisseï", 'monde', ['Yenisey']), ('lena', 'la Léna', 'monde', ['Lena']),
    ('murray', 'le Murray', 'monde', ['Murray']), ('syrdaria', 'le Syr-Daria', 'monde', ['Syr  Darya']),
    ('amoudaria', "l'Amou-Daria", 'monde', ['Amu  Darya']), ('irrawaddy', "l'Irrawaddy", 'monde', ['Ayeyarwady', 'Irrawaddy Delta']),
]

# carte de France (projection de Miller recadrée, plus fine)
FB = (-5.4, 41.2, 10.0, 51.3)
fx0, fy0 = proj(FB[0], FB[3]); fx1, fy1 = proj(FB[2], FB[1])
FS = 1000 / (fx1 - fx0)
FW, FH = 1000.0, round((fy1 - fy0) * FS, 1)
def projF(lon, lat): x, y = proj(lon, lat); return ((x - fx0) * FS, (y - fy0) * FS)
M = 30
topo10 = json.load(open(os.path.join(D, 'world-atlas-2.0.2/package/countries-10m.json')))
FR = countries(topo10, projF, 0.45, box=(-M, -M, FW + M, FH + M))
fr_terre = [{'id': k, 'd': path([[(round(x, 1), round(y, 1)) for x, y in r] for r in v])} for k, v in FR.items()]
VILLES = [('Paris', 2.352, 48.857), ('Lyon', 4.836, 45.764), ('Marseille', 5.381, 43.297), ('Bordeaux', -0.579, 44.838),
          ('Toulouse', 1.444, 43.605), ('Nantes', -1.554, 47.218), ('Strasbourg', 7.752, 48.573), ('Lille', 3.057, 50.629),
          ('Orléans', 1.909, 47.903), ('Rouen', 1.099, 49.443)]

def anchor(lines):
    """Point au milieu de la plus longue ligne : là où s'affiche le nom du fleuve trouvé."""
    best = max(lines, key=lambda l: sum(math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) for i in range(1, len(l))))
    tot = sum(math.hypot(best[i][0] - best[i - 1][0], best[i][1] - best[i - 1][1]) for i in range(1, len(best)))
    acc = 0
    for i in range(1, len(best)):
        s = math.hypot(best[i][0] - best[i - 1][0], best[i][1] - best[i - 1][1])
        if acc + s >= tot / 2: return [round(best[i][0], 1), round(best[i][1], 1)]
        acc += s
    return [round(best[0][0], 1), round(best[0][1], 1)]

fleuves = []
for spec in FLEUVES:
    k, n, z, names = spec[:4]; bb = spec[4] if len(spec) > 4 else None
    lines = []
    for src, nm, ls in RIV:
        if nm not in names: continue
        for l in ls:
            if bb: l = [p for p in l if bb[0] <= p[0] <= bb[2] and bb[1] <= p[1] <= bb[3]]
            if len(l) > 1: lines.append(l)
    if not lines: print('⚠ fleuve introuvable', k); continue
    o = {'k': k, 'n': n, 'z': z.split()}
    wl = [dp([proj(*p) for p in l], 0.08) for l in lines]
    if set(o['z']) & {'eu', 'monde'}: o['d'] = path(wl, False); o['at'] = anchor(wl)
    if 'fr' in o['z']:
        fl = []
        for l in lines:
            q = [projF(*p) for p in l if FB[0] - 1 <= p[0] <= FB[2] + 1 and FB[1] - 1 <= p[1] <= FB[3] + 1]
            if len(q) > 1: fl.append(dp(q, 0.35))
        o['df'] = path(fl, False); o['af'] = anchor(fl)
    fleuves.append(o)
    print(f"{k:14} {sum(len(l) for l in lines):5} pts → monde {len(o.get('d', ''))} car. · France {len(o.get('df', ''))} car.")

out = {
    'w': W, 'h': round(H, 1),
    'zones': {k: {'t': t, 'vb': vbox(b), **({'wrap': 1} if k == 'oc' else {})} for k, (t, b) in ZONES.items()},
    'pays': pays, 'fleuves': fleuves,
    'fr': {'w': FW, 'h': FH, 'terre': fr_terre, 'villes': [[n, *[round(v, 1) for v in projF(lo, la)]] for n, lo, la in VILLES]},
    'source': 'Natural Earth (domaine public) via world-atlas 2.0.2 (ISC) ; drapeaux : flag-icons 7.2.3 (MIT)',
}
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(OUT, 'w').write(s)
q = [p for p in pays if 'a2' in p]
print(len(pays), 'territoires,', len(q), 'États au jeu,', sum('cap' in p for p in q), 'capitales,', len(fleuves), 'fleuves ·', round(len(s) / 1024), 'Ko')
print('France :', len(fr_terre), 'pays,', round(sum(len(t['d']) for t in fr_terre) / 1024), 'Ko')
for zk in ZONES: print(zk, sum(zk in p.get('z', []) for p in q) if zk != 'monde' else len(q))

# drapeaux (SVG, chargés seulement quand la question les montre)
os.makedirs(FLAGS, exist_ok=True)
tot = 0
for p in q:
    src = os.path.join(flagdir, p['a2'] + '.svg')
    if os.path.exists(src): shutil.copyfile(src, os.path.join(FLAGS, p['a2'] + '.svg')); tot += os.path.getsize(src)
shutil.copyfile(os.path.join(D, 'flag-icons-7.2.3/package/LICENSE'), os.path.join(FLAGS, 'LICENCE-flag-icons.txt'))
print('drapeaux :', len(q), round(tot / 1024), 'Ko')
