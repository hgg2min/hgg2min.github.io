# Le pupitre et le gros bouton rouge. Rendu seul (fond transparent), éclairé par l'image du silo.
from base import *
from silo import rayures, lumineux
from PIL import Image, ImageDraw, ImageFont

OEIL = Vector((0, -21.83, -42.9))
INCL = 24.0
F800 = '/tmp/rendu/fontes/archivo800.ttf'


def police(px, gr=800):
    p = f'/tmp/rendu/fontes/archivo{gr}.ttf'
    if not os.path.exists(p):
        from fontTools.ttLib import TTFont

        f = TTFont(f'/tmp/rendu/fontes/archivo-5.3.1/package/files/archivo-latin-{gr}-normal.woff2')
        f.flavor = None
        f.save(p)
    return ImageFont.truetype(p, px)


def cartes():
    # dessus du bouton : LANCER, à peine creusé
    n = 2048
    im = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(im)
    f = police(310, 800)
    t = 'LANCER'
    ch = 14
    w = sum(d.textlength(c, font=f) + ch for c in t) - ch
    x = (n - w) / 2
    b = d.textbbox((0, 0), 'H', font=f)
    y = n / 2 - (b[1] + b[3]) / 2
    for c in t:
        d.text((x, y), c, font=f, fill=255)
        x += d.textlength(c, font=f) + ch
    im.save(TEX + 'lancer.png')
    # façade : gravures blanches (1 px = 0,25 mm ; 1,6 m x 0,56 m)
    W, H = 6400, 2240
    im = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(im)

    def txt(xm, ym, s, h, gr=600, esp=0.12):
        px = int(h * 4000 / 0.72)
        f = police(px, gr)
        e = px * esp
        w = sum(d.textlength(c, font=f) + e for c in s) - e
        x = W / 2 + xm * 4000 - w / 2
        b = d.textbbox((0, 0), 'H', font=f)
        y = H * 0.5 - ym * 4000 - (b[1] + b[3]) / 2
        for c in s:
            d.text((x, y), c, font=f, fill=255)
            x += d.textlength(c, font=f) + e

    def trait(x0, y0, x1, y1, e=0.0006):
        d.line([(W / 2 + x0 * 4000, H / 2 - y0 * 4000), (W / 2 + x1 * 4000, H / 2 - y1 * 4000)], fill=255, width=max(2, int(e * 4000)))

    txt(-0.300, -0.094, 'PORTES DU SILO', 0.0052)
    txt(0.2805, 0.108, 'SÉQUENCE DE TIR', 0.0052)
    for i, s in enumerate(('GAUCHE', 'DROITE', 'VERROU')):
        txt(-0.375 + i * 0.075, -0.055, s, 0.0040)
    for i, s in enumerate(('OXYGÈNE', 'KÉROSÈNE', 'GUIDAGE', 'ARMÉ')):
        txt(0.168 + i * 0.075, 0.018, s, 0.0036)
    txt(-0.560, 0.108, 'PRESSION', 0.0052)
    txt(0.560, 0.108, 'CLÉ', 0.0052)
    txt(0.560, -0.075, '0        I', 0.0050)
    trait(0.140, 0.094, 0.421, 0.094)
    trait(0.140, 0.094, 0.140, 0.086)
    trait(0.421, 0.094, 0.421, 0.086)
    trait(-0.405, -0.078, -0.195, -0.078)
    trait(-0.405, -0.078, -0.405, -0.070)
    trait(-0.195, -0.078, -0.195, -0.070)
    im.save(TEX + 'facade.png')
    # cadran
    n = 1024
    im = Image.new('RGB', (n, n), (236, 232, 218))
    d = ImageDraw.Draw(im)
    c = n / 2
    for i in range(51):
        a = rad(225 - 270 * i / 50)
        r1 = 440
        r0 = 370 if i % 10 == 0 else (395 if i % 5 == 0 else 412)
        d.line(
            [(c + r0 * math.cos(a), c - r0 * math.sin(a)), (c + r1 * math.cos(a), c - r1 * math.sin(a))],
            fill=(20, 20, 22),
            width=9 if i % 10 == 0 else 4,
        )
    d.arc([c - 455, c - 455, c + 455, c + 455], -45, 9, fill=(180, 24, 16), width=22)
    for i in range(6):
        a = rad(225 - 54 * i)
        s = str(i * 60)
        f = police(78, 600)
        b = d.textbbox((0, 0), s, font=f)
        d.text((c + 296 * math.cos(a) - (b[2] + b[0]) / 2, c - 296 * math.sin(a) - (b[3] + b[1]) / 2), s, font=f, fill=(20, 20, 22))
    f = police(58, 600)
    b = d.textbbox((0, 0), 'BAR', font=f)
    d.text((c - b[2] / 2, c + 190), 'BAR', font=f, fill=(20, 20, 22))
    im.save(TEX + 'cadran.png')


