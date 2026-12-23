# Les plans du film. Usage : lance.py plans.py <plan> <larg> <haut> <début> <fin> <pas> <dossier>
from film import *
from scipy.interpolate import PchipInterpolator, CubicSpline

IPS = 30


def alea(t, g, f=1.0):
    """tremblement de caméra portée : plusieurs fréquences, jamais régulier"""
    r = np.random.default_rng(g)
    s = 0
    for k, a in ((1.0, 1.0), (1.73, 0.62), (2.91, 0.38), (4.7, 0.20), (7.3, 0.11)):
        s += a * math.sin(2 * math.pi * f * k * t * r.uniform(0.85, 1.15) + r.uniform(0, 6.28))
    return s / 1.4


def cles(*k):
    """courbe douce qui passe par des images clés (temps, valeur…)"""
    k = np.array(k, 'f8')
    return CubicSpline(k[:, 0], k[:, 1:], bc_type='natural')


def cles_m(*k):
    k = np.array(k, 'f8')
    return PchipInterpolator(k[:, 0], k[:, 1:])


def doux(a, b, x):
    x = min(1, max(0, (x - a) / (b - a)))
    return x * x * (3 - 2 * x)


def secousse(p, v, t, g, f, dep, ang):
    """ajoute un tremblement à une position et à un point visé"""
    d = np.subtract(v, p)
    L = np.linalg.norm(d)
    return (
        np.add(p, [dep * alea(t, g + i, f) for i in range(3)]),
        np.add(v, [L * ang * alea(t, g + 5 + i, f * 1.15) for i in range(3)]),
        ang * 1.4 * alea(t, g + 9, f * 0.8),
    )


class Plan:
    n = 0
    KP = 1.7  # KP : focale du téléphone par rapport à celle de l'ordinateur

    def __init__(s, W, H):
        s.W, s.H, s.port = W, H, H > W

    def foc(s, f):  # en portrait on élargit : même champ vertical qu'un objectif un peu plus court
        return f * (s.KP if s.port else 1.0)


# ---------------- C : décollage vu du sol
class C(Plan):
    n = 107
    T0 = 17 / 30
    KP = 2.1

    def prep(s):
        import plateau2 as P

        s.P = P
        m = s.m = P.ouvrir_dehors()
        m('taille', s.W, s.H)
        m('qualite', 4, 2, 0, 1)
        m('lampes', (1, 1, 1), (0.5, 0.5, 0.5))
        m('qualfum', 0.8)
        m('fumeefine', 1, 0)
        s.vise = cles(
            (0.3, 0.6, 5.2),
            (0.9, 0.5, 6.0),
            (1.35, 0.4, 9.5),
            (1.8, 0.3, 21),
            (2.2, 0.2, 27.5),
            (2.6, 0.1, 24.5),
            (2.95, 0.0, 31),
            (3.4, 0.0, 53),
            (3.8, 0.0, 73),
            (4.3, 0, 90),
        )
        s.pos = cles(
            (0.3, 11.6, -32.5, 1.25), (1.3, 12.2, -34.5, 1.35), (2.4, 13.3, -38.0, 1.6), (3.2, 14.4, -40.5, 1.9), (4.3, 15.0, -42.0, 2.1)
        )
        s.f = cles_m((0.3, 27), (1.3, 25), (2.3, 21), (3.2, 20), (4.3, 21))
        s.ex = cles_m((0.3, -0.15), (1.5, -0.2), (2.45, -0.3), (2.85, -0.62), (3.4, -0.55), (4.3, -0.35))

    def camera(s, t):
        P = s.P
        zb = P.zfus(t)
        pres = math.exp(-(((zb - 6) / 38) ** 2)) if t > 0.2 else 0
        k = 0.10 + 0.25 * doux(0.3, 1.5, t) + 0.9 * pres
        p, v, r = secousse(s.pos(t), [*(s.vise(t)[:1]), 0, s.vise(t)[1]], t, 3, 1.15, 0.03 * (0.5 + k), 0.0065 * k + 0.0012)
        q = 0.0032 * k
        v = np.add(v, [40 * q * alea(t, 31 + i, 6.5) for i in range(3)])
        return cam(*regard(p, v, r + 0.012 * math.sin(t * 1.3 + 1)), s.foc(float(s.f(t)[0])), s.W / s.H)

    def image(s, i):
        P, m = s.P, s.m
        t = s.T0 + i / IPS
        t1 = t + 0.5 / IPS
        n = int(round((t + 0.1) * IPS))
        P.portes(m, 97, 97)
        P.fusee_(m, P.zfus(t), P.zfus(t1))
        P.gyros(m, t, t1, 500.0, G=P.GD)
        P.flamme(m, t)
        m('graine', i)
        m('champ', 0, f'/tmp/rendu/vol/c/f{n:03d}.vol', 1.6, 0.8, 0.09, 0.42)
        m('camera', s.camera(t), s.camera(t1))
        a, z = m.image(f'/tmp/rendu/out/plan-c{s.W}.raw')
        return developper(a, float(s.ex(t)[0]), grain=0.010, graine=i)


