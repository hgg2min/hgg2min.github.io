# Le plateau extérieur, à l'aube
from plateau import *

GD = np.load('/tmp/rendu/tex/gyros_d.npy')
CUISD = '/tmp/rendu/moteur/dehors.cuit'
AZ = 28.0  # azimut du soleil (degrés, depuis +x)
SOL = np.array(
    [
        math.cos(math.radians(AZ)) * math.cos(math.radians(5.5)),
        math.sin(math.radians(AZ)) * math.cos(math.radians(5.5)),
        math.sin(math.radians(5.5)),
    ]
)
ES = np.array([5.2, 2.9, 1.35]) * 2.5
KC = (0.34, 0.36, 0.42)


def ouvrir_dehors():
    m = Moteur('/tmp/rendu/moteur/dehors.bin')
    m('tournerciel', AZ - 90)
    m('forceciel', KC)
    portes(m, 0, 0)
    fusee_(m, -75, -75)
    m('groupe', 'rotor', *[mat34(np.eye(3) * GD[0][10], (GD[0][0], GD[0][1], 0.955))] * 2)
    m('cuire', CUISD, 40, 1, (-14, -14, -20), (14, 14, 6), 2.5)
    m('soleil', SOL, ES, 0.006)
    m('exterieur', SOL, ES, (0.17, 0.155, 0.13))
    return m


def zfus(t):
    return -75 + (10.5 * t * t if t > 0 else 0)


def flamme(m, t, p=(0, 0), force=70.0):
    """les neuf moteurs : volume de feu + lumière projetée"""
    zb = zfus(t)
    lon = 44.0 * min(1, max(0, (t + 0.05) / 0.35))
    v = 0.90 + 0.10 * math.sin(t * 61) * math.sin(t * 37 + 1)
    m('feu', (*p, zb), lon, force, t)
    z1 = zb - lon * 0.62
    seg = (
        [(zb - 1, zb - lon * 0.22, 1.0), (zb - lon * 0.22, zb - lon * 0.55, 0.75)]
        if zb > 6
        else [(max(zb, 0.5) + 1.0, max(zb, 0.5) + 2.2, 0.35 * min(1, max(0, (t - 0.25) / 1.2)))]
    )
    L = []
    for a, b, k in seg:
        a = max(a, 0.6)
        b = max(b, 0.3)
        L += [(*p, a, *p, b, *(np.array([1.0, 0.50, 0.17]) * 5200 * k * v), 1.4)]
    m('flammes', len(L), L)
