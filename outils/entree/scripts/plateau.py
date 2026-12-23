# Le plateau de tournage : place les portes, la fusée, les gyrophares et la caméra pour un instant donné
from film import *

GY = np.load('/tmp/rendu/tex/gyros.npy')
AMB = np.array([1.0, 0.34, 0.035])


def mat34(R=np.eye(3), t=(0, 0, 0)):
    return np.concatenate([np.asarray(R, 'f8'), np.asarray(t, 'f8')[:, None]], 1).ravel()


def roty(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def portes(m, a0, a1):
    for n, x, s in (('porteG', -8.9, -1), ('porteD', 8.9, 1)):
        m('groupe', n, mat34(roty(s * math.radians(a0)), (x, 0, -0.35)), mat34(roty(s * math.radians(a1)), (x, 0, -0.35)))


def fusee_(m, z0, z1, p0=(0, 0), p1=(0, 0)):
    m('groupe', 'fusee', mat34(t=(*p0, z0)), mat34(t=(*p1, z1)))


def gyros(m, t0, t1, I=900.0, tr=1.05, G=GY, ouv=(11, 27), marche=None):
    v = []
    for i, g in enumerate(G):
        p, ax, X = g[:3], g[3:6], g[6:9]
        Y = np.cross(ax, X)
        s = 1 if i % 2 else -1
        e = I if marche is None else I * marche(i)
        d = [X * math.cos(g[9] + s * 2 * math.pi * tr * t) + Y * math.sin(g[9] + s * 2 * math.pi * tr * t) for t in (t0, t1)]
        v += [*p, *p, *d[0], *d[1], *(AMB * e), math.radians(ouv[0]), math.radians(ouv[1]), 0.17 * g[10]]
    m('gyros', len(G), v)


def trou(m, ang, L):
    """lumière du ciel par l'ouverture des portes"""
    g = 8.9 * (1 - math.cos(math.radians(min(ang, 90))))
    m('trou', *((-g, g, -8.7, 8.7, 0.3) if g > 0.02 else (0, 0, 0, 0, 0)), L)


CUIS = '/tmp/rendu/moteur/silo.cuit'


def ouvrir_silo():
    m = Moteur('/tmp/rendu/moteur/silo.bin')
    portes(m, 0, 0)
    fusee_(m, -75, -75)
    m('cuire', CUIS, 48, 2, (-7.4, -20.5, -79), (7.4, 7.4, -1.0), 1.3)
    return m
