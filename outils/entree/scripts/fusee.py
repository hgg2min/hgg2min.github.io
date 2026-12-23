# La fusée : lanceur de type Falcon 9 (70 m), à nos couleurs. Base des tuyères en z = 0.
from base import *

R = 1.83


def ailette(m, parent, ang, z):
    """ailette grillagée repliée contre l'interétage"""
    V, F = [], []
    H, Lh, ep = 1.95, 1.42, 0.16

    def lame(p, q, e, prof):
        p, q = np.array(p, 'f8'), np.array(q, 'f8')
        d = q - p
        d /= np.linalg.norm(d)
        n = np.array([-d[1], d[0]]) * e / 2
        k = len(V)
        for a in (p - n, p + n, q + n, q - n):
            for s in (0, prof):
                V.append((s, a[0], a[1]))
        F.extend(
            [
                (k, k + 2, k + 3, k + 1),
                (k + 2, k + 4, k + 5, k + 3),
                (k + 4, k + 6, k + 7, k + 5),
                (k + 6, k, k + 1, k + 7),
                (k, k + 6, k + 4, k + 2),
                (k + 1, k + 3, k + 5, k + 7),
            ]
        )

    cont = [
        (-Lh / 2 + 0.12, 0),
        (Lh / 2 - 0.12, 0),
        (Lh / 2, 0.22),
        (Lh / 2, H - 0.30),
        (Lh / 2 - 0.28, H - 0.05),
        (0, H),
        (-Lh / 2 + 0.28, H - 0.05),
        (-Lh / 2, H - 0.30),
        (-Lh / 2, 0.22),
    ]
    for i in range(len(cont)):
        lame(cont[i], cont[(i + 1) % len(cont)], 0.045, ep)
    pas = 0.205

    def dans(x, y):
        if abs(x) > Lh / 2 or y < 0 or y > H:
            return False
        if y < 0.22 and abs(x) > Lh / 2 - 0.12 + (y / 0.22) * 0.12:
            return False
        if y > H - 0.30 and abs(x) > Lh / 2 - max(0, (y - (H - 0.30))) * 1.1:
            return False
        return True

    for s in (1, -1):
        for c in np.arange(-3, 5, pas * 1.414):
            pts = [(t, c + s * t) for t in np.linspace(-Lh / 2, Lh / 2, 141) if dans(t, c + s * t)]
            if len(pts) > 6:
                lame(pts[0], pts[-1], 0.016, ep * 0.92)
    o = objet('ailette', V, F, m, parent=parent)
    o.location = (math.cos(ang) * (R + 0.10), math.sin(ang) * (R + 0.10), z)
    o.rotation_euler = (0, 0, ang)
    return o


def jambe(m, m2, parent, ang):
    """jambe d'atterrissage repliée : coque effilée en carbone"""
    Z = np.concatenate([np.linspace(1.35, 2.2, 6), np.linspace(2.5, 10.6, 22), np.linspace(10.9, 11.7, 7)])
    V, F = [], []
    n = 25
    for z in Z:
        t = (z - 1.35) / 10.35
        l = 1.05 * (1 - t) ** 0.72 + 0.20
        ep = 0.50 * (1 - t) ** 0.55 + 0.16
        b = min(1, (z - 1.35) / 0.55)
        ep *= 0.55 + 0.45 * math.sqrt(1 - (1 - b) ** 2)
        h = min(1, (11.72 - z) / 0.5)
        l *= math.sqrt(max(0.02, 1 - (1 - h) ** 2))
        ep *= math.sqrt(max(0.05, 1 - (1 - h) ** 2))
        for j in range(n):
            s = -1 + 2 * j / (n - 1)
            a = s * l / R * 0.98
            pr = (1 - abs(s) ** 3.2) ** 0.55
            r = R + 0.015 + ep * pr
            V.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(len(Z) - 1):
        for j in range(n - 1):
            a = i * n + j
            F.append((a, a + 1, a + n + 1, a + n))
    F.append(tuple(reversed(range(n))))
    k = (len(Z) - 1) * n
    F.append(tuple(k + j for j in range(n)))
    o = objet('jambe', V, F, m, True, parent=parent)
    o.rotation_euler = (0, 0, ang)
    # joints de panneaux et vis de la coque
    for t, l in ((3.1, 0.74), (6.0, 0.52), (8.6, 0.33)):
        V2, F2 = [], []
        for j in range(41):
            s = -1 + 2 * j / 40
            u = (t - 1.35) / 10.35
            L = 1.05 * (1 - u) ** 0.72 + 0.20
            ep = 0.50 * (1 - u) ** 0.55 + 0.16
            a = s * L / R * 0.98
            r = R + 0.017 + ep * (1 - abs(s) ** 3.2) ** 0.55 + 0.002
            for d in (-0.011, 0.011):
                V2.append((r * math.cos(a), r * math.sin(a), t + d))
        for j in range(40):
            F2.append((2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1))
        q = objet('joint', V2, F2, m2, parent=parent)
        q.rotation_euler = (0, 0, ang)
    return o


