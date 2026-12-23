# Le plateau d'altitude : la vue d'avion (haut) derrière, la fusée (moteur) devant
from altitude import *
from plateau import mat34

SOLEIL3 = soleil(203, 27)
ES3 = np.array([20, 18.6, 16.6])


def ouvrir_haut(couv=(0.40, 0.92, 1500, 7000)):
    h = Haut()
    h('soleil', SOLEIL3, ES3)
    h('couverture', *couv)
    return h


def panorama(h, p, f='/tmp/rendu/out/pano.raw', w=512):
    h('taille', w, w // 2)
    c = camh(p, (1, 0, 0), (0, 0, 1), (0, 1, 0), 24, 2)
    h('camera', c, c)
    h('panorama', f)
    assert h.p.stdout.readline().strip() == f
    return f


def ouvrir_fusee(ciel, cuis='/tmp/rendu/moteur/fusee.cuit', Es=None, nr=64):
    m = Moteur('/tmp/rendu/moteur/fusee.bin')
    m('ciel', ciel)
    m('cuire', cuis, nr, 1, (-6, -6, -4), (6, 6, 74), 6)
    m('soleil', SOLEIL3, ES3 * 0.88 if Es is None else Es, 0.006)
    return m
