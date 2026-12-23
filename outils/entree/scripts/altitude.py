# Pilote de la vue d'altitude
from film import *


class Haut(Moteur):
    def __init__(s):
        s.p = subprocess.Popen(['/tmp/rendu/moteur/haut'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        s('sol', '/tmp/rendu/refs/s2_pres.bin', -24000, 24000, 10)
        s('sol', '/tmp/rendu/refs/s2_large.bin', -38727, 35376, 50)


def camh(p, r, u, d, focale, asp, capteur=36.0):
    tx = capteur / 2 / focale
    return list(p) + list(r) + list(u) + list(d) + [tx, tx / asp]


def soleil(az, el):
    a, e = math.radians(az), math.radians(el)
    return np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)])


if __name__ == '__main__':
    q = sys.argv[1]
    W = int(sys.argv[2]) if len(sys.argv) > 2 else 640
    H = int(W / 1.6)
    h = Haut()
    h('taille', W, H)
    h('soleil', soleil(203, 27), (20, 18.6, 16.6))
    h('couverture', 0.40, 0.92, 1500, 7000)
    ims = []
    for v in q:
        if v == 'd':
            r = regard((0, 0, 5200), (300, 900, 0))
            c = camh(*r, 20, W / H)
        if v == 'h':
            r = regard((0, -200, 12000), (300, 3900, 0))
            c = camh(*r, 24, W / H)
        if v == 'e':
            r = regard((0, 1500, 4700), (0, 6500, 4250))
            c = camh(*r, 28, W / H)
        if v == 'f':
            r = regard((0, 3000, 4000), (0, 8000, 4100))
            c = camh(*r, 28, W / H)
        h('camera', c, c)
        a, z = h.image('/tmp/rendu/out/h.raw')
        ims.append(developper(a, float(sys.argv[3]) if len(sys.argv) > 3 else 0.0, grain=0.004, vign=0.1))
        print(v, a.mean((0, 1)))
    h.fin()
    k = min(2, len(ims))
    r = [np.concatenate((ims[i : i + k] + [np.zeros_like(ims[0])] * k)[:k], 1) for i in range(0, len(ims), k)]
    Image.fromarray(np.concatenate(r, 0)).save('/tmp/rendu/out/haut.jpg', quality=92)
