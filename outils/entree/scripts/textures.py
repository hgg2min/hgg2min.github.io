# Cartes de surface de la fusée (couleur, rugosité, relief) : un pixel = 6 mm, u = tour, v = hauteur
import numpy as np, os
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, zoom

D = '/tmp/rendu/tex/'
os.makedirs(D, exist_ok=True)
F = '/tmp/rendu/fontes/'
rng = np.random.default_rng(7)
R = 1.83
TOUR = 2 * np.pi * R
PX = 0.006
W = int(round(TOUR / PX))


def bruit(h, w, ech, oct=4, seed=0, etire=(1, 1)):
    """bruit fractal périodique en u, 0..1"""
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), 'f4')
    a = 1.0
    tot = 0
    for o in range(oct):
        nh = max(2, int(h / (ech * etire[0]) * 2**o) + 1)
        nw = max(2, int(round(w / (ech * etire[1]) * 2**o)))
        if nh > h or nw > w:
            break
        g = r.random((nh + 3, nw), dtype='f4')
        g = np.concatenate([g, g[:, :3]], 1)
        z = zoom(g, (h / nh, w / nw), order=1)[:h, :w]
        out += a * z
        tot += a
        a *= 0.5
    return out / tot


def police(taille, nom='archivo-5.3.1/package/files/archivo-latin-800-normal'):
    otf = F + 'archivo800.ttf'
    if not os.path.exists(otf):
        from fontTools.ttLib import TTFont

        f = TTFont(F + nom + '.woff2')
        f.flavor = None
        f.save(otf)
    return ImageFont.truetype(otf, taille)


def lettres(textes, larg_m, haut_m, chasse=1.0):
    """un mot par ligne, étiré à larg_m x haut_m, masque 0..1"""
    L, H = int(larg_m / PX), int(haut_m / PX)
    f = police(1200)
    im = Image.new('L', (2400, 1600), 0)
    d = ImageDraw.Draw(im)
    b = d.textbbox((0, 0), textes, font=f)
    d.text((100 - b[0], 100 - b[1]), textes, font=f, fill=255)
    im = im.crop((100, 100, 100 + b[2] - b[0], 100 + b[3] - b[1])).resize((L, H), Image.LANCZOS)
    return np.asarray(im, 'f4') / 255


def coque(nom, z0, z1, decor=None, blanc=(0.80, 0.805, 0.81), seed=1, sale=0.5, pas_soudure=2.35, rivets=()):
    H = int(round((z1 - z0) / PX))
    z = z1 - (np.arange(H) + 0.5) * PX  # ligne 0 = haut
    u = (np.arange(W) + 0.5) * PX
    alb = np.ones((H, W, 3), 'f4') * np.array(blanc, 'f4')
    rough = np.full((H, W), 0.34, 'f4')
    haut = np.zeros((H, W), 'f4')
    # variations très douces de la peinture
    n1 = bruit(H, W, 420, 4, seed)
    n2 = bruit(H, W, 60, 4, seed + 1)
    alb *= (0.965 + 0.06 * (n1 - 0.5) + 0.03 * (n2 - 0.5))[..., None]
    rough += 0.10 * (n1 - 0.5) + 0.06 * (n2 - 0.5)
    # soudures circulaires et viroles légèrement différentes
    k = np.arange(z0 + 1.1, z1, pas_soudure)
    teinte = np.ones(H, 'f4')
    bornes = np.concatenate([[z0], k, [z1]])
    for i in range(len(bornes) - 1):
        m = (z >= bornes[i]) & (z < bornes[i + 1])
        teinte[m] = 1 + rng.uniform(-0.012, 0.012)
    alb *= teinte[:, None, None]
    for zs in k:
        d = np.abs(z - zs)
        haut += (0.0012 * np.exp(-((d / 0.018) ** 2)))[:, None]
        alb *= (1 - 0.07 * np.exp(-((d / 0.010) ** 2)))[:, None, None]
        rough += (0.08 * np.exp(-((d / 0.03) ** 2)))[:, None]
    # tôle à peine gondolée : visible seulement dans les reflets
    onde = bruit(H, W, 230, 3, seed + 2) - 0.5
    haut += 0.0042 * onde
    # coulures verticales (humidité, suie)
    c = bruit(H, W, 26, 3, seed + 3, etire=(26, 1))
    c = np.clip((c - 0.56) / 0.3, 0, 1)
    c *= np.clip(bruit(H, W, 500, 2, seed + 4) * 1.7 - 0.45, 0, 1)
    alb *= (1 - sale * 0.17 * c)[..., None]
    rough += 0.12 * c * sale
    # poussière grise vers le bas
    bas = np.clip((9.0 - (z - z0)) / 9.0, 0, 1) ** 2.2
    s = np.clip(bruit(H, W, 160, 5, seed + 5) * 1.5 - 0.35, 0, 1)
    alb *= (1 - sale * 0.42 * bas[:, None] * s)[..., None]
    # rangées de fixations
    yy = np.arange(W) * PX
    for zr, pas in rivets:
        t = np.exp(-((((yy + pas / 2) % pas - pas / 2) / 0.007) ** 2))
        l = np.exp(-(((z - zr) / 0.007) ** 2))
        rv = l[:, None] * t[None]
        haut += 0.0022 * rv
        alb *= (1 - 0.16 * rv)[..., None]
    if decor:
        decor(alb, rough, haut, z, u)
    im = np.clip(alb, 0, 1)
    srgb = np.where(im <= 0.0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - 0.055)
    Image.fromarray((srgb * 255 + 0.5).astype('u1')).save(D + nom + '_c.png', compress_level=1)
    Image.fromarray((np.clip(rough, 0.05, 1) * 255).astype('u1')).save(D + nom + '_r.png', compress_level=1)
    hh = (haut - haut.min()) / (np.ptp(haut) + 1e-9)
    print(nom, alb.shape, 'relief', float(np.ptp(haut)))
    Image.fromarray((hh * 65535).astype('u2')).save(D + nom + '_h.png', compress_level=1)


