# Le ciel et les nuages du haut de l'accueil : une seule image, calculée en grand (lumière brute, à développer ensuite avec accueil.py).
# python -I scripts/lance.py fixe.py ordinateur|telephone largeur hauteur passes sortie.npz
# Sorties : b = lumière ; z = part du ciel que les nuages laissent voir ; m = la même chose pour les seuls nuages de devant.
import sys, time
from film import *
import altitude, plateau3 as P

VUES = {'ordinateur': (6.0, 26.0), 'telephone': (4.0, 58.0)}  # la caméra regarde un peu au-dessus de l'horizon : (degrés, focale en mm)
DEVANT = 2920.0  # au-delà de cette distance, un nuage fait partie du fond
nom, W, H, n, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
el, focale = VUES[nom]
h = P.Haut()
h('etage', 3250.0)
h('soleil', P.SOLEIL3, P.ES3)
h('couverture', 0.40, 0.92, DEVANT - 4100, DEVANT + 1400)
h('epais', 0.095, 2.7)
h('amas', 0.60, 0, DEVANT + 75, 640, 165)
h('taille', W, H)
h('spp', 3)
h('cap', 0)
e = math.radians(el)
c = altitude.camh(
    (0, 650, 4675), (1, 0, 0), np.array([0, -math.sin(e), math.cos(e)]), np.array([0, math.cos(e), math.sin(e)]), focale, W / H
)
h('camera', c, c)
s = 0
v = [[], []]
for k in range(n):
    h('graine', 1000 + k)
    h('plan', DEVANT if k % 2 else 0)
    t = time.time()
    b, z = h.image(f'/tmp/rendu/out/fixe-{nom}.raw')
    s = s + b.astype('f4') / n
    v[k % 2].append(z.copy())
    print(nom, k, f'{time.time() - t:.0f} s', flush=True)
h.fin()
np.savez(out, b=s.astype('f2'), z=np.mean(v[0], 0).astype('f2'), m=np.mean(v[1] or v[0], 0).astype('f2'))