def angle(t):  # ouverture des portes, la même que dans la simulation de vapeur
    x = min(1, max(0, (t + 0.15) / 3.4))
    return 62 * x * x * (1.9 - 0.9 * x)


# ---------------- A : le bord du silo à l'aube, un gyrophare en gros plan, les portes se soulèvent derrière
class A(Plan):
    n = 51
    T0 = -0.4

    def prep(s):
        import plateau2 as P

        s.P = P
        m = s.m = P.ouvrir_dehors()
        m('taille', s.W, s.H)
        m('qualite', 10, 2, 0, 1)
        m('lampes', (1, 1, 1), (0.5, 0.5, 0.5))
        m('qualfum', 1.0)
        m('fumeefine', 1, 0)
        m('feu', (0, 0, -99), 0, 0, 0)
        m('flammes', 0)
        s.pos = cles((-0.45, -12.86, -13.02, 1.00), (0.2, -13.08, -12.94, 1.06), (0.8, -13.42, -12.76, 1.20), (1.35, -13.72, -12.58, 1.36))
        s.vise = cles((-0.45, -12.10, -9.6, 1.06), (0.3, -11.3, -8.2, 1.22), (0.9, -10.2, -6.0, 1.65), (1.35, -9.2, -4.4, 2.25))
        s.f = cles_m((-0.45, 40), (0.4, 38), (1.35, 31))
        s.net = cles_m((-0.45, 1.50), (0.25, 1.55), (0.42, 2.1), (0.62, 5.5), (0.8, 10.5), (1.35, 12.5))

    def camera(s, t):
        v0 = s.vise(t)
        if s.port:
            d = v0 - s.pos(t)
            v0 = v0 + np.array([d[1], -d[0], 0]) * 18 / float(s.f(t)[0]) / s.KP * 0.52 * doux(
                0.1, 1.25, t
            )  # téléphone : garder le gyrophare et les portes dans l'image
        p, v, r = secousse(s.pos(t), v0, t, 12, 0.9, 0.0025 + 0.004 * doux(-0.1, 0.4, t), 0.0012 + 0.0022 * doux(-0.15, 0.3, t))
        return cam(*regard(p, v, r - 0.02), s.foc(float(s.f(t)[0])), s.W / s.H, float(s.net(t)[0]), 3.2)

    def image(s, i):
        P, m = s.P, s.m
        t = s.T0 + i / IPS
        t1 = t + 0.5 / IPS
        n = int(round((t + 1.4) * IPS))
        P.portes(m, angle(t), angle(t1))
        P.fusee_(m, -75, -75)
        e = 0.25 + 0.75 * doux(-0.4, 0.1, t)
        P.gyros(m, t, t1, 620.0 * e, G=P.GD)
        m('graine', i)
        m('champ', 0, f'/tmp/rendu/vol/a/f{n:03d}.vol', 1.5, 0.8, 0.30, 0.34)
        g = P.GD[0]
        R = [
            np.array([[math.cos(q), -math.sin(q), 0], [math.sin(q), math.cos(q), 0], [0, 0, 1]]) * g[10]
            for q in (g[9] - 2 * math.pi * 1.05 * u for u in (t, t1))
        ]
        m('groupe', 'rotor', *[P.mat34(q, (g[0], g[1], 0.955)) for q in R])
        m('camera', s.camera(t), s.camera(t1))
        a, z = m.image(f'/tmp/rendu/out/plan-a{s.W}.raw')
        return developper(a, -0.32, grain=0.010, graine=i, anam=0.05, force=0.09)