def tuyere(mi, M, parent, x, y, ang=0.0):
    """un moteur : cloche lisse, cerclages fins, collecteur, tuyau d'échappement de la turbine, jupe souple"""
    p = [
        (0.46, 0),
        (0.452, 0.06),
        (0.425, 0.22),
        (0.385, 0.42),
        (0.325, 0.66),
        (0.25, 0.88),
        (0.175, 1.04),
        (0.14, 1.12),
        (0.15, 1.2),
        (0.19, 1.32),
        (0.20, 1.5),
    ]
    zs = [q[1] for q in p]
    rs = [q[0] for q in p]
    from scipy.interpolate import PchipInterpolator

    f = PchipInterpolator(zs, rs)
    n = 160

    def bande(z0, z1, m, e=0.011, k=26):
        z = np.linspace(z0, z1, k)
        o = tour('cloche', [(float(f(a)) + e, float(a)) for a in z], m, n, parent=parent)
        o.location = (x, y, 0)

    bande(0.0, 0.115, M['suie'], k=8)
    bande(0.115, 0.40, M['bas'], k=16)
    bande(0.40, 0.74, M['milieu'], k=18)
    bande(0.74, 1.40, M['haut'], k=26)
    for z, l, e in ((0.115, 0.007, 0.007), (0.40, 0.006, 0.006), (0.74, 0.006, 0.006)):  # cerclages
        r = float(f(z)) + 0.011
        o = tour(
            'cercle', [(r - 0.003, z - l), (r + e, z - l * 0.7), (r + e, z + l * 0.7), (r - 0.003, z + l)], M['haut'], n, parent=parent
        )
        o.location = (x, y, 0)
    z = np.linspace(0, 1.12, 40)
    o = tour('gorge', [(float(f(a)), float(a)) for a in z][::-1], mi, n, parent=parent)
    o.location = (x, y, 0)
    o = tour(
        'levre', [(0.459, 0), (0.468, -0.005), (0.477, -0.002), (0.479, 0.008), (0.474, 0.020), (0.468, 0.024)], M['suie'], n, parent=parent
    )
    o.location = (x, y, 0)

    def tuyau(P, r, m, c=28, evase=1.0):
        P = np.array(P, 'f8')
        t = np.linspace(0, 1, 60)
        k = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        k /= k[-1]
        Q = np.stack([PchipInterpolator(k, P[:, q])(t) for q in range(3)], 1)
        T = np.gradient(Q, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        U = np.cross(T, (0.3, 0.8, 0.1))
        U /= np.linalg.norm(U, axis=1, keepdims=True)
        W = np.cross(T, U)
        V, F = [], []
        for a in range(60):
            q = r * (1 + (evase - 1) * max(0, (t[a] - 0.82) / 0.18) ** 2)
            for b in range(c):
                w = 2 * math.pi * b / c
                V.append(tuple(Q[a] + (U[a] * math.cos(w) + W[a] * math.sin(w)) * q))
        for a in range(59):
            for b in range(c):
                F.append((a * c + b, a * c + (b + 1) % c, (a + 1) * c + (b + 1) % c, (a + 1) * c + b))
        o = objet('tuyau', V, F, m, True, parent=parent)
        o.location = (x, y, 0)
        o.rotation_euler = (0, 0, ang)

    tuyau(
        [(0.30, 0.10, 1.32), (0.385, 0.13, 1.12), (0.43, 0.145, 0.86), (0.485, 0.165, 0.55), (0.525, 0.18, 0.28), (0.545, 0.187, 0.06)],
        0.062,
        M['pot'],
        evase=1.22,
    )  # échappement de la turbine
    tuyau([(0.545, 0.187, 0.06), (0.541, 0.1855, 0.12), (0.535, 0.1835, 0.20)], 0.055, mi)
    tuyau(
        [(0.12, -0.27, 1.32), (0.15, -0.33, 1.05), (0.185, -0.395, 0.66), (0.20, -0.435, 0.30), (0.203, -0.443, 0.13)], 0.024, M['haut'], 16
    )  # arrivée du carburant
    for s_, r_ in ((0.55, 0.016), (-0.75, 0.011), (-1.0, 0.009)):
        tuyau(
            [
                (0.30 * math.cos(s_ * 3), 0.30 * math.sin(s_ * 3), 1.3),
                (0.335 * math.cos(s_ * 3 + 0.1), 0.335 * math.sin(s_ * 3 + 0.1), 0.9),
                (0.40 * math.cos(s_ * 3 + 0.16), 0.40 * math.sin(s_ * 3 + 0.16), 0.52),
                (0.445 * math.cos(s_ * 3 + 0.17), 0.445 * math.sin(s_ * 3 + 0.17), 0.13),
            ],
            r_,
            M['bas'],
            12,
        )
    r = 0.4635
    t = np.linspace(0, 2 * math.pi, 13)[:-1]
    o = tour(
        'collecteur',
        [(r + 0.019 * math.cos(a), 0.118 + 0.019 * math.sin(a)) for a in t] + [(r + 0.019, 0.118)],
        M['haut'],
        n,
        parent=parent,
    )
    o.location = (x, y, 0)
    # jupe souple ignifugée entre le moteur et le bouclier
    V, F = [], []
    m_ = 180
    h_ = 26
    rg = np.random.default_rng(int(abs(x * 991 + y * 377) * 10) + 1)
    ph = rg.uniform(0, 6.28, 6)
    for a in range(h_ + 1):
        u = a / h_
        for b in range(m_):
            w = 2 * math.pi * b / m_
            pli = math.sin(u * math.pi) * (
                0.010 * math.sin(7 * w + ph[0] + 2.2 * u)
                + 0.008 * math.sin(13 * w + ph[1] - 3 * u)
                + 0.005 * math.sin(29 * w + ph[2] + 5 * u)
                + 0.012 * math.sin(u * 15 + 0.8 * math.sin(3 * w + ph[3]))
            )
            r = 0.415 + (0.300 - 0.415) * (1 - u) ** 0.8 + pli
            V.append((r * math.cos(w), r * math.sin(w), 0.80 + 0.43 * u))
    for a in range(h_):
        for b in range(m_):
            F.append((a * m_ + b, a * m_ + (b + 1) % m_, (a + 1) * m_ + (b + 1) % m_, (a + 1) * m_ + b))
    o = objet('jupe_souple', V, F, M['toile'], True, parent=parent)
    o.location = (x, y, 0)


def fusee(parent=None):
    base = bpy.data.objects.new('fusee', None)
    bpy.context.scene.collection.objects.link(base)
    if parent:
        base.parent = parent
    mB = mat_carte('booster', 'booster', relief=0.0052)
    mE = mat_carte('etage2', 'etage2', relief=0.0048)
    mI = mat_carte('inter', 'inter', coat=0.5, relief=0.0026)
    coiffe = usure(mat('coiffe', (0.80, 0.805, 0.81), 0.28, coat=0.5, coat_r=0.08), 0.6, 0.10, 0.03, (0.24, 0.36), 0.8, 0.004)
    noir = usure(mat('carbone', (0.022, 0.023, 0.026), 0.4, coat=0.35), 1.4, 0.4, 0.05, (0.32, 0.55), 1.9, 0.004)
    metal = usure(mat('titane', (0.30, 0.285, 0.27), 0.42, 1.0), 6, 0.6, 0.12, (0.30, 0.6), 0.45, 0.003)
    sombre = usure(mat('fond', (0.035, 0.034, 0.034), 0.7), 5, 0.6, 0.3, (0.55, 0.85), 2.2, 0.01)
    blanc = usure(mat('blanc', (0.78, 0.785, 0.79), 0.4, coat=0.2), 3, 0.25, 0.05, (0.32, 0.5), 0.7, 0.003)
    niobium = usure(mat('tuyere', (0.17, 0.15, 0.14), 0.45, 1.0), 8, 0.7, 0.1, (0.3, 0.6), 0.35, 0.002)
    gorge = usure(mat('gorge', (0.06, 0.05, 0.045), 0.6, 0.8), 8, 0.5, 0.1, (0.45, 0.75), 0.4, 0.002)
    joint = mat('joint', (0.05, 0.05, 0.055), 0.6)
    # corps
    tour('booster', [(R, 2.4), (R, 41.0)], mB, 256, 2.4, 41.0, base)
    tour('inter', [(R + 0.004, 41.0), (R + 0.004, 47.6)], mI, 256, 41.0, 47.6, base)
    tour('etage2', [(R, 47.6), (R, 57.2)], mE, 256, 47.6, 57.2, base)
    for z, l in ((2.4, 0.05), (41.0, 0.045), (47.6, 0.05), (57.2, 0.04)):
        tour(
            'joint',
            [(R - 0.02, z - l), (R + 0.022, z - l * 0.8), (R + 0.022, z + l * 0.8), (R - 0.02, z + l)],
            joint if z != 57.2 else blanc,
            192,
            parent=base,
        )
    # coiffe (5,2 m) : ogive
    P = [(R, 57.2), (R + 0.012, 57.34)]
    P += [(R + (2.6 - R) * (0.5 - 0.5 * math.cos(math.pi * t)), 57.34 + 1.75 * t) for t in np.linspace(0.05, 1, 14)] + [
        (2.6, z) for z in np.linspace(59.6, 64.4, 5)
    ]
    for t in np.linspace(0.02, 1, 46):
        P.append((2.6 * (max(0.0, 1 - t**1.92)) ** 0.62, 64.4 + 5.75 * t))
    P[-1] = (0.0, 70.15)
    tour('coiffe', P, coiffe, 256, parent=base)
    for a in (0, math.pi):  # joint vertical des deux demi-coiffes
        pr = [(r + 0.006, z) for r, z in P[2:-1]]
        V, F = [], []
        for r, z in pr:
            for d in (-0.018, 0.018):
                V.append((r * math.cos(a) - d * math.sin(a), r * math.sin(a) + d * math.cos(a), z))
        for i in range(len(pr) - 1):
            F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        objet('fente', V, F, mat('fente', (0.35, 0.35, 0.36), 0.6), parent=base)
    # chemin de câbles et canalisations
    for a, l, e in ((0.0, 0.36, 0.13), (math.pi, 0.20, 0.09)):
        for z0, z1, m in ((3.2, 40.6, blanc), (47.9, 56.9, blanc)):
            o = boite(
                'gaine',
                (math.cos(a) * (R + e / 2 - 0.01), math.sin(a) * (R + e / 2 - 0.01), (z0 + z1) / 2),
                (e, l, z1 - z0),
                m,
                base,
                (0, 0, a),
                0.025,
            )
        for z in np.arange(4.2, 57, 1.55):
            if 40.6 < z < 48:
                continue
            boite(
                'bride',
                (math.cos(a) * (R + e / 2), math.sin(a) * (R + e / 2), z),
                (e + 0.03, l + 0.16, 0.055),
                blanc,
                base,
                (0, 0, a),
                0.008,
            )
        boite('gaine', (math.cos(a) * (R + e / 2), math.sin(a) * (R + e / 2), 44.3), (e, l, 6.2), noir, base, (0, 0, a), 0.02)
    # interétage : ailettes, boîtiers, propulseurs à gaz froid
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        ailette(metal, base, a, 44.4)
        boite('axe', (math.cos(a) * (R + 0.12), math.sin(a) * (R + 0.12), 44.28), (0.30, 0.86, 0.30), noir, base, (0, 0, a), 0.05)
        boite('verin', (math.cos(a) * (R + 0.08), math.sin(a) * (R + 0.08), 43.55), (0.20, 0.42, 1.0), noir, base, (0, 0, a), 0.06)
    for a in (0.35, math.pi - 0.35, math.pi + 0.35, -0.35):
        boite('gaz', (math.cos(a) * (R + 0.11), math.sin(a) * (R + 0.11), 46.55), (0.26, 0.5, 0.72), noir, base, (0, 0, a), 0.08)
        for s in (-0.13, 0.13):
            t = tour('buse', [(0.03, 0), (0.055, 0.10)], metal, 24, parent=base)
            t.location = (math.cos(a) * (R + 0.24) - math.sin(a) * s, math.sin(a) * (R + 0.24) + math.cos(a) * s, 46.6)
            t.rotation_euler = (0, rad(90), a)
    # petits équipements
    rng = np.random.default_rng(3)
    for _ in range(26):
        a = rng.uniform(0, 2 * math.pi)
        z = rng.choice([rng.uniform(3.4, 7), rng.uniform(15.5, 18), rng.uniform(38.5, 40.4), rng.uniform(48.2, 50), rng.uniform(55, 56.8)])
        if min(abs((a - q + math.pi) % (2 * math.pi) - math.pi) for q in (0, math.pi)) < 0.22:
            continue
        if (
            min(abs((a - q + math.pi) % (2 * math.pi) - math.pi) for q in [math.pi / 4 + k * math.pi / 2 for k in range(4)]) < 0.65
            and z < 12
        ):
            continue
        t = (rng.uniform(0.04, 0.10), rng.uniform(0.10, 0.34), rng.uniform(0.10, 0.42))
        boite('boitier', (math.cos(a) * (R + t[0] / 2), math.sin(a) * (R + t[0] / 2), z), t, blanc, base, (0, 0, a), 0.018)
    # base : jupe, bouclier, neuf moteurs, quatre jambes
    tour('jupe', [(R - 0.03, 1.30), (R + 0.03, 1.33), (R + 0.03, 2.33), (R, 2.4)], noir, 192, parent=base)
    tour('bouclier', [(0.0, 1.22), (1.2, 1.20), (R - 0.10, 1.24), (R - 0.02, 1.32)], sombre, 128, parent=base)
    Mt = dict(
        suie=usure(mat('t_suie', (0.030, 0.027, 0.025), 0.62, 0.7), 5, 0.6, 0.3, (0.45, 0.8), 0.7, 0.0015),
        bas=usure(mat('t_bas', (0.105, 0.088, 0.076), 0.42, 1.0), 4, 0.75, 0.22, (0.28, 0.58), 0.30, 0.0008),
        milieu=usure(mat('t_milieu', (0.150, 0.122, 0.100), 0.38, 1.0), 3.2, 0.7, 0.28, (0.24, 0.52), 0.30, 0.0008),
        haut=usure(mat('t_haut', (0.165, 0.160, 0.160), 0.36, 1.0), 4, 0.6, 0.25, (0.24, 0.5), 0.30, 0.0008),
        pot=usure(mat('t_pot', (0.105, 0.080, 0.062), 0.45, 1.0), 9, 0.8, 0.18, (0.32, 0.62), 0.35, 0.0008),
        toile=usure(mat('t_toile', (0.030, 0.030, 0.032), 0.85), 14, 0.5, 0.4, (0.7, 0.95), 3.5, 0.0015),
    )
    for k in range(9):
        w = k * math.pi / 4 + math.pi / 8
        x, y = (0, 0) if k == 8 else (1.27 * math.cos(w), 1.27 * math.sin(w))
        tuyere(gorge, Mt, base, x, y, 0.4 if k == 8 else w + math.pi * 0.62)
    fente = mat('fente2', (0.09, 0.09, 0.095), 0.5)
    for k in range(4):
        jambe(noir, fente, base, math.pi / 4 + k * math.pi / 2)
    return base


if __name__ == '__main__':
    vue = sys.argv[1] if len(sys.argv) > 1 else 'a'
    sc = neuf(900, 1200, 48)
    w = bpy.data.worlds.new('w')
    sc.world = w
    nt = noeuds(w)
    s = nt.nodes.new('ShaderNodeTexSky')
    s.sky_type = 'MULTIPLE_SCATTERING'
    s.sun_elevation = rad(7)
    s.sun_rotation = rad(250)
    s.sun_intensity = 0.6
    nt.links.new(s.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = 0.16
    fusee()
    boite('sol', (0, 0, -1.5), (900, 900, 1), usure(mat('sol', (0.30, 0.29, 0.28), 0.8), 0.2, 0.4, 0.1))
    if vue == 'a':
        camera((3, -30, 2.0), (0, 0, 22), 24)
    if vue == 'b':
        camera((1.5, -9.0, 0.6), (0.2, 0, 4.4), 24)
    if vue == 'c':
        camera((6, -13, 38), (0, 0, 44.5), 30)
    if vue == 'd':
        camera((0.55, -3.0, 55.5), (0.25, -1.9, 40), 18)
    rendre(f'fusee-{vue}.jpg')
