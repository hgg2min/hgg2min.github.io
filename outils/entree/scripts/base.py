# Outils communs (Blender en module Python)
import bpy, math, sys, time, os, json
import numpy as np
from mathutils import Vector, Matrix, Quaternion

TEX = '/tmp/rendu/tex/'
OUT = '/tmp/rendu/out/'
rad = math.radians


def neuf(w=1920, h=1200, spp=64, seuil=0.03, film=False, bounces=6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    r = sc.render
    c = sc.cycles
    r.engine = 'CYCLES'
    c.device = 'CPU'
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    c.samples = spp
    c.use_adaptive_sampling = True
    c.adaptive_threshold = seuil
    c.adaptive_min_samples = 16
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    try:
        c.denoising_quality = 'BALANCED'
    except Exception:
        pass
    c.max_bounces = bounces
    c.diffuse_bounces = 3
    c.glossy_bounces = 4
    c.transmission_bounces = 8
    c.transparent_max_bounces = 8
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    c.blur_glossy = 0.6
    c.use_light_tree = True
    c.debug_bvh_type = 'STATIC_BVH'
    c.debug_use_spatial_splits = True
    c.use_fast_gi = True
    c.ao_bounces_render = 2
    r.film_transparent = film
    r.use_persistent_data = True
    r.threads_mode = 'FIXED'
    r.threads = 4
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.unit_settings.system = 'METRIC'
    r.fps = 30
    return sc


AIRES = []  # lampes fixes : (centre, normale, demi-largeur, demi-hauteur, lumière)


def P_(m, **k):
    d = json.loads(m.get('p', '{}'))
    d.update(k)
    m['p'] = json.dumps(d)
    return m


def noeuds(m):
    try:
        m.use_nodes = True
    except Exception:
        pass
    return m.node_tree


def mat(nom, coul=(0.8, 0.8, 0.8), rug=0.5, metal=0.0, coat=0.0, spec=0.5, emis=None, force=0.0, transm=0.0, ior=1.45, coat_r=0.05):
    m = bpy.data.materials.new(nom)
    nt = noeuds(m)
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*coul, 1)
    b.inputs['Roughness'].default_value = rug
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_r
    b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Transmission Weight'].default_value = transm
    b.inputs['IOR'].default_value = ior
    P_(m, type=0, col=list(coul), r0=rug, r1=rug, metal=metal, coat=coat, coatR=coat_r, spec=spec)
    if transm > 0.5:
        P_(m, type=2)
    if emis:
        b.inputs['Emission Color'].default_value = (*emis, 1)
        b.inputs['Emission Strength'].default_value = force
    return m