def griffer(m, ech=1.0, force=0.10, brosse=None):
    """micro-rayures dans la rugosité et le relief"""
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    L = nt.links
    k = ech
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = brosse or (k, k, k)
    L.new(tc.outputs['Object'], mp.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(TEX + ('bruit.png' if brosse else 'griffes.png'), check_existing=True)
    t.image.colorspace_settings.name = 'Non-Color'
    t.projection = 'BOX'
    t.projection_blend = 0.2
    L.new(mp.outputs[0], t.inputs[0])
    a = nt.nodes.new('ShaderNodeMath')
    a.operation = 'MULTIPLY_ADD'
    a.inputs[1].default_value = force * 2.5
    L.new(t.outputs[0], a.inputs[0])
    if b.inputs['Roughness'].links:
        L.new(b.inputs['Roughness'].links[0].from_socket, a.inputs[2])
    else:
        a.inputs[2].default_value = b.inputs['Roughness'].default_value
    L.new(a.outputs[0], b.inputs['Roughness'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.35
    bp.inputs['Distance'].default_value = 0.0002 if not brosse else 0.00015
    L.new(t.outputs[0], bp.inputs['Height'])
    if b.inputs['Normal'].links:
        L.new(b.inputs['Normal'].links[0].from_socket, bp.inputs['Normal'])
    L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def decal(m, fich, coul, taille, centre=(0, 0), creux=0.0003, rug=0.45):
    """motif peint/gravé, projeté à plat dans l'espace de l'objet"""
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / taille[0], 1 / taille[1], 1)
    mp.inputs['Location'].default_value = (0.5 - centre[0] / taille[0], 0.5 - centre[1] / taille[1], 0)
    L.new(tc.outputs['Object'], mp.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(TEX + fich, check_existing=True)
    t.image.colorspace_settings.name = 'Non-Color'
    t.extension = 'CLIP'
    t.interpolation = 'Cubic'
    L.new(mp.outputs[0], t.inputs[0])
    for nom, i6 in (('Base Color', None), ('Roughness', None)):
        s = b.inputs[nom]
        mx = nt.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA' if nom == 'Base Color' else 'FLOAT'
        A, B, O = (6, 7, 2) if nom == 'Base Color' else (2, 3, 0)
        if s.links:
            L.new(s.links[0].from_socket, mx.inputs[A])
        else:
            mx.inputs[A].default_value = s.default_value
        mx.inputs[B].default_value = (*coul, 1) if nom == 'Base Color' else rug
        L.new(t.outputs[0], mx.inputs['Factor'])
        L.new(mx.outputs[O], s)
    bp = nt.nodes.new('ShaderNodeBump')
    bp.invert = True
    bp.inputs['Strength'].default_value = 1
    bp.inputs['Distance'].default_value = creux
    L.new(t.outputs[0], bp.inputs['Height'])
    if b.inputs['Normal'].links:
        L.new(b.inputs['Normal'].links[0].from_socket, bp.inputs['Normal'])
    L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def arrondi(r0, z0, r1, z1, n=7, conv=True):
    """quart de cercle entre deux points de profil"""
    out = []
    for t in np.linspace(0, math.pi / 2, n):
        out.append(
            (r0 + (r1 - r0) * (math.sin(t) if conv else 1 - math.cos(t)), z0 + (z1 - z0) * ((1 - math.cos(t)) if conv else math.sin(t)))
        )
    return out


def pupitre():
    cartes()
    d = {}
    ori = bpy.data.objects.new('pupitre', None)
    bpy.context.scene.collection.objects.link(ori)
    ori.location = (0, -21.055, -43.107)
    ori.rotation_euler = (rad(INCL), 0, 0)
    peint = griffer(
        usure(mat('peint', (0.030, 0.034, 0.040), 0.40, coat=0.25, coat_r=0.25), 30, 0.35, 0.25, (0.30, 0.46), 1.5, 0.00022), 3.2, 0.12
    )
    nu = peint.copy()
    decal(peint, 'facade.png', (0.74, 0.74, 0.72), (1.6, 0.56), centre=(0, 0.075), creux=0.00025)
    inox = griffer(usure(mat('inox', (0.58, 0.57, 0.56), 0.26, 1.0), 9, 0.35, 0.02, (0.20, 0.36), 0.7, 0.0002), 6, 0.12)
    chrome = griffer(mat('chrome', (0.72, 0.71, 0.70), 0.10, 1.0), 8, 0.05)
    noir = griffer(usure(mat('plastique', (0.018, 0.018, 0.019), 0.42), 40, 0.4, 0.12, (0.34, 0.52), 2, 0.0003), 5, 0.1)
    rouge = usure(mat('bouton', (0.52, 0.0085, 0.0055), 0.20, coat=0.7, coat_r=0.045), 9, 0.25, 0.0, (0.17, 0.27), 0.72)
    rouge.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = 0.0
    griffer(rouge, 4.0, 0.07)
    decal(rouge, 'lancer.png', (0.80, 0.79, 0.77), (0.152, 0.152), creux=0.00035, rug=0.4)
    capot = griffer(mat('capot', (0.46, 0.010, 0.008), 0.30, coat=0.3), 9, 0.08)
    bande = rayures('bande_b', pas=48, axe=(1, 1, 0))
    caout = mat('caoutchouc', (0.012, 0.012, 0.012), 0.7)
    # façade, tranches et socle
    boite('facade', (0, -0.075, -0.012), (1.6, 0.47, 0.024), peint, ori, biseau=0.006)
    boite('caisson', (0, -0.06, -0.20), (1.56, 0.40, 0.36), noir, ori, biseau=0.01)
    boite('rebord', (0, 0.166, -0.002), (1.6, 0.020, 0.032), nu, ori, biseau=0.006)
    for x in (-0.785, 0.785):
        boite('flasque', (x, -0.075, 0.0), (0.030, 0.49, 0.058), nu, ori, biseau=0.008)

    def vis(x, y, r=0.0062, z=0.0):
        a = tour(
            'vis',
            [(0.0, z + 0.0012), (0.0026, z + 0.0012), (0.0027, z + 0.0036)] + arrondi(0.0036, z + 0.0040, r, z + 0.0022) + [(r, z)],
            inox,
            32,
            parent=ori,
        )
        a.location = (x, y, 0)

    for x in (-0.745, -0.47, -0.135, 0.135, 0.47, 0.745):
        for y in (0.142, -0.292):
            vis(x, y)
    # platine carrée en inox brossé, bague rayée jaune et noir
    pl = griffer(mat('platine', (0.50, 0.495, 0.49), 0.30, 1.0), brosse=(3, 160, 3), force=0.10)
    boite('platine', (0, 0, 0.0022), (0.262, 0.262, 0.0044), pl, ori, biseau=0.0016)
    for x in (-0.116, 0.116):
        for y in (-0.116, 0.116):
            vis(x, y, 0.0062, 0.0044)
    tour('anneau', [(0.092, 0.0044), (0.092, 0.0052), (0.1235, 0.0052), (0.1240, 0.0044)], bande, 192, parent=ori)
    # anneau lumineux, collerette, joint
    d['anneau'] = lumineux('anneau_lum', (1.0, 0.95, 0.90), 1.0)
    tour('lum', [(0.0885, 0.0044), (0.0885, 0.0088), (0.0925, 0.0088), (0.0925, 0.0044)], d['anneau'], 192, parent=ori)
    P = (
        [(0.0885, 0.004), (0.0885, 0.0205)]
        + arrondi(0.0885, 0.0205, 0.0850, 0.0240, 7, False)[1:]
        + [(0.0730, 0.0240)]
        + arrondi(0.0730, 0.0240, 0.0705, 0.0215, 6)[1:]
        + [(0.0705, 0.004)]
    )
    tour('collerette', P, inox, 256, parent=ori)
    V, F = [], []  # moletage
    for k in range(150):
        a = k * 2 * math.pi / 150
        c, s = math.cos(a), math.sin(a)
        q = len(V)
        for z in (0.0095, 0.0190):
            for dr, da in ((-0.0002, -0.0010), (0.0012, 0), (-0.0002, 0.0010)):
                r = 0.0885 + dr
                V.append((r * c - da * s, r * s + da * c, z))
        F += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4), (q, q + 2, q + 1), (q + 3, q + 4, q + 5)]
    objet('molette', V, F, inox, parent=ori)
    tour('puits', [(0.0705, 0.0215), (0.0705, 0.002), (0.0, 0.002)], caout, 96, parent=ori)
    # le bouton : champignon rouge, monté sur sa tige
    b = bpy.data.objects.new('bouton', None)
    bpy.context.scene.collection.objects.link(b)
    b.parent = ori
    d['bouton'] = b
    Rb = 0.0765
    e = 0.0390
    h = 0.0235
    bomb = lambda r: 0.0052 * (1 - (r / 0.066) ** 2)
    P = (
        [(0.0, e - 0.0005), (0.055, e - 0.0005), (0.060, e)]
        + [(Rb - 0.0035 + 0.0035 * math.sin(t), e + 0.0035 - 0.0035 * math.cos(t)) for t in np.linspace(0.1, math.pi / 2, 7)]
        + [(Rb, e + z) for z in (0.006, 0.010, h - 0.0105)]
    )
    P += [(Rb - 0.0105 + 0.0105 * math.cos(t), e + h - 0.0105 + 0.0105 * math.sin(t)) for t in np.linspace(0.08, math.pi / 2, 18)] + [
        (r, e + h + bomb(r)) for r in np.linspace(0.0655, 0.0, 40)
    ]
    tour('bouton', P, rouge, 256, parent=b)
    tour('tige', [(0.0585, 0.004), (0.0585, e + 0.0005)], chrome, 128, parent=b)
    # à gauche : trois interrupteurs sous capots rouges
    for i in range(3):
        x = -0.375 + i * 0.075
        boite('plaque', (x, 0.012, 0.0015), (0.040, 0.094, 0.003), noir, ori, biseau=0.001)
        tour('ecrou', [(0.0, 0.009), (0.0072, 0.009), (0.0086, 0.0075), (0.0086, 0.002)], inox, 6, parent=ori, lisse=False).location = (
            x,
            0.004,
            0,
        )
        on = i < 2
        ang = 34 if on else -30
        lv = tour(
            'levier',
            [(0.0026, 0.006), (0.0030, 0.020), (0.0044, 0.028), (0.0046, 0.0305), (0.0030, 0.0332), (0.0, 0.0338)],
            chrome,
            40,
            parent=ori,
        )
        lv.location = (x, 0.004, 0.002)
        lv.rotation_euler = (rad(-ang), 0, 0)
        cp = bpy.data.objects.new('capot', None)
        bpy.context.scene.collection.objects.link(cp)
        cp.parent = ori
        cp.location = (x, 0.050, 0.008)
        cp.rotation_euler = (rad(-108 if on else 0), 0, 0)
        for sx in (-0.0135, 0.0135):
            boite('joue', (sx, -0.036, 0.013), (0.0028, 0.078, 0.028), capot, cp, biseau=0.0012)
        boite('dos', (0, -0.036, 0.0275), (0.0298, 0.078, 0.0028), capot, cp, biseau=0.0012)
        boite('bout', (0, -0.0755, 0.018), (0.0298, 0.0028, 0.020), capot, cp, biseau=0.0012)
        tubes('axe', [((x - 0.018, 0.050, 0.008), (x + 0.018, 0.050, 0.008), 0.0028)], 0.003, inox, ori, 20)
    # à droite : quatre voyants
    d['voyants'] = []
    for i, c in enumerate(((0.10, 1.0, 0.22), (0.10, 1.0, 0.22), (0.10, 1.0, 0.22), (1.0, 0.10, 0.03))):
        x = 0.168 + i * 0.075
        tour(
            'lunette',
            [(0.0100, 0.0), (0.0148, 0.0), (0.0148, 0.0045), (0.0128, 0.0085), (0.0100, 0.0085), (0.0100, 0.002)],
            chrome,
            64,
            parent=ori,
        ).location = (x, 0.052, 0)
        l = lumineux(f'voyant{i}', c, 5.0)
        d['voyants'].append(l)
        g = mat(f'verre{i}', tuple(0.05 + 0.9 * q for q in c), 0.12, transm=0.9)
        tour(
            'lampe', [(0.0, 0.0125), (0.004, 0.0121), (0.0078, 0.0104), (0.0100, 0.0075), (0.0100, 0.001)][::-1], g, 48, parent=ori
        ).location = (x, 0.052, 0)
        tour('led', [(0.0072, 0.0022), (0.0, 0.0022)], l, 24, parent=ori).location = (x, 0.052, 0)
    for i in range(4):  # poussoirs carrés gris
        x = 0.168 + i * 0.075
        boite('cadre', (x, -0.045, 0.003), (0.046, 0.046, 0.006), noir, ori, biseau=0.0015)
        boite('touche', (x, -0.045, 0.0085), (0.034, 0.034, 0.010), inox if i < 3 else capot, ori, biseau=0.0025)
    # manomètre
    cad = mat('cadran', (0.8, 0.8, 0.75), 0.5)
    nt = cad.node_tree
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(TEX + 'cadran.png')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / 0.086, 1 / 0.086, 1)
    mp.inputs['Location'].default_value = (0.5, 0.5, 0)
    nt.links.new(tc.outputs['Object'], mp.inputs[0])
    nt.links.new(mp.outputs[0], t.inputs[0])
    p = nt.nodes['Principled BSDF']
    nt.links.new(t.outputs[0], p.inputs['Base Color'])
    nt.links.new(t.outputs[0], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = 0.10
    M = bpy.data.objects.new('mano', None)
    bpy.context.scene.collection.objects.link(M)
    M.parent = ori
    M.location = (-0.560, 0.012, 0)
    tour(
        'boitier',
        [(0.0425, 0.004), (0.0425, 0.016), (0.0460, 0.0185), (0.0520, 0.0165), (0.0530, 0.0140), (0.0530, 0.0)],
        chrome,
        128,
        parent=M,
    )
    tour('cadran', [(0.0425, 0.004), (0, 0.004)], cad, 96, parent=M)
    ai = boite('aiguille', (0.012, 0, 0.0075), (0.046, 0.0018, 0.0008), mat('aig', (0.02, 0.02, 0.02), 0.4), M)
    ai.rotation_euler = (0, 0, rad(38))
    ai.location = (0.012 * math.cos(rad(38)), 0.012 * math.sin(rad(38)), 0.0075)
    tour('moyeu', [(0.0045, 0.004), (0.0045, 0.009), (0, 0.0095)], noir, 32, parent=M)
    # contacteur à clé
    K = bpy.data.objects.new('cle', None)
    bpy.context.scene.collection.objects.link(K)
    K.parent = ori
    K.location = (0.560, 0.012, 0)
    tour(
        'barillet',
        [(0.0, 0.0090), (0.0128, 0.0090), (0.0132, 0.0060), (0.0190, 0.0060), (0.0225, 0.0030), (0.0225, 0.0)],
        chrome,
        96,
        parent=K,
    )
    cl = bpy.data.objects.new('cl', None)
    bpy.context.scene.collection.objects.link(cl)
    cl.parent = K
    cl.rotation_euler = (0, 0, rad(-42))
    boite('lame', (0, 0, 0.0185), (0.0085, 0.0021, 0.021), inox, cl, biseau=0.0005)
    an = tour(
        'tete',
        [(0.0065, -0.0011), (0.0135, -0.0011), (0.0142, 0), (0.0135, 0.0011), (0.0065, 0.0011), (0.0065, -0.0011)],
        inox,
        64,
        parent=cl,
    )
    an.location = (0, 0, 0.0395)
    an.rotation_euler = (rad(90), 0, 0)
    d['origine'] = ori
    return d


COURSE = 0.0125


def scene(w, h, spp, fond=None, portrait=False, appui=0.0):
    sc = neuf(w, h, spp, 0.02, film=True, bounces=7)
    sc.cycles.use_fast_gi = False
    wd = bpy.data.worlds.new('w')
    sc.world = wd
    nt = noeuds(wd)
    nt.nodes['Background'].inputs[0].default_value = (0.05, 0.065, 0.085, 1)
    nt.nodes['Background'].inputs[1].default_value = 0.35
    d = pupitre()
    d['bouton'].location.z = -COURSE * appui
    # l'image du silo sert d'éclairage derrière le pupitre
    if fond:
        m = bpy.data.materials.new('fond')
        n = noeuds(m)
        [n.nodes.remove(x) for x in list(n.nodes)]
        e = n.nodes.new('ShaderNodeEmission')
        t = n.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(fond)
        o = n.nodes.new('ShaderNodeOutputMaterial')
        e.inputs[1].default_value = 2.6
        n.links.new(t.outputs[0], e.inputs[0])
        n.links.new(e.outputs[0], o.inputs[0])
        d['fond'] = e
        D = 6.0
        hw = D * math.tan(rad(29.4))
        hh = hw * 10 / 16
        p = objet(
            'ecran',
            [
                (-hw, OEIL.y + D, OEIL.z - 0.37 - hh),
                (hw, OEIL.y + D, OEIL.z - 0.37 - hh),
                (hw, OEIL.y + D, OEIL.z - 0.37 + hh),
                (-hw, OEIL.y + D, OEIL.z - 0.37 + hh),
            ],
            [(0, 1, 2, 3)],
            m,
            uv=[(0, 0), (1, 0), (1, 1), (0, 1)],
        )
        p.visible_camera = False
    else:
        p = lampe('fond', 'AREA', (0, OEIL.y + 5, OEIL.z + 0.4), 90, (0.80, 0.90, 1.0), 2.2, vise=(0, -21, -43.1))
        p.data.shape = 'RECTANGLE'
        p.data.size_y = 4.5
    # éclairage du pupitre : une rampe douce au-dessus, une touche chaude à gauche
    a = lampe('rampe', 'AREA', (0.10, -21.25, -41.95), 6.0, (1.0, 0.93, 0.84), 0.9, vise=(0, -21.05, -43.1))
    a.data.shape = 'RECTANGLE'
    a.data.size_y = 0.16
    b = lampe('chaude', 'AREA', (-1.5, -21.6, -42.5), 5.0, (1.0, 0.62, 0.32), 0.35, vise=(0, -21.05, -43.1))
    c = camera(OEIL, OEIL + Vector((0, 1, -math.tan(rad(3.5)))), 32, dof=0.80, f=9.0)
    d['cam'] = c
    return sc, d


if __name__ == '__main__':
    w, h, spp = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3])
    sc, d = scene(w, h, spp)
    sc.render.film_transparent = False
    sc.view_settings.exposure = 0.3
    rendre('pupitre.jpg')
    if len(sys.argv) > 4:
        d['bouton'].location.z = -COURSE
        rendre('pupitre-bas.jpg')
