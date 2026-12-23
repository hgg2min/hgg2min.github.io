# Le silo : puits de béton de 78 m, galeries, portes battantes géantes, gyrophares
from base import *

RS = 7.6
FOND = -79.0
PX, PZ0, PZ1 = 4.2, -48.6, -36.4  # ouverture : demi-largeur, bas, haut


def morceaux(a, z0, z1, ouvert, marge=0.03):
    """tronçons verticaux d'un élément de paroi placé à l'angle a, sans traverser l'ouverture"""
    d = abs((a + math.pi / 2 + math.pi) % (2 * math.pi) - math.pi)
    if not ouvert or d > math.asin(PX / RS) + marge:
        return [(z0, z1)]
    return [(max(z0, lo), min(z1, hi)) for lo, hi in ((-1e9, PZ0 - 0.3), (PZ1 + 0.3, 1e9)) if min(z1, hi) - max(z0, lo) > 0.2]


AMBRE = (1.0, 0.36, 0.045)


def beton(nom='beton', coul=(0.27, 0.265, 0.255), ech=0.8):
    m = usure(mat(nom, coul, 0.8), ech, 0.75, 0.2, (0.62, 0.9), 0.52, 0.02)
    P_(m, coul=0.65, ccol=[coul[0] * 0.30, coul[1] * 0.27, coul[2] * 0.24])
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    L = nt.links  # coulures verticales
    t = tex_bruit(nt, 1, etire=(0.75, 0.75, 0.022))
    sp = nt.nodes.new('ShaderNodeSeparateColor')
    L.new(t.outputs[0], sp.inputs[0])
    r = nt.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value = 0.46
    r.inputs['From Max'].default_value = 0.85
    r.inputs['To Max'].default_value = 0.65
    L.new(sp.outputs[0], r.inputs[0])
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    anc = b.inputs['Base Color'].links[0].from_socket
    L.new(r.outputs[0], mx.inputs['Factor'])
    L.new(anc, mx.inputs[6])
    mx.inputs[7].default_value = (coul[0] * 0.30, coul[1] * 0.27, coul[2] * 0.24, 1)
    L.new(mx.outputs[2], b.inputs['Base Color'])
    return m