def tex_bruit(nt, ech, coord='Object', fich='bruit.png', etire=None):
    """image de bruit projetée sur les trois axes, dans l'espace de l'objet ; ech = motifs par mètre"""
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    k = ech / 6
    mp.inputs['Scale'].default_value = etire or (k, k, k)
    nt.links.new(tc.outputs[coord], mp.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(TEX + fich, check_existing=True)
    t.image.colorspace_settings.name = 'Non-Color'
    t.projection = 'BOX'
    t.projection_blend = 0.25
    nt.links.new(mp.outputs[0], t.inputs[0])
    return t


def usure(m, ech=3.0, force=0.25, relief=0.02, rug=(0.3, 0.6), sombre=0.6, dist=0.01, coord='Object'):
    """salissures et micro-relief sur une matière simple"""
    c_ = json.loads(m['p'])['col']
    P_(
        m,
        k=ech / 6,
        sale=force,
        scol=[c_[0] * sombre, c_[1] * sombre * 0.97, c_[2] * sombre * 0.92],
        r0=rug[0],
        r1=rug[1],
        relief=min(1, relief * 4) * dist,
    )
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    L = nt.links
    t = tex_bruit(nt, ech, coord)
    sp = nt.nodes.new('ShaderNodeSeparateColor')
    L.new(t.outputs[0], sp.inputs[0])
    r = nt.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value = 0.2
    r.inputs['From Max'].default_value = 0.8
    r.inputs['To Min'].default_value = rug[0]
    r.inputs['To Max'].default_value = rug[1]
    L.new(sp.outputs[0], r.inputs['Value'])
    L.new(r.outputs[0], b.inputs['Roughness'])
    c = b.inputs['Base Color'].default_value[:]
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    f = nt.nodes.new('ShaderNodeMapRange')
    f.inputs['From Min'].default_value = 0.42
    f.inputs['From Max'].default_value = 0.88
    f.inputs['To Max'].default_value = force
    L.new(sp.outputs[0], f.inputs['Value'])
    L.new(f.outputs[0], mx.inputs['Factor'])
    mx.inputs[6].default_value = c
    mx.inputs[7].default_value = (c[0] * sombre, c[1] * sombre * 0.97, c[2] * sombre * 0.92, 1)
    L.new(mx.outputs[2], b.inputs['Base Color'])
    if relief:
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = min(1, relief * 4)
        bp.inputs['Distance'].default_value = dist
        L.new(sp.outputs[1], bp.inputs['Height'])
        L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def mat_carte(nom, prefixe, metal=0.0, coat=0.25, relief=0.005, force=1.0):
    """matière dont la couleur, la rugosité et le relief viennent des cartes"""
    m = bpy.data.materials.new(nom)
    nt = noeuds(m)
    b = nt.nodes['Principled BSDF']
    L = nt.links

    def im(s, srgb):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(TEX + prefixe + s, check_existing=True)
        t.interpolation = 'Cubic' if s == '_h.png' else 'Linear'
        t.extension = 'REPEAT'
        t.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        return t

    c, r, h = im('_c.png', True), im('_r.png', False), im('_h.png', False)
    L.new(c.outputs[0], b.inputs['Base Color'])
    L.new(r.outputs[0], b.inputs['Roughness'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = force
    bp.inputs['Distance'].default_value = relief
    L.new(h.outputs[0], bp.inputs['Height'])
    L.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.12
    P_(
        m,
        type=0,
        col=[0.03] * 3 if prefixe == 'inter' else [0.78] * 3,
        r0=0.35,
        r1=0.35,
        metal=metal,
        coat=coat,
        coatR=0.12,
        spec=0.5,
        carte=prefixe,
        hd=relief * force,
    )
    return m


def objet(nom, v, f, m=None, lisse=False, uv=None, parent=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(p) for p in v], [], [tuple(q) for q in f])
    me.update()
    if uv is not None:
        l = me.uv_layers.new(name='uv')
        l.data.foreach_set('uv', np.asarray(uv, 'f4').ravel())
    if lisse:
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    if m:
        me.materials.append(m)
    if parent:
        o.parent = parent
    return o


def tour(nom, profil, m, seg=192, v0=None, v1=None, parent=None, lisse=True, a0=0.0, a1=2 * math.pi):
    """solide de révolution : profil = [(r, z)...] du bas vers le haut ; UV : u = tour, v = hauteur"""
    P = np.array(profil, 'f8')
    n = len(P)
    A = np.linspace(a0, a1, seg + 1)
    ca, sa = np.cos(A), np.sin(A)
    V = []
    UV = []
    F = []
    for r, z in P:
        for j in range(seg + 1):
            V.append((r * ca[j], r * sa[j], z))
    v0 = P[:, 1].min() if v0 is None else v0
    v1 = P[:, 1].max() if v1 is None else v1
    vv = (P[:, 1] - v0) / (v1 - v0 + 1e-9)
    uu = np.arange(seg + 1) / seg
    for i in range(n - 1):
        for j in range(seg):
            a = i * (seg + 1) + j
            F.append((a, a + 1, a + seg + 2, a + seg + 1))
            UV += [(uu[j], vv[i]), (uu[j + 1], vv[i]), (uu[j + 1], vv[i + 1]), (uu[j], vv[i + 1])]
    return objet(nom, V, F, m, lisse, UV, parent)


def boite(nom, c, t, m, parent=None, rot=None, biseau=0.0):
    x, y, z = [q / 2 for q in t]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = objet(nom, v, f, m, parent=parent)
    o.location = c
    if rot is not None:
        o.rotation_euler = rot
    if biseau:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = biseau
        b.segments = 3
        b.limit_method = 'ANGLE'
        o.data.polygons.foreach_set('use_smooth', np.ones(6, bool))
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL')
        w.keep_sharp = True
    return o


def tubes(nom, segs, r, m, parent=None, cotes=8):
    """beaucoup de barres rondes en un seul maillage : segs = [(p0, p1[, rayon])]"""
    V, F = [], []
    A = np.linspace(0, 2 * np.pi, cotes, endpoint=False)
    for s in segs:
        a, b = Vector(s[0]), Vector(s[1])
        q = s[2] if len(s) > 2 else r
        d = b - a
        if d.length < 1e-6:
            continue
        nb = max(1, int(d.length / max(1.2, q * 12)))
        d.normalize()
        u = d.orthogonal().normalized()
        w = d.cross(u)
        k = len(V)
        for i in range(nb + 1):
            p = a.lerp(b, i / nb)
            for t in A:
                V.append(p + (u * math.cos(t) + w * math.sin(t)) * q)
        for i in range(nb):
            for j in range(cotes):
                F.append(
                    (k + i * cotes + j, k + i * cotes + (j + 1) % cotes, k + (i + 1) * cotes + (j + 1) % cotes, k + (i + 1) * cotes + j)
                )
        F.append(tuple(k + j for j in reversed(range(cotes))))
        F.append(tuple(k + nb * cotes + j for j in range(cotes)))
    o = objet(nom, V, F, m, parent=parent)
    n = len(o.data.polygons)
    s = np.ones(n, bool)
    s[np.array([len(p.vertices) > 4 for p in o.data.polygons])] = False
    o.data.polygons.foreach_set('use_smooth', s)
    return o


def camera(pos, vise, focale=35, roulis=0.0, capteur=36, dof=None, f=2.8):
    sc = bpy.context.scene
    c = bpy.data.cameras.new('cam')
    o = bpy.data.objects.new('cam', c)
    sc.collection.objects.link(o)
    sc.camera = o
    c.sensor_width = capteur
    c.lens = focale
    c.clip_start = 0.01
    c.clip_end = 1e6
    orienter(o, pos, vise, roulis)
    if dof:
        c.dof.use_dof = True
        c.dof.focus_distance = dof
        c.dof.aperture_fstop = f
        c.dof.aperture_blades = 8
        c.dof.aperture_rotation = 0.3
    return o


def orienter(o, pos, vise, roulis=0.0):
    p, t = Vector(pos), Vector(vise)
    q = (t - p).to_track_quat('-Z', 'Y')
    o.location = p
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = q @ Quaternion((0, 0, 1), roulis)


def lampe(nom, genre, pos, energie, coul=(1, 1, 1), taille=1.0, vise=None, angle=None, melange=0.3, parent=None):
    l = bpy.data.lights.new(nom, genre)
    l.energy = energie
    l.color = coul
    if genre == 'AREA':
        l.size = taille
    elif genre in ('POINT', 'SPOT'):
        l.shadow_soft_size = taille
    elif genre == 'SUN':
        l.angle = rad(taille)
    if genre == 'SPOT':
        l.spot_size = rad(angle or 45)
        l.spot_blend = melange
    o = bpy.data.objects.new(nom, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    if vise is not None:
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = (Vector(vise) - Vector(pos)).to_track_quat('-Z', 'Y')
    if parent:
        o.parent = parent
    return o


def rendre(nom, t0=None):
    sc = bpy.context.scene
    sc.render.filepath = OUT + nom
    e = nom.rsplit('.', 1)[1]
    s = sc.render.image_settings
    s.file_format = {'jpg': 'JPEG', 'png': 'PNG', 'exr': 'OPEN_EXR'}[e]
    if e == 'jpg':
        s.quality = 92
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print('RENDU', nom, round(time.time() - t, 1), 's', flush=True)


def fusionner(objs, nom='decor'):
    """applique modificateurs et positions puis réunit des maillages fixes en un seul (rendu plus rapide)"""
    objs = [o for o in objs if o.type == 'MESH']
    dg = bpy.context.evaluated_depsgraph_get()
    bpy.context.view_layer.update()
    out = []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        n = bpy.data.objects.new('t', me)
        bpy.context.scene.collection.objects.link(n)
        out.append(n)
    for o in objs:
        bpy.data.objects.remove(o)
    with bpy.context.temp_override(active_object=out[0], selected_editable_objects=out, selected_objects=out, object=out[0]):
        bpy.ops.object.join()
    out[0].name = nom
    return out[0]