def poser(alb, rough, masque, u_c, z_c, z, coul, r=0.38):
    H, L = masque.shape
    x0 = int(u_c / PX - L / 2)
    y0 = int((z[0] - z_c) / PX - H / 2)
    xs = (np.arange(L) + x0) % W
    ys = np.arange(H) + y0
    ok = (ys >= 0) & (ys < alb.shape[0])
    ii = np.ix_(ys[ok], xs)
    m = masque[ok][..., None]
    alb[ii] = alb[ii] * (1 - m) + np.array(coul, 'f4') * m * (0.9 + 0.2 * alb[ii] / 0.8 - 0.1)
    rough[ii] = rough[ii] * (1 - m[..., 0]) + r * m[..., 0]


ENCRE = (0.018, 0.020, 0.024)


def decor_booster(alb, rough, haut, z, u):
    for uc in (TOUR * 0.25, TOUR * 0.75):  # deux faces opposées
        for i, l in enumerate('HGG'):
            poser(alb, rough, lettres(l, 2.05 if l == 'H' else 2.12, 2.15), uc, 35.6 - i * 3.0, z, ENCRE)
    # petits marquages techniques
    f = police(60)
    for uc, zc, t in (
        (TOUR * 0.40, 14.2, 'B1062'),
        (TOUR * 0.12, 9.0, 'NO STEP'),
        (TOUR * 0.62, 21.5, 'LOX'),
        (TOUR * 0.60, 6.2, 'RP-1'),
        (TOUR * 0.90, 27.0, 'LOX'),
    ):
        im = Image.new('L', (400, 90), 0)
        ImageDraw.Draw(im).text((8, 8), t.replace('B1062', '39A-01'), font=f, fill=255)
        poser(alb, rough, np.asarray(im.resize((133, 30), Image.LANCZOS), 'f4') / 255, uc, zc, z, (0.06, 0.06, 0.065))
    # le réservoir d'oxygène glacé : givre mat au-dessus de 17 m
    g = np.clip((z - 17.0) / 0.25, 0, 1)[:, None] * np.clip(bruit(len(z), W, 90, 5, 77) * 1.6 - 0.45, 0, 1)
    alb += (0.05 * g)[..., None] * (1 - alb) * (alb.mean(-1, keepdims=True) > 0.4)
    rough += 0.22 * g
    haut += 0.0009 * g * bruit(len(z), W, 14, 3, 78)


def decor_etage2(alb, rough, haut, z, u):
    for uc in (TOUR * 0.25, TOUR * 0.75):  # petit drapeau tricolore
        L, H = 1.26, 0.84
        for i, c in enumerate(((0.012, 0.045, 0.26), (0.82, 0.82, 0.82), (0.62, 0.018, 0.03))):
            poser(alb, rough, np.ones((int(H / PX), int(L / 3 / PX)), 'f4'), uc + (i - 1) * L / 3, 53.9, z, c, 0.36)
    f = police(60)
    for uc, zc, t in ((TOUR * 0.42, 50.2, 'LOX FILL'), (TOUR * 0.08, 49.4, 'NO STEP'), (TOUR * 0.58, 52.8, 'RP-1')):
        im = Image.new('L', (420, 90), 0)
        ImageDraw.Draw(im).text((8, 8), t, font=f, fill=255)
        poser(alb, rough, np.asarray(im.resize((140, 30), Image.LANCZOS), 'f4') / 255, uc, zc, z, (0.06, 0.06, 0.065))


coque(
    'booster',
    2.4,
    41.0,
    decor_booster,
    seed=11,
    sale=0.8,
    rivets=((2.62, 0.09), (2.74, 0.09), (16.9, 0.075), (17.05, 0.075), (40.82, 0.06), (40.70, 0.06)),
)
coque('etage2', 47.6, 57.2, decor_etage2, seed=31, sale=0.25, rivets=((47.75, 0.06), (47.87, 0.06), (57.02, 0.06), (52.4, 0.075)))
# interétage en carbone : trame très fine
H = int(6.6 / PX)
yy, xx = np.mgrid[0:H, 0:W]
t = (((xx // 5 + yy // 5) % 2) * 0.5 + 0.25) * (0.7 + 0.6 * bruit(H, W, 120, 4, 51))
n = bruit(H, W, 300, 4, 52)
c = np.stack([0.030 + 0.012 * t + 0.010 * (n - 0.5)] * 3, -1)
c[..., 2] *= 1.06
z = 47.6 - (np.arange(H) + 0.5) * PX
h = 0.0016 * (n - 0.5)
r = 0.36 + 0.14 * (n - 0.5)
for zr in (41.12, 41.24, 47.36, 47.48, 44.3):
    rv = np.exp(-(((z - zr) / 0.007) ** 2))[:, None] * np.exp(-((((np.arange(W) * PX + 0.03) % 0.06 - 0.03) / 0.007) ** 2))[None]
    h = h + 0.002 * rv
    c = c + (0.05 * rv)[..., None]
s = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)
Image.fromarray((s * 255 + 0.5).astype('u1')).save(D + 'inter_c.png', compress_level=1)
Image.fromarray((np.clip(r, 0, 1) * 255).astype('u1')).save(D + 'inter_r.png', compress_level=1)
Image.fromarray(((h - h.min()) / np.ptp(h) * 65535).astype('u2')).save(D + 'inter_h.png', compress_level=1)
print('inter', float(np.ptp(h)))
