# L'extérieur : dalle de béton, portes, mâts, gyrophares, plaine à l'aube
from exporter import *
from silo import *
from fusee import fusee
import mathutils


def pylone(p, h, l0, l1, m, r=0.06):
    S = []
    n = int(h / 2.6)
    C = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    L = lambda i: (l0 + (l1 - l0) * i / n) / 2
    Z = lambda i: h * i / n
    for i in range(n):
        for k in range(4):
            a, b = C[k], C[(k + 1) % 4]
            A = lambda c, j: (p[0] + c[0] * L(j), p[1] + c[1] * L(j), p[2] + Z(j))
            S += [
                (A(a, i), A(a, i + 1), r),
                (A(a, i), A(b, i), r * 0.55),
                (A(a, i), A(b, i + 1), r * 0.55),
                (A(b, i), A(a, i + 1), r * 0.55),
            ]
    return tubes('pylone', S, r, m, cotes=8)


def dehors(detail=None):
    neuf(64, 64, 1)
    f = fusee()
    f.location = (0, 0, -75)
    d = silo(0, tubes_lum=26, puissance=0, ouvert=False, galeries=(-19.0,))
    m = d['mats']
    acier, noir, gris, bande, jaune = (m[k] for k in ('acier', 'noir', 'gris', 'bande', 'jaune'))
    blanc = usure(mat('peinture', (0.55, 0.56, 0.56), 0.5), 1.5, 0.5, 0.05, (0.4, 0.65), 0.5, 0.004)
    rg = np.random.default_rng(2)
    dalles = []
    for v in range(4):
        dalles.append(
            usure(
                mat(f'dalle{v}', tuple(q * (0.9 + 0.07 * v) for q in (0.190, 0.178, 0.160)), 0.75),
                0.42 + 0.1 * v,
                0.95,
                0.20,
                (0.62, 0.92),
                0.42,
                0.018,
            )
        )
    pas = 5.0
    X0, Y0 = 9.75, 9.85
    for i in range(-8, 8):
        for j in range(-10, 8):
            x0, x1, y0, y1 = i * pas, (i + 1) * pas, j * pas, (j + 1) * pas
            for a, b, c, e in ([(x0, x1, y0, y1)] if (x1 <= -10 or x0 >= 10 or y1 <= -10 or y0 >= 10) else []):
                boite(
                    'dalle',
                    ((a + b) / 2, (c + e) / 2, -0.20 + rg.uniform(-0.008, 0.008)),
                    (b - a - 0.028, e - c - 0.028, 0.40),
                    dalles[rg.integers(0, 4)],
                    rot=(rg.uniform(-0.0012, 0.0012), rg.uniform(-0.0012, 0.0012), 0),
                )
    # couronne d'acier et de béton autour de la fosse
    for s in (-1, 1):
        boite('longrine', (s * 9.95, 0, -0.22), (0.5, 20.0, 0.62), acier, biseau=0.03)
        boite('longrine', (0, s * 9.95, -0.22), (20.4, 0.5, 0.62), acier, biseau=0.03)
        boite('bande', (s * 10.75, 0, 0.012), (0.95, 22.4, 0.024), bande)
        boite('bande', (0, s * 10.75, 0.012), (20.6, 0.95, 0.024), bande)
        for y in np.arange(-9.4, 9.5, 0.94):
            for q in (0, 1):
                tour('boulon', [(0.045, 0.085), (0.045, 0.125), (0, 0.13)], noir, 6, lisse=False).location = (
                    (s * 9.95, y, 0) if q == 0 else (y, s * 9.95, 0)
                )
    boite('sous_dalle', (0, -45 - 0, -0.62), (170, 70.2, 0.2), noir)
    boite('sous_dalle', (0, 45, -0.62), (170, 70.2, 0.2), noir)
    boite('sous_dalle', (-47.4, 0, -0.62), (75.2, 22, 0.2), noir)
    boite('sous_dalle', (47.4, 0, -0.62), (75.2, 22, 0.2), noir)
    # plaine et collines basses
    terre = usure(mat('terre', (0.120, 0.088, 0.048), 0.95), 0.11, 0.95, 0.25, (0.85, 1.0), 0.42, 0.10)
    R = np.concatenate([np.linspace(38, 120, 26), np.geomspace(128, 14000, 46)])
    n = 256
    V_, F_ = [], []
    from mathutils import noise

    for i, r in enumerate(R):
        for k in range(n):
            a = 2 * math.pi * k / n
            x, y = r * math.cos(a), r * math.sin(a)
            z = (
                -0.55
                + 0.55 * noise.noise((x * 0.02, y * 0.02, 1.0)) * min(1, (r - 38) / 30)
                + 0.12 * noise.noise((x * 0.13, y * 0.13, 5.0)) * min(1, (r - 38) / 10)
            )
            if r > 1800:
                q = min(1, (r - 1800) / 5000)
                z += q * max(0, 95 * (noise.fractal((x * 0.00033, y * 0.00033, 3.0), 0.9, 2.1, 6) + 0.35)) * 1.15
            V_.append((x, y, z))
    for i in range(len(R) - 1):
        for k in range(n):
            F_.append((i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n))
    objet('plaine', V_, F_, terre, True)
    # touffes d'herbe sèche au bord de la dalle
    paille = [mat('paille%d' % i, c, 0.9) for i, c in enumerate(((0.21, 0.155, 0.075), (0.15, 0.125, 0.058), (0.085, 0.095, 0.042)))]
    for q in range(3):
        V_, F_ = [], []
        for _ in range(1500):
            a = rg.uniform(0, 2 * math.pi)
            r = 44 + 95 * rg.random() ** 1.7
            x, y = r * math.cos(a), r * math.sin(a)
            t = rg.uniform(0.25, 0.8)
            if abs(x) < 41 and -51 < y < 41:
                continue
            z0 = (
                -0.55
                + 0.55 * noise.noise((x * 0.02, y * 0.02, 1.0)) * min(1, (r - 38) / 30)
                + 0.12 * noise.noise((x * 0.13, y * 0.13, 5.0)) * min(1, (r - 38) / 10)
                - 0.03
            )
            for _ in range(22):
                b = rg.uniform(0, 2 * math.pi)
                e = rg.uniform(0, 0.28) * t
                px, py = x + e * math.cos(b), y + e * math.sin(b)
                h_ = t * rg.uniform(0.5, 1.0)
                lx, ly = rg.normal(0, 0.28, 2) * h_
                w = 0.012 + 0.012 * rg.random()
                k = len(V_)
                V_ += [
                    (px - w * math.sin(b), py + w * math.cos(b), z0),
                    (px + w * math.sin(b), py - w * math.cos(b), z0),
                    (px + lx, py + ly, z0 + h_),
                ]
                F_.append((k, k + 1, k + 2))
        objet('herbe', V_, F_, paille[q])
    # bois au loin : des milliers d'arbres sombres
    vert = [mat('arbre%d' % i, c, 0.95) for i, c in enumerate(((0.030, 0.042, 0.018), (0.045, 0.052, 0.022), (0.058, 0.050, 0.026)))]
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    IV = np.array([v.co[:] for v in bm.verts])
    IF = np.array([[v.index for v in f_.verts] for f_ in bm.faces])
    bm.free()
    for q in range(3):
        n_ = 2300
        a = rg.uniform(0, 2 * math.pi, n_)
        r = 330 * (4.2 ** (rg.random(n_) ** 1.2))
        dens = np.array([noise.noise((math.cos(u) * 2.2, math.sin(u) * 2.2, v * 0.0016)) for u, v in zip(a, r)])
        g_ = dens > -0.22 + 0.25 * (r < 420)
        a, r = a[g_], r[g_]
        h_ = rg.uniform(4.5, 10.5, len(a))
        l_ = h_ * rg.uniform(0.32, 0.55, len(a))
        bos = 1 + 0.30 * rg.standard_normal((len(a), len(IV), 1))
        V_ = IV[None] * bos * np.stack([l_, l_, h_ * 0.55], 1)[:, None]
        V_ += np.stack([r * np.cos(a), r * np.sin(a), h_ * 0.42 - 0.8], 1)[:, None]
        F_ = (IF[None] + np.arange(len(a))[:, None, None] * len(IV)).reshape(-1, 3)
        objet('bois', V_.reshape(-1, 3).tolist(), F_.tolist(), vert[q])
    # mâts d'éclairage, paratonnerres, cuves, local technique
    d['mat'] = P_(lumineux('projo_mat', (1.0, 0.96, 0.90), 300.0), gl=2)
    for x, y in ((-33, 26), (33, 26), (-36, -30), (36, -30)):
        pylone((x, y, -0.1), 26, 1.9, 0.9, blanc, 0.055)
        n_ = Vector((-x, -y, -27)).normalized()
        t = n_.cross(Vector((0, 0, 1))).normalized()
        u = t.cross(n_).normalized()
        M = Matrix((t, u, n_)).transposed().to_4x4()
        for i in range(3):
            for j in range(2):
                p = Vector((x, y, 26.6)) + t * (i - 1) * 1.15 + u * (j - 0.5) * 0.85 + n_ * 0.6
                o = boite('phare', (0, 0, 0), (0.95, 0.65, 0.22), noir)
                o.matrix_world = Matrix.Translation(p - n_ * 0.12) @ M
                o = boite('verre', (0, 0, 0), (0.85, 0.55, 0.012), d['mat'])
                o.matrix_world = Matrix.Translation(p) @ M
        AIRES.append((tuple(Vector((x, y, 26.6)) + n_ * 0.75), tuple(n_), tuple(t * 1.55), tuple(u * 0.75), (150, 144, 135), 1))
    for x, y in ((-58, 60), (64, 48)):
        pylone((x, y, -0.3), 62, 4.2, 1.0, blanc, 0.10)
        tubes('pointe', [((x, y, 61), (x, y, 72), 0.09)], 0.1, gris)
    for i, (x, y) in enumerate(((30, 58), (36.5, 60), (43, 62))):
        tour(
            'cuve',
            [(0, 0)]
            + [(2.4, z) for z in (0.2, 3, 6, 9)]
            + [(2.4 * math.cos(t), 9 + 1.3 * math.sin(t)) for t in np.linspace(0.1, math.pi / 2, 9)],
            blanc,
            48,
        ).location = (x, y, -0.3)
    boite('local', (-34, 52, 1.7), (17, 9, 4.2), dalles[1], biseau=0.05)
    boite('toit', (-34, 52, 3.95), (17.8, 9.8, 0.35), acier, biseau=0.04)
    for x in (-39.5, -34, -28.5):
        boite('porte_local', (x, 47.46, 1.2), (2.4, 0.08, 2.9), gris)
    tubes(
        'conduite',
        [
            ((-12.5, 13.5, 0.55), (-60, 40, 0.55), 0.22),
            ((-12.8, 14.6, 0.5), (-60, 41.2, 0.5), 0.13),
            ((12.5, 13.5, 0.55), (31, 55, 0.55), 0.2),
        ],
        0.2,
        gris,
        cotes=24,
    )
    # gyrophares sur leurs potelets
    d['gyros'] = []
    pos = [(-12.6, -11.6), (12.6, -11.6), (-12.6, 0.4), (12.6, 0.4), (-12.6, 11.8), (12.6, 11.8)]
    for i, (x, y) in enumerate(pos):
        g = i == detail
        tour(
            'potelet', [(0.10, 0), (0.10, 0.012), (0.036, 0.016), (0.036, 0.93), (0.085, 0.936), (0.085, 0.955), (0, 0.955)], jaune, 48
        ).location = (x, y, 0)
        e = 1.25
        r = gyrophare((x, y, 0.955), (0, 0, 1), e, None, 0.9 * i, 0, detail=g, tag=f'gy{i}')
        d['gyros'].append(r)
    return d