def rayures(nom, a=(0.72, 0.42, 0.02), b_=(0.02, 0.02, 0.022), pas=6.0, axe=(1, 0, 1), coord='Object'):
    """bandes jaunes et noires, écaillées"""
    m = mat(nom, a, 0.5, coat=0.1)
    P_(m, k=5 * pas / 36, bandes=1, bax=list(axe), bpas=pas, bcol=list(b_), r0=0.42, r1=0.6)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord')
    d = nt.nodes.new('ShaderNodeVectorMath')
    d.operation = 'DOT_PRODUCT'
    d.inputs[1].default_value = axe
    L.new(tc.outputs[coord], d.inputs[0])
    k = nt.nodes.new('ShaderNodeMath')
    k.operation = 'MULTIPLY'
    k.inputs[1].default_value = pas
    L.new(d.outputs['Value'], k.inputs[0])
    f = nt.nodes.new('ShaderNodeMath')
    f.operation = 'FRACT'
    L.new(k.outputs[0], f.inputs[0])
    g = nt.nodes.new('ShaderNodeMath')
    g.operation = 'GREATER_THAN'
    g.inputs[1].default_value = 0.5
    L.new(f.outputs[0], g.inputs[0])
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.inputs[6].default_value = (*a, 1)
    mx.inputs[7].default_value = (*b_, 1)
    L.new(g.outputs[0], mx.inputs['Factor'])
    n = tex_bruit(nt, 5 * pas / 6, coord)
    r = nt.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value = 0.66
    r.inputs['From Max'].default_value = 0.69
    L.new(n.outputs[0], r.inputs[0])
    m2 = nt.nodes.new('ShaderNodeMix')
    m2.data_type = 'RGBA'
    m2.inputs[7].default_value = (0.13, 0.12, 0.115, 1)
    L.new(mx.outputs[2], m2.inputs[6])
    L.new(r.outputs[0], m2.inputs['Factor'])
    L.new(m2.outputs[2], b.inputs['Base Color'])
    L.new(r.outputs[0], b.inputs['Metallic'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.invert = True
    bp.inputs['Strength'].default_value = 0.4
    bp.inputs['Distance'].default_value = 0.002
    L.new(r.outputs[0], bp.inputs['Height'])
    L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def lumineux(nom, coul, force):
    m = bpy.data.materials.new(nom)
    P_(m, type=1, emis=[c * force for c in coul])
    nt = noeuds(m)
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    e = nt.nodes.new('ShaderNodeEmission')
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    e.inputs[0].default_value = (*coul, 1)
    e.inputs[1].default_value = force
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def gyrophare(pos, axe=(0, 0, 1), ech=1.0, parent=None, phase=0.0, puissance=900, detail=False, tag='gyro'):
    """gyrophare : socle, dôme ambre, réflecteur tournant et son faisceau. Renvoie l'axe qui tourne."""
    g = bpy.data.objects.new(tag, None)
    bpy.context.scene.collection.objects.link(g)
    g.location = pos
    g.rotation_mode = 'QUATERNION'
    g.rotation_quaternion = Vector(axe).to_track_quat('Z', 'Y')
    g.scale = (ech,) * 3
    if parent:
        g.parent = parent
    M = bpy.data.materials
    noir = M.get('gy_noir') or usure(mat('gy_noir', (0.028, 0.028, 0.030), 0.42, coat=0.2), 18, 0.4, 0.05, (0.32, 0.55), 2.2, 0.001)
    acier = M.get('gy_acier') or usure(mat('gy_acier', (0.62, 0.61, 0.60), 0.25, 1.0), 25, 0.5, 0.05, (0.16, 0.42), 0.6, 0.0005)
    dome = M.get('gy_dome') or mat('gy_dome', (1.0, 0.30, 0.012), 0.06, transm=1.0, ior=1.49)
    if detail:
        dome = M.get('gy_dome3') or P_(mat('gy_dome3', (1.0, 0.30, 0.012), 0.06, transm=1.0, ior=1.49), type=3)
    miroir = M.get('gy_miroir') or mat('gy_miroir', (0.95, 0.93, 0.90), 0.06, 1.0)
    amp = M.get('gy_ampoule') or lumineux('gy_ampoule', (1.0, 0.62, 0.26), 700)
    n = 96 if detail else 32
    tour(
        'socle',
        [(0.0, 0), (0.118, 0), (0.122, 0.006), (0.122, 0.040), (0.114, 0.052), (0.100, 0.056), (0.100, 0.070), (0.0, 0.070)],
        noir,
        n,
        parent=g,
    )
    tour('bague', [(0.101, 0.052), (0.107, 0.054), (0.107, 0.074), (0.101, 0.077)], acier, n, parent=g)
    if detail:
        P = [(0.096, 0.072)]
        for i in range(90):  # nervures de lentille de Fresnel, moulées dans le plastique
            z = 0.076 + i / 89 * 0.128
            P.append((0.096 - 0.010 * (i / 89) + 0.0016 * abs(((i / 6) % 1) * 2 - 1), z))
        for t in np.linspace(0.05, 1, 22):
            P.append((0.0865 * math.cos(t * math.pi / 2), 0.204 + 0.034 * math.sin(t * math.pi / 2)))
        Q = [(max(0, r - 0.004), z - (0.004 if z > 0.204 else 0)) for r, z in P][::-1]
        tour('dome', P + Q, dome, 128, parent=g)
        for k in range(6):
            a = k * math.pi / 3
            v = tour('vis', [(0, 0.0045), (0.0052, 0.004), (0.0062, 0.0015), (0.0062, 0)], acier, 24, parent=g)
            v.location = (0.111 * math.cos(a), 0.111 * math.sin(a), 0.0525)
    else:
        tour('dome', [(0.096, 0.072), (0.088, 0.200), (0.080, 0.222), (0.058, 0.234), (0.0, 0.239)], dome, n, parent=g)
    rot = bpy.data.objects.new(tag + '_axe', None)
    bpy.context.scene.collection.objects.link(rot)
    rot.parent = g
    rot.rotation_euler = (0, 0, phase)
    rot['phase'] = phase
    V, F = [], []
    nu, nv = 40, 22  # demi-parabole métallique
    for i in range(nv + 1):
        for j in range(nu + 1):
            y = -0.062 + 0.124 * j / nu
            z = -0.055 + 0.110 * i / nv
            V.append((-0.030 + (y * y + z * z) / 0.10, y, 0.140 + z))
    for i in range(nv):
        for j in range(nu):
            a = i * (nu + 1) + j
            F.append((a, a + 1, a + nu + 2, a + nu + 1))
    objet('reflecteur', V, F, miroir, True, parent=rot)
    tour('ampoule', [(0, 0.116), (0.009, 0.120), (0.0115, 0.130), (0.0115, 0.148), (0.008, 0.158), (0, 0.161)], amp, 24, parent=rot)
    if puissance:
        s = lampe('faisceau', 'SPOT', (0.13, 0, 0.14), puissance, AMBRE, 0.05, angle=42, melange=0.75, parent=rot)
        s.rotation_euler = (0, rad(-90), 0)
        s.scale = (1 / ech,) * 3
    return rot


def porte(cote, mats, parent):
    """un battant : dalle de béton cerclée d'acier, poutres dessous. L'origine est la charnière."""
    b, acier, bande, noir = mats
    L = 8.9
    l = 17.6
    ep = 1.7
    s = -cote
    p = bpy.data.objects.new('porte', None)
    bpy.context.scene.collection.objects.link(p)
    p.location = (cote * L, 0, -0.35)
    p.rotation_mode = 'XYZ'
    if parent:
        p.parent = parent
    boite('dalle', (s * L / 2, 0, -0.38), (L - 0.12, l - 0.12, 0.70), b, p, biseau=0.03)
    boite('cadre', (s * L / 2, 0, -0.98), (L - 0.02, l, 0.62), acier, p, biseau=0.03)
    boite('nez', (s * (L - 0.05), 0, -0.52), (0.14, l + 0.02, 1.02), bande, p, biseau=0.015)
    for y in (-l / 2, l / 2):
        boite('chant', (s * L / 2, y, -0.52), (L, 0.10, 0.94), bande, p, biseau=0.012)
    for y in np.linspace(-l / 2 + 0.55, l / 2 - 0.55, 11):  # poutres en I
        boite('ame', (s * L / 2, y, -1.62), (L - 0.5, 0.07, 0.72), acier, p)
        boite('semelle', (s * L / 2, y, -1.98), (L - 0.4, 0.40, 0.055), acier, p, biseau=0.008)
    for x in (0.9, 3.2, 5.6, 8.1):
        boite('lisse', (s * x, 0, -1.55), (0.09, l - 0.8, 0.56), acier, p)
    for y in (-6.3, -2.1, 2.1, 6.3):  # charnières et vérins
        tubes('gond', [((0.0, y - 0.75, 0), (0.0, y + 0.75, 0))], 0.34, noir, p, 40)
        tubes('verin', [((s * 3.6, y, -1.9), (s * 0.55, y, -4.6), 0.17), ((s * 3.6, y, -1.9), (s * 1.9, y, -3.4), 0.10)], 0.1, acier, p, 24)
    return p


def grille(nom, r0, r1, z, a0, a1, m, parent=None):
    """caillebotis en anneau"""
    V, F = [], []

    def barre(p, q, n, e, h):
        k = len(V)
        for a in (p, q):
            for s in (-1, 1):
                for t in (0, -h):
                    V.append((a[0] + n[0] * s * e, a[1] + n[1] * s * e, z + t))
        F.extend([(k, k + 2, k + 6, k + 4), (k + 1, k + 5, k + 7, k + 3), (k, k + 4, k + 5, k + 1), (k + 2, k + 3, k + 7, k + 6)])

    n = max(8, int((a1 - a0) * r1 / 0.07))
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        c, s = math.cos(a), math.sin(a)
        barre((r0 * c, r0 * s), (r1 * c, r1 * s), (-s, c), 0.0025, 0.03)
    for r in np.arange(r0, r1, 0.11):
        for i in range(0, n, 3):
            a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * min(n, i + 3) / n
            barre((r * math.cos(a), r * math.sin(a)), (r * math.cos(b), r * math.sin(b)), (math.cos(a), math.sin(a)), 0.002, 0.012)
    return objet(nom, V, F, m, parent=parent)


def galerie(z, m, r0=4.0, a0=0.0, a1=2 * math.pi, parent=None):
    acier, jaune, noir = m
    grille('caillebotis', r0, RS, z, a0, a1, acier, parent)
    n = max(4, int(math.degrees(a1 - a0) / 9))
    A = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
    S = []
    P = lambda r, a, h: (r * math.cos(a), r * math.sin(a), z + h)
    fin = [a0 + (a1 - a0) * i / (n * 5) for i in range(n * 5 + 1)]
    for a in A:
        S.append((P(r0 + 0.05, a, -0.1), P(r0 + 0.05, a, 1.1), 0.021))
    for h, r in ((1.1, 0.024), (0.58, 0.016)):
        for i in range(len(fin) - 1):
            S.append((P(r0 + 0.05, fin[i], h), P(r0 + 0.05, fin[i + 1], h), r))
    if a1 - a0 < 6.2:
        for a in (a0, a1):
            S += [
                (P(r0, a, 1.1), P(RS, a, 1.1), 0.024),
                (P(r0, a, 0.58), P(RS, a, 0.58), 0.016),
                (P((r0 + RS) / 2, a, -0.1), P((r0 + RS) / 2, a, 1.1), 0.021),
            ]
    tubes('garde-corps', S, 0.02, jaune, parent, 10)
    tour('plinthe', [(r0, z + 0.005), (r0, z + 0.14)], jaune, 160, a0=a0, a1=a1, parent=parent)
    tour('rive', [(r0 - 0.03, z - 0.24), (r0 - 0.03, z + 0.01)], acier, 160, a0=a0, a1=a1, parent=parent)
    for a in A[::2]:
        c, s = math.cos(a), math.sin(a)
        o = boite('console', ((r0 + RS) / 2 * c, (r0 + RS) / 2 * s, z - 0.13), (RS - r0, 0.10, 0.20), acier, parent, (0, 0, a))


def silo(ang=0.0, galeries=(-19.0, -44.0, -62.0), tubes_lum=9.0, gyros=True, puissance=1400, trou=None, ouvert=True):
    d = {}
    b = beton()
    acier = usure(mat('acier', (0.115, 0.12, 0.125), 0.5, 0.85), 2.2, 0.6, 0.12, (0.34, 0.62), 0.5, 0.004)
    noir = usure(mat('noirci', (0.03, 0.03, 0.032), 0.5, 0.4), 3, 0.5, 0.1, (0.35, 0.6), 2, 0.004)
    jaune = usure(mat('jaune', (0.62, 0.36, 0.02), 0.45, coat=0.15), 7, 0.55, 0.08, (0.35, 0.6), 0.35, 0.002)
    gris = usure(mat('tuyau', (0.36, 0.37, 0.375), 0.42, 0.3), 3, 0.5, 0.06, (0.3, 0.6), 0.5, 0.003)
    rouge = usure(mat('rouge', (0.36, 0.025, 0.02), 0.45, coat=0.1), 4, 0.5, 0.06, (0.35, 0.6), 0.4, 0.003)
    bande = rayures('bande', pas=1.35, axe=(0.0, 1, 1))
    d['mats'] = dict(beton=b, acier=acier, noir=noir, jaune=jaune, gris=gris, bande=bande)
    # paroi : anneaux de coffrage
    P = []
    for z in np.arange(FOND, -2.4, 2.5):
        P += [(RS, z), (RS, z + 2.42), (RS + 0.035, z + 2.435), (RS + 0.035, z + 2.485)]
    P += [(RS, -1.0)]
    o = tour('paroi', P, b, 160)
    if ouvert:
        import bmesh

        bm = bmesh.new()
        bm.from_mesh(o.data)
        for co, no in (((PX, 0, 0), (1, 0, 0)), ((-PX, 0, 0), (1, 0, 0)), ((0, 0, PZ0), (0, 0, 1)), ((0, 0, PZ1), (0, 0, 1))):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
        bmesh.ops.delete(
            bm,
            geom=[
                q
                for q in bm.faces
                if abs(q.calc_center_median().x) < PX and PZ0 < q.calc_center_median().z < PZ1 and q.calc_center_median().y < 0
            ],
            context='FACES',
        )
        bm.to_mesh(o.data)
        bm.free()
    tour('radier', [(0, FOND), (RS + 0.1, FOND)], b, 64)
    # nervures, cerclages
    for k in range(20):
        a = (k + 0.5) * 2 * math.pi / 20
        for z0, z1 in morceaux(a, FOND, -2.5, ouvert):
            boite(
                'nervure',
                ((RS - 0.10) * math.cos(a), (RS - 0.10) * math.sin(a), (z0 + z1) / 2),
                (0.26, 0.34, z1 - z0),
                b,
                rot=(0, 0, a),
                biseau=0.04,
            )
    for z in np.arange(-7, FOND, -7.5):
        tour(
            'cerclage',
            [
                (RS, z - 0.32),
                (RS - 0.34, z - 0.32),
                (RS - 0.34, z - 0.27),
                (RS - 0.05, z - 0.27),
                (RS - 0.05, z + 0.27),
                (RS - 0.34, z + 0.27),
                (RS - 0.34, z + 0.32),
                (RS, z + 0.32),
            ],
            acier,
            128,
            lisse=False,
            **(
                dict(a0=-math.pi / 2 + math.asin(PX / RS) + 0.02, a1=1.5 * math.pi - math.asin(PX / RS) - 0.02)
                if ouvert and PZ0 < z < PZ1
                else {}
            ),
        )
    # tuyauteries verticales
    S = {gris: [], acier: [], rouge: []}
    rg = np.random.default_rng(5)
    for k in range(20):
        a0 = k * 2 * math.pi / 20
        for j in range(rg.integers(2, 6)):
            a = a0 + rg.uniform(-0.105, 0.105)
            r = rg.choice([0.035, 0.05, 0.08, 0.13])
            m = [gris, gris, acier, rouge][rg.integers(0, 4)] if r > 0.04 else gris
            rr = RS - 0.10 - r - rg.uniform(0, 0.12)
            for z0, z1 in morceaux(a, FOND, rg.choice([-3.0, -3.0, -11.0, -24.0]), ouvert):
                S[m].append(((rr * math.cos(a), rr * math.sin(a), z0), (rr * math.cos(a), rr * math.sin(a), z1), r))
    for m, s in S.items():
        tubes('tuyaux', s, 0.05, m, cotes=18)
    # échelle à crinoline
    a = math.radians(152)
    c, s = math.cos(a), math.sin(a)
    E = []
    for t in (-0.23, 0.23):
        E.append(
            (((RS - 0.42) * c - t * s, (RS - 0.42) * s + t * c, FOND), ((RS - 0.42) * c - t * s, (RS - 0.42) * s + t * c, -2.5), 0.024)
        )
    for z in np.arange(FOND, -2.6, 0.30):
        E.append(
            (
                ((RS - 0.42) * c + 0.23 * s, (RS - 0.42) * s - 0.23 * c, z),
                ((RS - 0.42) * c - 0.23 * s, (RS - 0.42) * s + 0.23 * c, z),
                0.012,
            )
        )
    tubes('echelle', E, 0.02, jaune, cotes=10)
    # réglettes d'éclairage : tubes blancs froids sur chaque cerclage
    if tubes_lum:
        lum = P_(lumineux('neon', (0.80, 0.90, 1.0), tubes_lum), gl=1)
        d['neon'] = lum
        for i, z in enumerate(np.arange(-10.8, FOND, -7.5)):
            for k in range(0, 20, 2):
                a = (k + (i % 2)) * 2 * math.pi / 20
                if (k * 7 + i * 3) % 11 == 0 or not morceaux(a, z - 0.6, z + 0.6, ouvert, 0.08):
                    continue
                c, q = math.cos(a), math.sin(a)
                AIRES.append(
                    (
                        ((RS - 0.280) * c, (RS - 0.280) * q, z),
                        (-c, -q, 0),
                        (-q * 0.0425, c * 0.0425, 0),
                        (0, 0, 0.71),
                        (0.80 * tubes_lum, 0.90 * tubes_lum, 1.0 * tubes_lum),
                    )
                )
                boite(
                    'reglette',
                    ((RS - 0.20) * math.cos(a), (RS - 0.20) * math.sin(a), z),
                    (0.10, 0.16, 1.55),
                    noir,
                    rot=(0, 0, a),
                    biseau=0.015,
                )
                boite('tube', ((RS - 0.262) * math.cos(a), (RS - 0.262) * math.sin(a), z), (0.03, 0.085, 1.42), lum, rot=(0, 0, a))
    d['proj'] = P_(lumineux('projecteur', (1.0, 0.97, 0.92), 230.0), gl=2)
    for z in (-33.0, -39.5, -46.0, -52.5):  # de part et d'autre de l'ouverture, cachés depuis la salle de tir
        for a in (rad(-90 - 66), rad(-90 + 66)):
            projecteur(d, a, z, -0.6)
    for z in (-31.5, -37.5):  # derrière la fusée : contre-jour dans la vapeur
        for a in (rad(52), rad(128)):
            projecteur(d, a, z, -2.2)
    for z in galeries:
        a0, a1 = (0, 2 * math.pi) if trou is None or z != trou[0] else (trou[1], trou[2])
        if z == -19.0:
            a0, a1 = rad(70), rad(215)
        if ouvert and PZ0 < z < PZ1:
            a0, a1 = rad(-90 + 62), rad(270 - 62)
        galerie(z, (acier, jaune, noir), 3.9, a0, a1)
    # bras ombilicaux
    for z, a, l in ((-22.0, 0.10, 1), (-29.5, 0.10, 1), (-52, math.pi + 0.1, 1)):
        c, s = math.cos(a), math.sin(a)
        n = 8
        T = []
        r0, r1 = 1.95, RS
        for y in (-0.45, 0.45):
            for h in (-0.45, 0.45):
                T.append(((r0 * c - y * s, r0 * s + y * c, z + h), (r1 * c - y * s, r1 * s + y * c, z + h), 0.045))
        for i in range(n):
            ra, rb = r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n
            for y in (-0.45, 0.45):
                T.append(((ra * c - y * s, ra * s + y * c, z - 0.45), (rb * c - y * s, rb * s + y * c, z + 0.45), 0.026))
                T.append(((ra * c - y * s, ra * s + y * c, z - 0.45), (ra * c - y * s, ra * s + y * c, z + 0.45), 0.026))
            for h in (-0.45, 0.45):
                T.append(((ra * c + 0.45 * s, ra * s - 0.45 * c, z + h), (rb * c - 0.45 * s, rb * s + 0.45 * c, z + h), 0.022))
        tubes('bras', T, 0.03, gris, cotes=10)
        boite('prise', (2.02 * c, 2.02 * s, z), (0.34, 0.8, 0.8), noir, rot=(0, 0, a), biseau=0.05)
        H = []
        for q, (y, h, rr) in enumerate(((-0.25, 0.1, 0.06), (0.05, -0.1, 0.09), (0.28, 0.16, 0.045))):
            pts = [(r0 + (r1 - r0) * t, y, z + h - 0.5 - 0.55 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 20)]
            H += [
                ((p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]), (o[0] * c - o[1] * s, o[0] * s + o[1] * c, o[2]), rr)
                for p, o in zip(pts, pts[1:])
            ]
        tubes('flexibles', H, 0.05, noir, cotes=14)
    # portes
    d['portes'] = [porte(c, (b, acier, bande, noir), None) for c in (-1, 1)]
    ouvrir(d, ang)
    boite('seuil', (0, 9.4, -0.9), (19.5, 1.2, 1.8), b)
    boite('seuil', (0, -9.4, -0.9), (19.5, 1.2, 1.8), b)
    # gyrophares intérieurs
    d['gyros'] = []
    if gyros:
        for z in (-5.2, -20.5, -37.0, -55.0):
            for k in range(4):
                a = math.radians(38 + 90 * k + (45 if z in (-20.5, -55.0) else 0))
                r = RS - 0.42
                boite('patte', ((RS - 0.2) * math.cos(a), (RS - 0.2) * math.sin(a), z - 0.03), (0.5, 0.3, 0.05), acier, rot=(0, 0, a))
                d['gyros'].append(gyrophare((r * math.cos(a), r * math.sin(a), z), (0, 0, 1), 1.55, None, (k * 1.7 + z) % 6.28, puissance))
    return d


def projecteur(d, a, z, dz, l=0.62, h=0.34, L=230.0):
    c, s = math.cos(a), math.sin(a)
    r = RS - 0.62
    n = Vector((-c * r, -s * r, dz)).normalized()
    t = Vector((-s, c, 0))
    u = n.cross(t).normalized()
    p = Vector((c * r, s * r, z))
    M = Matrix((t, u, n)).transposed().to_4x4()
    m = d['mats']
    for nom, e, q, ma, bi in (
        ('boitier', (l + 0.10, h + 0.10, 0.16), -0.085, m['noir'], 0.02),
        ('verre', (l, h, 0.012), 0.004, d['proj'], 0),
    ):
        o = boite(nom, (0, 0, 0), e, ma, biseau=bi)
        o.matrix_world = Matrix.Translation(p + n * q) @ M
    boite('etrier', (c * (RS - 0.3), s * (RS - 0.3), z), (0.5, 0.08, 0.08), m['noir'], rot=(0, 0, a))
    q = p + n * 0.02
    AIRES.append((tuple(q), tuple(n), tuple(t * l / 2), tuple(u * h / 2), (L, 0.97 * L, 0.92 * L), 1))


def salle(d, lum_salle=5.0):
    """la salle de tir : un tunnel de béton qui donne sur le puits"""
    m = d['mats']
    b, acier, noir, gris, bande, jaune = (m[k] for k in ('beton', 'acier', 'noir', 'gris', 'bande', 'jaune'))
    y0, y1 = -7.0, -27.0
    zc, h = (PZ0 + PZ1) / 2, PZ1 - PZ0
    L = y0 - y1
    sombre = beton('beton_sombre', (0.10, 0.10, 0.102))
    boite('mur', (-PX - 0.3, (y0 + y1) / 2, zc), (0.6, L, h + 1.2), sombre)
    boite('mur', (PX + 0.3, (y0 + y1) / 2, zc), (0.6, L, h + 1.2), sombre)
    boite('sol', (0, (y0 + y1) / 2, PZ0 - 0.3), (2 * PX + 1.2, L, 0.6), sombre)
    boite('plafond', (0, (y0 + y1) / 2, PZ1 + 0.3), (2 * PX + 1.2, L, 0.6), sombre)
    boite('fond', (0, y1, zc), (2 * PX + 1, 0.4, h + 1), sombre)
    for i, y in enumerate(np.arange(-7.55, y1, -2.9)):  # cadres d'acier
        for x in (-PX + 0.16, PX - 0.16):
            boite('cadre', (x, y, zc), (0.32, 0.34, h), bande if i == 0 else acier, biseau=0.02)
            boite('aile', (x - math.copysign(0.17, x), y, zc), (0.03, 0.56, h), acier)
        boite('linteau', (0, y, PZ1 - 0.2), (2 * PX, 0.34, 0.4), bande if i == 0 else acier, biseau=0.02)
        boite('aile', (0, y, PZ1 - 0.42), (2 * PX, 0.56, 0.03), acier)
    for x, z, r in (
        (-PX + 0.52, PZ1 - 1.0, 0.15),
        (-PX + 0.50, PZ1 - 1.45, 0.08),
        (PX - 0.52, PZ1 - 1.1, 0.12),
        (PX - 0.50, PZ1 - 1.5, 0.09),
        (PX - 0.46, PZ1 - 1.8, 0.05),
        (-PX + 0.45, PZ0 + 1.2, 0.07),
        (PX - 0.45, PZ0 + 1.0, 0.07),
    ):
        tubes('conduite', [((x, y0 - 0.2, z), (x, y1, z), r)], r, gris, cotes=24)
    boite('gaine_air', (0, (y0 + y1) / 2, PZ1 - 0.95), (1.5, L - 1.4, 0.8), acier, biseau=0.03)
    for x in (-1, 1):  # lampes chaudes le long des murs
        for i, y in enumerate((-9.0, -11.9, -14.8, -17.7)):
            z = PZ0 + 7.6
            l = d.setdefault('lampe_salle', lumineux('lampe_salle', (1.0, 0.55, 0.22), lum_salle * 6))
            boite('hublot', (x * (PX - 0.05), y - 0.0, z), (0.16, 0.42, 0.24), noir, biseau=0.03)
            boite('verre', (x * (PX - 0.14), y, z), (0.03, 0.34, 0.16), l)
            AIRES.append(
                (
                    (x * (PX - 0.18), y, z),
                    (-x, 0, 0),
                    (0, 0.17, 0),
                    (0, 0, 0.08),
                    (lum_salle * 6, 0.55 * lum_salle * 6, 0.22 * lum_salle * 6),
                )
            )
    tubes(
        'garde',
        [((-PX, -7.25, PZ0 + q), (PX, -7.25, PZ0 + q), 0.024) for q in (0.55, 1.1)]
        + [((x, -7.25, PZ0), (x, -7.25, PZ0 + 1.1), 0.022) for x in np.linspace(-PX, PX, 9)],
        0.02,
        jaune,
        cotes=10,
    )
    for x in (-1, 1):
        d['gyros'].append(gyrophare((x * (PX - 0.62), -7.75, PZ1 - 0.62), (0, 0, -1), 1.7, None, 1.1 + x, 1400))


def ouvrir(d, ang):
    for p, c in zip(d['portes'], (-1, 1)):
        p.rotation_euler = (0, -c * rad(ang) * -1, 0)


def tourner(d, t, tr_s=1.15):
    for i, g in enumerate(d['gyros']):
        g.rotation_euler = (0, 0, g['phase'] + (1 if i % 2 else -1) * 2 * math.pi * tr_s * t)


if __name__ == '__main__':
    from fusee import fusee

    vue = sys.argv[1]
    w, h, spp = (int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (960, 600, 32)
    sc = neuf(w, h, spp)
    wd = bpy.data.worlds.new('w')
    sc.world = wd
    nt = noeuds(wd)
    s = nt.nodes.new('ShaderNodeTexSky')
    s.sky_type = 'MULTIPLE_SCATTERING'
    s.sun_elevation = rad(4)
    s.sun_rotation = rad(250)
    s.sun_disc = False
    nt.links.new(s.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = 1.0
    f = fusee()
    f.location = (0, 0, -75)
    d = silo(38 if vue != 'g' else 0, tubes_lum=14)
    if vue == 'i':
        lampe('soleil', 'SUN', (0, 0, 10), 60, (1.0, 0.86, 0.70), 1.0, vise=(-5.5, 3.0, -4))
        camera((2.6, -6.1, -31), (-0.6, 0, -7), 17)
    if vue == 'g':
        camera((0.5, -9.2, -42.2), (0, 0, -41.6), 30)
    sc.view_settings.exposure = 0.0
    rendre(f'silo-{vue}.jpg')
