"""La Terre des globes de l'accueil, en images nettes : à relancer seulement si une carte change (cartes.json).

  1. mkdir /tmp/geo && cd /tmp/geo && npm i world-atlas@2           (contours des pays : Natural Earth, domaine public)
  2. les 1024 tuiles d'altitude du niveau 5 dans un dossier, nommées x_y.png :
     https://s3.amazonaws.com/elevation-tiles-prod/terrarium/5/{x}/{y}.png
  3. python3 outils/parcours/terre.py <dossier des tuiles> /tmp/geo/node_modules/world-atlas/countries-50m.json
  4. node outils/parcours/generer.mjs                               (vignettes, après outils/build.mjs)

Écrit dans outils/assets/parcours/ (planisphères de 4096 × 2048, en gris) :
  terre-relief.webp   le relief éclairé (montagnes, plaines, fonds marins)
  terre-pays.png      un numéro par groupe de pays : deux pays toujours coloriés pareil portent le même numéro
  terre-bords.webp    la distance à la frontière ou à la côte la plus proche : le globe y trace des lignes fines à toutes les tailles
et outils/parcours/terre-cartes.json : pour chaque carte, la couleur de chaque numéro, et les traits (rideau de fer, routes, contour du Heartland).
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'assets', 'parcours')
L, H = 8192, 4096          # taille de calcul ; les images enregistrées font la moitié
PAS = 2                    # écart entre deux numéros de pays, pour rester lisible quel que soit le navigateur
PORTEE = 8                 # distance maximale gardée autour d'une frontière, en pixels de l'image enregistrée
# Le détail est choisi pour la taille du globe à l'écran (un pixel de calcul = 5 km, un point d'écran = 10 km) : tout ce qui est
# plus fin fourmille dès que le globe bouge. Les grandes formes restent franches, les rides et les îlots disparaissent.
RIDES = 3.0                # relief : plus petite bosse gardée, en pixels de calcul
COTES = 1.5                # côtes : même chose, pour les fjords et les caps
ILOT = 1200                # une île plus petite (en km²) n'est pas dessinée


def altitudes(dossier):
    """Altitude en mètres sur un planisphère L × H (les tuiles sont en projection de Mercator)."""
    n = 32
    merc = np.zeros((n * 256, n * 256), np.float32)
    for x in range(n):
        for y in range(n):
            t = np.asarray(Image.open(os.path.join(dossier, f'{x}_{y}.png')).convert('RGB'), np.float32)
            merc[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    lat = np.radians(90 - (np.arange(H) + 0.5) * 180 / H)
    lat = np.clip(lat, -math.radians(85.0), math.radians(85.0))
    v = (1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * n * 256 - 0.5
    v0 = np.clip(np.floor(v).astype(int), 0, n * 256 - 2)
    f = np.clip(v - v0, 0, 1)[:, None].astype(np.float32)
    z = merc[v0] * (1 - f) + merc[v0 + 1] * f
    # les tuiles s'arrêtent à 85° : au-delà, un fond plat (océan profond au nord, plateau de glace au sud)
    d = 90 - (np.arange(H) + 0.5) * 180 / H
    p = np.clip((np.abs(d) - 83.8) / 1.2, 0, 1)[:, None].astype(np.float32)
    return z * (1 - p) + np.where(d > 0, -3400, 2800)[:, None].astype(np.float32) * p


def relief(z):
    """Gris moyen = plat. Lumière du nord-ouest ; les fonds marins sont plus doux et plus sombres que les terres."""
    lat = np.radians(90 - (np.arange(H) + 0.5) * 180 / H)
    metre = 40075017 / L
    dx = metre * np.maximum(np.cos(lat), 0.18)[:, None]

    def eclairage(alt, force):
        gx = (np.roll(alt, -1, 1) - np.roll(alt, 1, 1)) / (2 * dx) * force
        gy = np.gradient(alt, axis=0) / metre * force
        return ((gx + gy) / np.sqrt(2 * (1 + gx * gx + gy * gy))).astype(np.float32)   # -0,7 à 0,7

    def doux(alt, rayon):
        return ndimage.gaussian_filter(alt, rayon, mode=('nearest', 'wrap'))

    terre, mer = np.maximum(z, 0), np.minimum(z, 0)
    simple = doux(terre, RIDES)
    haut = np.clip(simple / 5000, 0, 1) ** 0.6
    sol = 0.44 + 0.30 * eclairage(simple, 36) + 0.23 * eclairage(doux(terre, 2.1 * RIDES), 50) + 0.12 * eclairage(doux(terre, 11), 60) + 0.20 * haut
    fond = eclairage(doux(mer, 1.4 * RIDES), 20) + 0.6 * eclairage(doux(mer, 2.2 * RIDES), 26)
    prof = np.clip(-doux(mer, RIDES) / 6000, 0, 1) ** 0.55
    eau = 0.60 - 0.34 * prof + 0.11 * fond
    cote = np.clip(doux(z, COTES) / 30 + 0.5, 0, 1)
    return np.clip(eau * (1 - cote) + sol * cote, 0, 1)


def pays(fichier):
    """Lit les contours (TopoJSON) : {nom: [anneaux extérieurs]}, en degrés."""
    t = json.load(open(fichier, encoding='utf8'))
    ex, ey = t['transform']['scale']
    ox, oy = t['transform']['translate']
    arcs = []
    for a in t['arcs']:
        p = np.cumsum(np.array(a, np.float64), 0)
        arcs.append(np.stack([p[:, 0] * ex + ox, p[:, 1] * ey + oy], 1))

    def anneau(liste):
        bouts = []
        for i in liste:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            bouts.append(a if not bouts else a[1:])
        p = np.concatenate(bouts)
        # un pays à cheval sur le 180e méridien (Russie, Fidji) : longitudes continues, au-delà de 180° s'il le faut
        p[1:, 0] -= 360 * np.cumsum(np.round(np.diff(p[:, 0]) / 360))
        if abs(p[-1, 0] - p[0, 0]) > 180:   # l'Antarctique fait le tour du pôle : on ferme par le bord de l'image
            pole = math.copysign(90, p[:, 1].mean())
            p = np.concatenate([p, [[p[-1, 0], pole], [p[0, 0], pole]]])
        return p
    res = {}
    for g in t['objects']['countries']['geometries']:
        polys = [g['arcs']] if g['type'] == 'Polygon' else g.get('arcs', [])
        res.setdefault(g['properties']['name'], []).extend(anneau(p[0]) for p in polys)
    return res


def pixels(pts):
    return [((lon + 180) / 360 * L - 0.5, (90 - lat) / 180 * H - 0.5) for lon, lat in pts]


def aire(pts):
    x, y = pts[:, 0], pts[:, 1]
    return abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2


def masque(pts):
    m = Image.new('L', (L, H), 0)
    ImageDraw.Draw(m).polygon(pixels(pts), fill=1)
    return np.asarray(m, bool)


def simplifie(num):
    """Côtes trop découpées adoucies, îlots retirés. Le rayon est le même en kilomètres partout : par bandes, comme pour les distances."""
    terre, lisse = (num > 0).astype(np.float32), np.empty((H, L), bool)
    haut, marge = 32, math.ceil(4 * COTES)
    for y in range(0, H, haut):
        large = max(0.06, math.cos(math.radians(90 - (y + haut / 2) * 180 / H)))
        a, b = max(0, y - marge), min(H, y + haut + marge)
        bande = ndimage.gaussian_filter(terre[a:b], (COTES, COTES / large), mode=('nearest', 'wrap'))
        lisse[y:y + haut] = bande[y - a:y - a + haut] > 0.5
    iles, n = ndimage.label(lisse)
    pixel = (40030 / L) ** 2 * np.cos(np.radians(90 - (np.arange(H) + 0.5) * 180 / H))
    km2 = np.bincount(iles.ravel(), np.repeat(pixel, L), n + 1)
    lisse &= km2[iles] >= ILOT
    voisin = ndimage.grey_dilation(num, 9)   # une baie comblée prend la couleur du pays d'à côté
    return np.where(lisse, np.where(num > 0, num, voisin), 0).astype(num.dtype)


def distance(bord):
    """Distance à la frontière la plus proche, mesurée sur la sphère (en pixels de latitude) : une ligne a ainsi la même largeur
    partout et dans toutes les directions. Par bandes, parce qu'un pixel est de moins en moins large vers les pôles."""
    dist = np.empty((H, L), np.float32)
    haut, marge = 32, 2 * PORTEE + 4
    for y in range(0, H, haut):
        large = max(0.06, math.cos(math.radians(90 - (y + haut / 2) * 180 / H)))
        cote = min(L // 2, math.ceil(marge / large))
        a, b = max(0, y - marge), min(H, y + haut + marge)
        bande = np.pad(bord[a:b], ((0, 0), (cote, cote)), 'wrap')
        d = ndimage.distance_transform_edt(~bande, sampling=(1, large)) if bande.any() else np.full(bande.shape, 4 * PORTEE)
        dist[y:y + haut] = d[y - a:y - a + haut, cote:cote + L] + 0.5 * large
    return dist


def sphere(lon, lat):
    a, b = math.radians(lon), math.radians(lat)
    return np.array([math.cos(b) * math.cos(a), math.cos(b) * math.sin(a), math.sin(b)])


def dense(pts, courbe=False):
    """Ajoute des points le long d'un trait pour qu'il épouse la sphère ; une route maritime passe par ses étapes en courbe douce."""
    out = []
    if not courbe:
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(1, round(math.hypot(x1 - x0, y1 - y0) / 2))
            out += [[round(x0 + (x1 - x0) * k / n, 2), round(y0 + (y1 - y0) * k / n, 2)] for k in range(n)]
        return out + [[round(v, 2) for v in pts[-1]]]
    P = [sphere(*p) for p in pts]
    P = [2 * P[0] - P[1], *P, 2 * P[-1] - P[-2]]
    for i in range(1, len(P) - 2):   # courbe de Catmull-Rom « centripète » : jamais de boucle entre deux étapes proches
        p = P[i - 1:i + 3]
        t = np.cumsum([0] + [math.sqrt(np.linalg.norm(p[k + 1] - p[k])) for k in range(3)])
        n = max(2, round(math.degrees(np.linalg.norm(p[2] - p[1])) / 1.5))
        for u in t[1] + (t[2] - t[1]) * np.arange(n) / n:
            a = [((t[k + 1] - u) * p[k] + (u - t[k]) * p[k + 1]) / (t[k + 1] - t[k]) for k in range(3)]
            b = [((t[k + 2] - u) * a[k] + (u - t[k]) * a[k + 1]) / (t[k + 2] - t[k]) for k in range(2)]
            c = ((t[2] - u) * b[0] + (u - t[1]) * b[1]) / (t[2] - t[1])
            out.append([round(math.degrees(math.atan2(c[1], c[0])), 2), round(math.degrees(math.asin(c[2] / np.linalg.norm(c))), 2)])
    return out + [[round(v, 2) for v in pts[-1]]]


def main():
    tuiles, contours = sys.argv[1:3]
    cartes = json.load(open(os.path.join(ICI, 'cartes.json'), encoding='utf8'))

    r = relief(altitudes(tuiles))
    im = Image.fromarray((r * 255 + 0.5).astype(np.uint8)).resize((L // 2, H // 2), Image.LANCZOS)
    im.convert('RGB').save(os.path.join(SORTIE, 'terre-relief.webp'), quality=84, method=6)

    noms = pays(contours)
    ordre = sorted(((aire(a), n, a) for n, anneaux in noms.items() for a in anneaux), key=lambda x: -x[0])
    index = {n: i + 1 for i, n in enumerate(noms)}
    carte = Image.new('L', (L, H), 0)
    crayon = ImageDraw.Draw(carte)
    for _, n, a in ordre:
        for tour in (-360, 0, 360):
            if a[:, 0].min() + tour < 180 and a[:, 0].max() + tour > -180:
                crayon.polygon(pixels(a + [tour, 0]), fill=index[n])
    num = simplifie(np.asarray(carte))

    bord = np.zeros((H, L), bool)
    d = num != np.roll(num, -1, 1)
    bord |= d | np.roll(d, 1, 1)
    d = num[1:] != num[:-1]
    bord[1:] |= d
    bord[:-1] |= d
    dist = distance(bord).reshape(H // 2, 2, L // 2, 2).mean((1, 3)) / 2
    Image.fromarray((np.clip(dist / PORTEE, 0, 1) * 255 + 0.5).astype(np.uint8)).convert('RGB').save(os.path.join(SORTIE, 'terre-bords.webp'), quality=88, method=6)

    # couleur de chaque pays sur chaque carte ; les morceaux (Allemagne de l'Est…) et la région du Heartland découpent des pays
    couleur = {n: {} for n in ['mer', *noms]}
    decoupes = []
    for c, d in cartes.items():
        for teinte, liste in d.get('groupes', []):
            for p in liste:
                if p not in couleur:
                    sys.exit(f'pays inconnu dans {c} : {p}')
                couleur[p][c] = teinte
        decoupes += [(masque(z), c, teinte, p) for teinte, p, z in d.get('morceaux', [])] + [(masque(z), c, teinte, None) for teinte, z in d.get('regions', [])]
    grandes = {**{i: n for n, i in index.items()}, 0: 'mer'}
    num = num[1::2, 1::2]
    code = num.astype(np.int32)
    for k, (m, c, teinte, p) in enumerate(decoupes):
        m = m[1::2, 1::2]
        if p:
            m = m & (num == index[p])
        code[m] += 1000 * (1 << k)
    genres, numero = {}, np.zeros(code.shape, np.uint8)
    for v in np.unique(code):
        n, morceaux = grandes[int(v) % 1000], int(v) // 1000
        coul = dict(couleur[n])
        for k, (_, c, teinte, _) in enumerate(decoupes):
            if morceaux >> k & 1:
                coul[c] = teinte
        cle = (n == 'mer', tuple(sorted(coul.items())))
        if cle not in genres:
            genres[cle] = len(genres)
        numero[code == v] = genres[cle]
    if len(genres) * PAS > 255:
        sys.exit(f'{len(genres)} groupes : trop pour une image')
    Image.fromarray(numero * PAS).save(os.path.join(SORTIE, 'terre-pays.png'), optimize=True)

    res = {'pas': PAS, 'portee': PORTEE, 'mer': [i for (m, _), i in genres.items() if m], 'cartes': {}}
    for c, d in cartes.items():
        teintes = [dict(cle[1]).get(c, '').lstrip('#') for cle in genres]
        res['cartes'][c] = {'vue': d['vue'], 'teintes': ','.join(teintes).rstrip(',')}
        for k in ('regions', 'traits', 'routes'):
            if d.get(k):
                res['cartes'][c][k] = [dense(x[1] if k == 'regions' else x, k == 'routes') for x in d[k]]
    json.dump(res, open(os.path.join(ICI, 'terre-cartes.json'), 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
    print(len(genres), 'groupes de pays ;', *(f'{f} {os.path.getsize(os.path.join(SORTIE, f)) // 1024} Ko' for f in ('terre-relief.webp', 'terre-pays.png', 'terre-bords.webp')))


if __name__ == '__main__':
    main()