# ---------------- B : dans le puits, on regarde les portes s'ouvrir au-dessus de la fusée
class B(Plan):
    n = 69
    T0 = 0.95
    KP = 1.6
    J = [
        ((7.1, 1.6, -21.0), (-0.86, -0.25, 0.30), 0.16, 0.20, 7.5, 2.2, 24, 0.80),
        ((-7.0, 2.4, -16.5), (0.80, -0.42, 0.10), 0.14, 0.20, 7.0, 2.2, 22, 1.05),
        ((-6.6, -3.4, -25.5), (0.80, 0.42, 0.35), 0.18, 0.18, 7.5, 2.0, 25, 1.45),
        ((5.9, 4.5, -13.0), (-0.70, -0.62, -0.05), 0.15, 0.20, 7.0, 2.2, 22, 1.30),
        ((6.3, -4.0, -17.5), (-0.72, 0.55, 0.30), 0.15, 0.20, 6.5, 2.0, 22, 1.95),
        ((-4.2, 6.2, -10.5), (0.45, -0.80, -0.15), 0.14, 0.2, 6.5, 2.0, 20, 1.75),
    ]

    def prep(s):
        import plateau as P

        s.P = P
        m = s.m = P.ouvrir_silo()
        m('taille', s.W, s.H)
        m('qualite', 5, 2, 44, 1)
        m('qualfum', 0.9)
        m('fumeefine', 1, 0)
        s.pos = cles((0.9, 3.0, -6.15, -34.5), (1.6, 2.75, -6.0, -32.2), (2.4, 2.2, -5.85, -28.0), (3.3, 1.5, -5.7, -23.8))
        s.vise = cles((0.9, -0.9, 0.0, -12.0), (1.6, -0.7, 0.2, -9.0), (2.4, -0.2, 0.5, -5.0), (3.3, 0.3, 1.0, -1.5))
        s.r = cles((0.9, -0.16), (1.7, -0.09), (2.5, 0.03), (3.3, 0.10))
        s.ex = cles_m((0.9, 1.0), (1.6, 0.75), (2.3, 0.25), (3.3, -0.35))

    def camera(s, t):
        k = 0.35 + 1.0 * math.exp(-(((t - 1.05) / 0.22) ** 2)) + 0.35 * doux(1.6, 3.0, t)
        p, v, r = secousse(s.pos(t), s.vise(t), t, 21, 1.2, 0.02 * k, 0.0045 * k)
        return cam(*regard(p, v, r + float(s.r(t)[0])), s.foc(16.5), s.W / s.H)

    def image(s, i):
        P, m = s.P, s.m
        t = s.T0 + i / IPS
        t1 = t + 0.5 / IPS
        a0, a1 = [angle(q) * (1 + 0.42 * doux(1.15, 3.1, q)) for q in (t, t1)]
        n = int(round((t + 1.4) * IPS))
        P.portes(m, a0, a1)
        P.gyros(m, t, t1, 260.0)
        o = doux(3, 62, a0)
        L = np.array([3.2, 4.0, 5.6]) * (0.8 + 0.3 * o)
        P.trou(m, a0, L)
        m('soleil', (0.42, -0.30, 1.0), np.array([26, 21, 15]) * doux(4, 22, a0), 0.02)
        fl = 0.10 if i < 7 and (i // 2) % 2 else 0.0
        m('lampes', (0.30 + fl,) * 3, (0, 0, 0))
        m('graine', i)
        m('brume', 0.009, 0.020, -30, 0.032, (0, 0, 0.02), t * 1.0, 0.5)
        m('jets', len(s.J), [[*p, *nv(d), *q] for p, d, *q in s.J])
        m('champ', 0, f'/tmp/rendu/vol/a/f{n:03d}.vol', 1.0, 0.8, 0.30, 0.34)
        m('camera', s.camera(t), s.camera(t1))
        a, z = m.image(f'/tmp/rendu/out/plan-b{s.W}.raw')
        return developper(a, float(s.ex(t)[0]), grain=0.010, graine=i, anam=0.04, force=0.08)


# ---------------- D : caméra accrochée à la fusée, puis larguée ; elle bascule, voit partir la fusée et découvre HGG
class D(Plan):
    n = 206
    UR = 1.5
    ETG = 3250.0
    Z0 = 4400.0
    YF = 620.0
    YL = 2920.0

    def prep(s):
        import plateau3 as P
        from scipy.spatial.transform import Rotation as Ro, RotationSpline

        s.P = P
        h = s.h = P.Haut()
        h('etage', s.ETG)
        h('soleil', P.SOLEIL3, P.ES3)
        h('couverture', 0.40, 0.92, s.YL - 4100, s.YL + 1400)
        W, H = s.W, s.H
        s.bl = s.ETG + 1310
        s.lettres = False
        h('epais', 0.095, 2.7)
        pan = P.panorama(h, (0, 0, s.Z0 + 200))
        h('taille', W, H)
        m = s.m = P.ouvrir_fusee(pan)
        m('taille', W, H)
        m('qualite', 6, 2, 0, 1)
        # vitesse verticale de la caméra après le largage, intégrée une fois pour toutes
        v = cles_m(
            (0, 160), (0.10, 158), (0.45, 124), (1.0, 58), (1.7, 0), (2.3, -100), (2.9, -92), (3.4, -24), (3.9, -5), (4.6, -4), (5.7, -4)
        )
        x = np.linspace(0, 5.7, 1141)
        y = np.array([float(v(q)[0]) for q in x])
        s.zt = x
        s.zc = np.concatenate(([0], np.cumsum((y[1:] + y[:-1]) / 2 * np.diff(x))))
        s.lat = cles_m(
            (-0.2, 0.75, -3.3),
            (0, 0.75, -3.3),
            (0.35, 0.90, -4.0),
            (0.80, 1.5, -6.6),
            (1.10, 2.4, -11.5),
            (1.5, 5.0, -31.0),
            (1.95, 8.0, -46.0),
            (2.35, 7.0, 60.0),
            (2.9, 3.0, 400.0),
            (3.4, 0.5, 575.0),
            (3.95, 0.0, s.YF),
            (4.6, 0.0, s.YF + 16),
            (5.7, 0.0, s.YF + 43),
        )

        def M(pos, vise, roul=0):
            _, r, u, d = regard(pos, vise, math.radians(roul))
            return np.stack((r, u, d), 1)

        def E(el, az, roul):  # élévation, cap (0 = nord, + vers l'est), roulis
            a, e = math.radians(az), math.radians(el)
            d = np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])
            r = np.array([math.cos(a), -math.sin(a), 0])
            u = np.cross(r, d)
            c, q = math.cos(math.radians(roul)), math.sin(math.radians(roul))
            return np.stack((r * c + u * q, u * c - r * q, d), 1)

        K = [
            (0, M((0.75, -3.3, 56.6), (0.25, -2.3, 38))),
            (0.16, M((0.75, -3.3, 56.6), (0.25, -2.25, 38), -3)),
            (0.60, E(-52, 0, -22)),
            (1.00, E(-3, -6, -27)),
            (1.32, E(43, -8, -20)),
            (1.68, E(66, -8, -10)),
            (2.05, E(66, -4, 0)),
            (2.50, E(35, 3, 7)),
            (2.98, E(5, 3, 4)),
            (3.45, E(0.6, 0.4, 0.6)),
            (3.95, E(1.1, 0, 0)),
            (4.6, E(1.4, 0, 0)),
            (5.7, E(1.75, 0, 0)),
        ]
        for i, (t, q) in enumerate(K):
            if np.linalg.det(q) < 0:
                q[:, 2] *= 1
        s.sg = np.linalg.det(K[0][1])
        s.rot = RotationSpline([k[0] for k in K], Ro.from_matrix([k[1] * np.array([1, 1, s.sg]) for k in K]))
        s.R0 = K[0][1]
        s.f = cles_m((0, 17), (0.6, 17), (1.6, 19), (2.4, 23), (3.2, 27.0), (4.6, 28.0), (5.7, 28.6))
        s.ex = cles_m((-1.7, -0.45), (0.5, -0.50), (1.2, -0.62), (1.9, -0.55), (2.6, -0.42), (4.6, -0.30), (5.7, -0.27))

    def fusee(s, u):
        return s.Z0 + 122.5 * u + 12.5 * u * u

    def cam_(s, u):
        """position dans le repère de la fusée, position dans le monde, axes, focale"""
        W, H = s.W, s.H
        t = u - s.UR
        zf = s.fusee(u)
        vib = 1.0 if t < 0 else math.exp(-t / 0.05)
        L = s.lat(t) if t > 0 else np.array([0.75, -3.3])
        zw = zf + 56.6 if t < 0 else s.fusee(s.UR) + 56.6 + float(np.interp(t, s.zt, s.zc))
        o = np.array([L[0], L[1], zw - zf])
        o = o + 0.006 * vib * np.array([alea(u, 60 + i, 9.0) for i in range(3)])
        R = s.R0.copy() if t < 0 else s.rot(t).as_matrix() * np.array([1, 1, s.sg])
        choc = math.exp(-max(0, t) / 0.16) * (1 if t > 0 else 0)
        fin = doux(2.6, 3.8, t)
        lo = 0.62 + 1.58 * doux(0.80, 1.45, t) - 1.0 * doux(1.95, 3.1, t)
        a = 0.0022 * vib + 0.010 * choc + 0.0020 * (1 - fin) + 0.0007
        w = [a * alea(u, 70 + i, (8.5 if t < 0.3 else 1.1)) for i in range(3)]
        if t < 0:
            w[2] += 0.05 * math.sin(u * 1.5 - 0.6)
        r, up, d = R[:, 0], R[:, 1], R[:, 2]
        d2 = nv(d + r * w[0] + up * w[1])
        r2 = nv(r + up * w[2] - d2 * np.dot(r + up * w[2], d2))
        up2 = np.cross(r2, d2) if np.dot(np.cross(r, d), up) > 0 else np.cross(d2, r2)
        fo = float(s.f(max(0, t))[0])
        return o, o + np.array([0, 0, zf]), (r2, up2, d2), (fo * lo if s.port else fo)

    def image(s, i):
        P, h, m = s.P, s.h, s.m
        W, H = s.W, s.H
        u = i / IPS
        if not s.lettres and u - s.UR > 1.72:
            lu, lv, mg = np.load('/tmp/rendu/tex/lettres.npy')
            h('lettres', '/tmp/rendu/tex/lettres.sdf', (-lu / 2, s.YL, s.bl - mg), (1, 0, 0), (0, 0, 1), (0, -1, 0), lu, lv, 150)
            h('amas', 0.60, 0, s.YL + 75, lu / 2 - 100, 165)
            h('verre', 1, 1.46, 54, 0, *((0.0066, 0.0035, 0.0017, 0.72) if s.port else (0.0040, 0.0021, 0.0012, 0.65)))
            s.lettres = True  # le pied des lettres est pris dans un banc de nuages ; verre massif, un peu plus teinté sur téléphone pour rester lisible
        h('cap', -11 + 11 * doux(0, s.UR + 0.5, u))
        u1 = u + 0.5 / IPS
        A0, A1 = s.cam_(u), s.cam_(u1)
        h('graine', i)
        m('graine', i)
        px = math.acos(min(1, np.dot(A0[2][2], A1[2][2]))) * W * A0[3] / 36
        vite = px > 15
        h('taille', W // 2, H // 2) if vite else h('taille', W, H)
        h('finesse', 24 if vite else 0)
        h('spp', 6 if vite else int(min(5, max(2 if u < s.UR + 2 else 3, 2 + px / 14))))
        h('camera', camh_(A0, W / H), camh_(A1, W / H))
        fd = f'/tmp/rendu/out/fond-d{W}.raw'
        b, z = h.image(fd)
        vu = u - s.UR < 2.6
        flou = min(1.3, px / 45)
        if vite:
            b = np.maximum(cv2.resize(b, (W, H), interpolation=cv2.INTER_CUBIC), 0)
            z = cv2.resize(z, (W, H), interpolation=cv2.INTER_NEAREST)
            flou = 0.6  # la caméra pivote très vite : le décor file, on le calcule deux fois plus petit
        if flou > 0.35:
            b = cv2.GaussianBlur(b, (0, 0), flou)
            with open(fd, 'wb') as F:
                np.array([W, H], 'i4').tofile(F)
                b.astype('f4').tofile(F)
                z.astype('f4').tofile(F)
        if vu:
            v = 0.9 + 0.1 * math.sin(u * 61) * math.sin(u * 37 + 1)
            m('fond', fd)
            m('qualite', 12 if vite else 6, 2, 0, 1)
            m('feudoux', 1)
            m('feu', (0, 0, 0), 74, 60, u)
            m(
                'flammes',
                2,
                [
                    (0, 0, -1, 0, 0, -9, *(np.array([1.0, 0.52, 0.2]) * 1500 * v), 1.4),
                    (0, 0, -9, 0, 0, -26, *(np.array([1.0, 0.52, 0.2]) * 1100 * v), 1.6),
                ],
            )
            m('camera', cam(A0[0], *A0[2], A0[3], W / H), cam(A1[0], *A1[2], A1[3], W / H))
            b, z = m.image(f'/tmp/rendu/out/plan-d{W}.raw')
        return developper(b, float(s.ex(u - s.UR)[0]), grain=0.009, vign=0.12, graine=i)


def camh_(a, asp):
    tx = 18.0 / a[3]
    return [*a[1], *a[2][0], *a[2][1], *a[2][2], tx, tx / asp]


if __name__ == '__main__':
    if sys.argv[1] == 'S':  # le premier plan (bouton, alarme) a son propre script
        d = sys.argv[7]
        q = (
            ['paysage', 'paysagev', d, '32', '0.383,0.606,0.617,0.919']
            if int(sys.argv[2]) > int(sys.argv[3])
            else ['portrait', 'portraitv', d, '85.7', '0.186,0.582,0.814,0.824']
        )
        os.execv(sys.executable, [sys.executable, '-I', '/tmp/rendu/scripts/lance.py', 's0b.py', sys.argv[2], sys.argv[3], *q])
    nom, W, H, a, b, pas, dos = sys.argv[1], *[int(x) for x in sys.argv[2:7]], sys.argv[7]
    import time

    q = globals()[nom](W, H)
    b = min(b, q.n)
    os.makedirs(dos, exist_ok=True)
    q.prep()
    q.m('demifumee', 0 if 'fin' in sys.argv else 1)
    t0 = time.time()
    k = 0
    for i in range(a, b, pas):
        f = f'{dos}/{i:04d}.jpg'
        if os.path.exists(f) and '-f' not in sys.argv:
            continue
        im = q.image(i)
        Image.fromarray(im).save(f + '.tmp', 'JPEG', quality=97, subsampling=0)
        os.replace(f + '.tmp', f)
        k += 1
        print(nom, i, f'{(time.time() - t0) / k:.2f} s/image', flush=True)
    q.m.fin()
    if hasattr(q, 'h'):
        q.h.fin()