def sauver_gyros(d, fich):
    bpy.context.view_layer.update()
    gy = []
    for g in d['gyros']:
        m = g.parent.matrix_world
        c = m @ Vector((0, 0, 0.14))
        gy.append(
            [*c, *(m.to_3x3() @ Vector((0, 0, 1))).normalized(), *(m.to_3x3() @ Vector((1, 0, 0))).normalized(), g['phase'], m.to_scale().x]
        )
    np.save(fich, np.array(gy))


if __name__ == '__main__':
    d = dehors(0)
    r = d['gyros'][0]
    r.rotation_euler = (0, 0, 0)
    for m_ in ('gy_dome',):
        pass
    d['portes'][0].name = 'porteG'
    d['portes'][1].name = 'porteD'
    r.name = 'rotor'
    sauver_gyros(d, '/tmp/rendu/tex/gyros_d.npy')
    # dôme détaillé : vraie réfraction
    E = ciel_nishita(3.2, 0.0, 1.0)  # soleil dans la direction +x de l'image ; tournée à l'usage
    print('ciel', E.shape, E.mean((0, 1)), E.max((0, 1)))
    exporter('/tmp/rendu/moteur/dehors.bin', {'fusee': 'fusee', 'porteG': 'porteG', 'porteD': 'porteD', 'rotor': 'rotor'}, E)
    print(len(AIRES), 'lampes')
