# Juste après le clic : les projecteurs claquent, les gyrophares partent, la mise au point file du bouton à la fusée, le pupitre sort du champ.
# s0b.py larg haut couches(n,g,d) dossier [focale du fond] [boite du bouton]
from plateau import *
from plans import alea, doux, cles_m, secousse
from s0_compo import flou_optique, poser

N = 27


def lampes(i):
    L = [1, 1, 1, 0.42, 0.85, 0.20, 0.55, 0.10, 0.04, 0.02]
    return L[i] if i < len(L) else 0.015


if __name__ == '__main__':
    W, H, ca, cgd, dos, foc = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5], float(sys.argv[6])
    bx = [float(q) for q in sys.argv[7].split(',')]
    os.makedirs(dos, exist_ok=True)
    port = H > W

    def couche(n, inter=cv2.INTER_AREA):
        a = np.load(f'/tmp/rendu/tex/{n}.npy').astype('f4')
        return cv2.resize(a, (W, H), interpolation=inter if a.shape[1] > W else cv2.INTER_CUBIC)

    n0 = couche(ca + '-n')
    g0, d0 = couche(cgd + '-g'), couche(cgd + '-d')
    hh, ww = np.load(f'/tmp/rendu/tex/{ca}-n.npy', mmap_mode='r').shape[:2]

    def bouton(k):  # le bouton enfoncé, recollé à sa place
        if k <= 0:
            return n0
        c = np.load(f'/tmp/rendu/tex/{ca}-a{k}.npy').astype('f4')
        full = np.load(f'/tmp/rendu/tex/{ca}-n.npy').astype('f4')
        x, y = int(round(bx[0] * ww)), int(round(bx[1] * hh))
        full[y : y + c.shape[0], x : x + c.shape[1]] = c[: hh - y, : ww - x]
        return cv2.resize(full, (W, H), interpolation=cv2.INTER_AREA)

    m = ouvrir_silo()
    m('taille', W, H)
    m('qualite', 5, 2, 44, 1)
    O = np.array([0, -21.83, -42.9])
    base = O + [0, 1, -math.tan(math.radians(3.5))]
    import time

    t0 = time.time()
    KB = [10, 10, 9, 6, 2, 0]
    kf = 0.5625 / 0.21 if port else 1.0  # même flou à l'image sur un téléphone tenu droit
    for i in range(0, N, int(sys.argv[8]) if len(sys.argv) > 8 else 1):
        t = i / 30
        t1 = t + 0.5 / 30
        e = doux(0.30, 0.95, t) ** 1.6
        e1 = doux(0.30, 0.95, t1) ** 1.6
        k = (1.0 * math.exp(-(((t - 0.13) / 0.10) ** 2)) + 0.35) * doux(0, 0.10, t)
        al = doux(0.16, 0.42, t)
        L = lampes(i)
        C = []
        for q, ee in ((t, e), (t1, e1)):
            p, v, r = secousse(
                O + [0, 1.55 * ee, 0.16 * ee], base + [0, 1.55 * ee, 0.16 * ee + 0.10 * ee], q, 41, 1.6, 0.004 * k, 0.0030 * k
            )
            C.append(cam(*regard(p, v, r), foc, W / H))
        m('lampes', (max(L, 0.30),) * 3, (max(L * L, 0.085),) * 3)
        gyros(m, t * 0.95 + 0.17, t1 * 0.95 + 0.17, 900.0 * al)
        m('brume', 0.0065 + 0.0025 * al, 0, 0, 0.012 + 0.014 * al, (0, 0, 0.02), t, 0.5)
        m('graine', i)
        m('camera', *C)
        f, z = m.image(f'/tmp/rendu/out/s0b{W}.raw')
        net = doux(0.18, 0.55, t)
        fond = flou_optique(f, W * 0.0018 * kf * (1 - net))
        w1 = 2 * math.pi * 1.05 * t
        gg, gd = max(0, math.cos(w1 - 1.9)) ** 6, max(0, math.cos(w1 - 4.1)) ** 6
        pup = bouton(KB[i] if i < len(KB) else 0) * [L * 0.93 + 0.07 * (1 - al * 0.6)] * 1
        pup[..., 3] = n0[..., 3]
        pup = pup.astype('f4')
        pup[..., :3] += (g0[..., :3] * gg + d0[..., :3] * gd) * al * 1.5
        # la caméra passe au-dessus du pupitre : il grossit et descend hors du cadre
        if e > 0.001 or net > 0.05:
            s = 1 + 1.05 * e
            dy = H * (0.52 if port else 0.50) * e
            M = np.array([[s, 0, W / 2 * (1 - s)], [0, s, H * 0.55 * (1 - s) + dy]], 'f4')
            s1 = 1 + 1.05 * e1
            dy1 = H * (0.52 if port else 0.50) * e1
            tr = max(1, int(abs(dy1 - dy) + abs(s1 - s) * H * 0.4))
            pup = cv2.warpAffine(
                pup, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE if e < 0.02 else cv2.BORDER_CONSTANT
            )
            pup = flou_optique(pup, W * 0.0046 * kf * net)
            if tr > 2:
                pup = cv2.blur(pup, (1, tr | 1))
        ex = 0.45 + 0.75 * doux(0.15, 0.5, t)
        a = developper(
            poser(fond, pup),
            ex,
            grain=0.006 + 0.004 * al,
            vign=0.30,
            contraste=1.18 - 0.06 * al,
            graine=i,
            anam=0.022 * al,
            force=0.06 + 0.02 * al,
        )
        Image.fromarray(a).save(f'{dos}/{i:04d}.jpg', quality=97, subsampling=0)
        print(i, round((time.time() - t0) / (i + 1), 1), flush=True)
    m.fin()
