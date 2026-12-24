# Développe le ciel du haut de l'accueil (fixe.py) et le range aux tailles du site : jour, nuit (même vue, lumière de lune et étoiles),
# et le contour des nuages de devant, qui bougent un peu plus que le fond.
# python -I scripts/lance.py accueil.py ordinateur|telephone entree.npz dossier
import sys
from film import *
from scipy import ndimage as nd

HORIZON = {'ordinateur': 0.621, 'telephone': 0.556}  # hauteur de l'horizon dans l'image (caméra de fixe.py)
TAILLES = {'ordinateur': (('-2x', 2560, 1600, 92), ('', 1600, 1000, 92)), 'telephone': (('', 1080, 2339, 90),)}
AZUR = (
    (0, 0.45, 0.8, 1.0),
    ((74, 141, 218), (118, 174, 233), (164, 205, 241), (190, 219, 242)),
)  # le bleu du ciel de l'accueil, de haut en bas


def modele(v, clair, n=5):
    """le ciel seul, sans nuages : une surface lisse ajustée sur les points dégagés"""
    h, w = clair.shape
    y, x = np.mgrid[-1 : 1 : h * 1j, -1 : 1 : w * 1j].astype('f4')
    B = np.stack([y**i * x**j for i in range(n) for j in range(3)], -1)
    p = np.argwhere(clair)
    p = p[np.random.default_rng(1).permutation(len(p))[:60000]]
    c, *_ = np.linalg.lstsq(B[p[:, 0], p[:, 1]], v[p[:, 0], p[:, 1]].astype('f8'), rcond=None)
    return np.maximum(B @ c, 0).astype('f4')


def nettoyer(b, z, m, hor):
    """retire les petits flocons détachés au-dessus de la mer de nuages"""
    h, w = z.shape
    e = w / 1440
    haut = np.arange(h)[:, None] < hor * h
    lab, n = nd.label(z < 0.985)
    t = nd.sum_labels(np.ones_like(z), lab, range(1, n + 1))
    petit = np.isin(lab, 1 + np.flatnonzero(t < 0.006 * h * w)) & haut
    ciel = modele(b, (z > 0.998) & haut & ~petit)
    k = cv2.GaussianBlur(cv2.dilate(petit.astype('u1'), np.ones((3, 3), 'u1'), iterations=int(5 * e)).astype('f4'), (0, 0), 1.6 * e)
    return b + k[..., None] * (ciel - b), z + k * (1 - z), m + k * (1 - m)


def relief(v, e):
    """un peu plus de modelé dans les nuages"""
    q = cv2.resize(
        cv2.GaussianBlur(cv2.resize(v, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA), (0, 0), 9 * e),
        (v.shape[1], v.shape[0]),
        interpolation=cv2.INTER_LINEAR,
    )
    return v + 0.42 * (v - q)


def jour(b, z, hor, e):
    h, w = z.shape
    v = developper(b, 0.16, grain=0, vign=0.06, contraste=1.27, sat=1.22).astype('f4')
    y = np.linspace(0, 1, h)[:, None]
    haut = np.clip((hor + 0.03 - y) / 0.06, 0, 1)
    s = z * haut
    fond = modele(v, (z > 0.998) & (y < hor))
    but = np.stack([np.interp(np.clip(y / hor, 0, 1), AZUR[0], [c[k] for c in AZUR[1]]) for k in range(3)], -1)
    v = v + (s * 0.75)[..., None] * (but - fond)
    q = relief(v, e)
    return v + (1 - s)[..., None] * (q - v)


def nuit(b, z, hor, e, expo=-2.75, noir=0.30):
    """« nuit américaine » : lumière de lune, ciel presque noir, étoiles là où rien ne cache le ciel"""
    h, w = z.shape
    y = np.linspace(0, 1, h)[:, None]
    ciel = z * np.clip((hor + 0.02 - y) / 0.05, 0, 1)
    g = b.mean(-1, keepdims=True)
    b = (g + (b - g) * 0.42) * np.array((0.66, 0.88, 1.36), 'f4')
    b = b * (1 - ciel * (1 - noir))[..., None]
    v = developper(b, expo, grain=0, vign=0.20, contraste=1.30, sat=1.0, force=0.05).astype('f4')
    v = v + (1 - ciel)[..., None] * (relief(v, e) - v)
    k = max(w / 3456, h / 2794)
    r = np.random.default_rng(12)
    n = int(1500 * w * h / (3456 * 2160) * (2.2 if h > w else 1))
    s = np.zeros((h, w, 3), 'f4')
    X, Y = r.uniform(4, w - 5, n), r.uniform(4, h * hor, n)
    L = np.minimum(0.16 * (1 - r.uniform(0, 1, n)) ** -0.62, 1.7)  # beaucoup d'étoiles faibles, peu de brillantes
    for x, yy, l in zip(X, Y, L):
        q = np.clip(1.15 - yy / (h * hor * 0.95), 0, 1)
        t = k * (0.75 + 0.42 * l)
        R = int(4 * t + 2)
        i, j = int(yy), int(x)
        Q, P = np.mgrid[max(0, i - R) : min(h, i + R + 1), max(0, j - R) : min(w, j + R + 1)]
        c = r.uniform(-1, 1)
        s[Q[0, 0] : Q[-1, 0] + 1, P[0, 0] : P[0, -1] + 1] += (np.exp(-((Q - yy) ** 2 + (P - x) ** 2) / (2 * t * t)) * l * q)[
            ..., None
        ] * np.array((1 + 0.10 * c, 1, 1 - 0.10 * c), 'f4')
    s *= np.clip((ciel - 0.93) / 0.07, 0, 1)[..., None]
    return 255 - (255 - np.clip(v, 0, 255)) * (1 - np.clip(s, 0, 1) * 0.92)


if __name__ == '__main__':
    f, entree, d = sys.argv[1:4]
    D = np.load(entree)
    b, z, m = [D[k].astype('f4') for k in 'bzm']
    hor = HORIZON[f]
    e = z.shape[1] / (1440 if f == 'ordinateur' else 640)
    b, z, m = nettoyer(b, z, m, hor)
    for nom, rendu in (('', jour), ('-nuit', nuit)):
        v = rendu(b, z, hor, e)
        v = v + np.random.default_rng(3).normal(0, 0.9, v.shape[:2]).astype('f4')[..., None]
        i = Image.fromarray((v + 0.5).clip(0, 255).astype('u1'))  # un grain invisible : sans lui, le dégradé du ciel ferait des bandes
        i.save(f'/tmp/rendu/fixe/{f}{nom}.png')
        for s, l, h, q in TAILLES[f]:
            (i if i.size == (l, h) else i.resize((l, h), Image.LANCZOS)).save(f'{d}/{f}-ciel{nom}{s}.webp', quality=q, method=5)
    a = Image.fromarray(((1 - np.clip(m, 0, 1)) * 255 + 0.5).astype('u1'))
    l, h = (1280, 800) if f == 'ordinateur' else (640, 1386)
    a = a.resize((l, h), Image.LANCZOS)
    Image.merge('RGBA', (*Image.new('RGB', (l, h), (255, 255, 255)).split(), a)).save(
        f'{d}/{f}-devant.webp', quality=60, alpha_quality=80, method=5
    )
