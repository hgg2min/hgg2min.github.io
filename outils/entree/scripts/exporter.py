# Blender -> moteur : géométrie, matières, lampes, ciel
from base import *
from PIL import Image
import struct

Image.MAX_IMAGE_PIXELS = None


def racine(o, noms):
    while o is not None:
        if o.name in noms:
            return noms[o.name]
        o = o.parent
    return None


def exporter(fich, groupes, ciel=None, ignorer=()):
    """groupes : {nom de l'objet racine: nom du groupe mobile} ; tout le reste est fixe"""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ims = [('bruit', np.asarray(Image.open(TEX + 'bruit.png').convert('RGB')), 1)]
    idt = {}

    def tex(n):
        if n not in idt:
            a = np.asarray(Image.open(TEX + n))
            ims.append((n, a, 0))
            idt[n] = len(ims) - 1
        return idt[n]

    mats, idm = [], {}

    def matiere(m):
        if m.name in idm:
            return idm[m.name]
        q = dict(
            type=0,
            col=[0.5] * 3,
            r0=0.5,
            r1=0.5,
            metal=0,
            coat=0,
            coatR=0.05,
            k=0,
            sale=0,
            scol=[0] * 3,
            relief=0,
            coul=0,
            ccol=[0] * 3,
            bandes=0,
            bax=[0] * 3,
            bpas=0,
            bcol=[0] * 3,
            emis=[0] * 3,
            hd=0,
            spec=0.5,
        )
        q.update(json.loads(m.get('p', '{}')))
        c = q.get('carte')
        tc, tr, th = (tex(c + '_c.png'), tex(c + '_r.png'), tex(c + '_h.png')) if c else (-1, -1, -1)
        mats.append(
            struct.pack(
                'i3f2f3f1f1f3f1f1f3fi3f1f3f3f3i2fi',
                q['type'],
                *q['col'],
                q['r0'],
                q['r1'],
                q['metal'],
                q['coat'],
                q['coatR'],
                q['k'],
                q['sale'],
                *q['scol'],
                q['relief'],
                q['coul'],
                *q['ccol'],
                q['bandes'],
                *q['bax'],
                q['bpas'],
                *q['bcol'],
                *q['emis'],
                tc,
                tr,
                th,
                q['hd'],
                q['spec'],
                q.get('gl', 0)
            )
        )
        idm[m.name] = len(mats) - 1
        return idm[m.name]

    G = {'fixe': []}
    for n in groupes.values():
        G.setdefault(n, [])
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.name.split('.')[0] in ignorer:
            continue
        G[racine(o, groupes) or 'fixe'].append(o)
    inv = {'fixe': Matrix()}
    for r, n in groupes.items():
        inv[n] = bpy.data.objects[r].matrix_world.inverted()
    out = []
    for n, objs in G.items():
        Ps, Ns, Os, Us, Ts, k = [], [], [], [], [], 0
        for o in objs:
            e = o.evaluated_get(dg)
            me = e.to_mesh()
            me.calc_loop_triangles()
            nt = len(me.loop_triangles)
            if not nt:
                e.to_mesh_clear()
                continue
            M = np.array(inv[n] @ o.matrix_world)
            nv = len(me.vertices)
            co = np.empty(nv * 3, 'f4')
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            tl = np.empty(nt * 3, 'i4')
            me.loop_triangles.foreach_get('loops', tl)
            tv = np.empty(nt * 3, 'i4')
            me.loop_triangles.foreach_get('vertices', tv)
            tm = np.empty(nt, 'i4')
            me.loop_triangles.foreach_get('material_index', tm)
            cn = np.empty(len(me.loops) * 3, 'f4')
            me.corner_normals.foreach_get('vector', cn)
            cn = cn.reshape(-1, 3)
            uv = np.zeros((len(me.loops), 2), 'f4')
            if me.uv_layers.active:
                b = np.empty(len(me.loops) * 2, 'f4')
                me.uv_layers.active.data.foreach_get('uv', b)
                uv = b.reshape(-1, 2)
            lp = co[tv]
            pn = np.cross(lp[1::3] - lp[0::3], lp[2::3] - lp[0::3])
            ax = np.abs(pn).argmax(1)
            nl = cn[tl]
            # sommets communs quand position, normale et uv sont identiques
            cle = np.concatenate([np.round(lp * 4096), np.round(nl * 200), np.round(uv[tl] * 60000)], 1).astype('i8')
            h = (cle * np.array([73856093, 19349663, 83492791, 2654435761, 40503, 961748927, 7919, 104729])).sum(1)
            _, i, r = np.unique(h, return_index=True, return_inverse=True)
            P = lp[i] @ M[:3, :3].T + M[:3, 3]
            N3 = np.linalg.inv(M[:3, :3]).T
            N = nl[i] @ N3.T
            N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
            if np.linalg.det(M[:3, :3]) < 0:
                pass
            mi = np.array([matiere(m) for m in me.materials] or [0])
            T = np.empty((nt, 5), 'i4')
            T[:, :3] = r.reshape(-1, 3) + k
            T[:, 3] = mi[tm]
            T[:, 4] = ax
            Ps.append(P.astype('f4'))
            Ns.append(N.astype('f4'))
            Os.append(lp[i])
            Us.append(uv[tl][i])
            Ts.append(T)
            k += len(i)
            e.to_mesh_clear()
        if Ps:
            out.append((n, *[np.concatenate(a) for a in (Ps, Ns, Os, Us, Ts)]))
    with open(fich, 'wb') as F:
        F.write(struct.pack('ii', 0x48474732, len(ims)))
        for _, a, rep in ims:
            a = a if a.ndim == 3 else a[..., None]
            a = a.astype('u2') * 257 if a.dtype == np.uint8 else a.astype('u2')
            F.write(struct.pack('4i', a.shape[1], a.shape[0], a.shape[2], rep))
            F.write(np.ascontiguousarray(a).tobytes())
        F.write(struct.pack('ii', len(mats), len(mats[0])))
        F.write(b''.join(mats))
        F.write(struct.pack('i', len(out)))
        for n, P, N, O, U, T in out:
            F.write(n.encode().ljust(32, b'\0'))
            F.write(struct.pack('3i', n == 'fixe', len(P), len(T)))
            [F.write(np.ascontiguousarray(a, t).tobytes()) for a, t in ((P, 'f4'), (N, 'f4'), (O, 'f4'), (U, 'f4'), (T, 'i4'))]
        F.write(struct.pack('i', len(AIRES)))
        F.write(np.array([[x for v in a[:5] for x in v] + [a[5] if len(a) > 5 else 0] for a in AIRES], 'f4').tobytes())
        E = ciel if ciel is not None else np.zeros((2, 4, 3), 'f4')
        F.write(struct.pack('ii', E.shape[1], E.shape[0]))
        F.write(np.ascontiguousarray(E, 'f4').tobytes())
    print(
        'export',
        fich,
        [(n, len(P), len(T)) for n, P, *_, T in out],
        len(mats),
        'matières',
        os.path.getsize(fich) // 1000000,
        'Mo',
        flush=True,
    )


def ciel_nishita(elev, rot, force=1.0, w=1024, fich='/tmp/rendu/tex/ciel.npy', **k):
    """image à 360° du ciel physique de Blender (sans le disque solaire)"""
    import tempfile

    sc = bpy.context.scene
    anc = [o for o in sc.objects]
    s2 = bpy.data.scenes.new('ciel')
    s2.render.engine = 'CYCLES'
    s2.render.resolution_x, s2.render.resolution_y = w, w // 2
    s2.cycles.samples = 4
    s2.cycles.use_denoising = False
    wd = bpy.data.worlds.new('c')
    s2.world = wd
    nt = noeuds(wd)
    s = nt.nodes.new('ShaderNodeTexSky')
    s.sky_type = 'MULTIPLE_SCATTERING'
    s.sun_elevation = rad(elev)
    s.sun_rotation = rad(rot)
    s.sun_disc = False
    for a, b in k.items():
        setattr(s, a, b)
    nt.links.new(s.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = force
    c = bpy.data.cameras.new('p')
    c.type = 'PANO'
    c.panorama_type = 'EQUIRECTANGULAR'
    o = bpy.data.objects.new('p', c)
    s2.collection.objects.link(o)
    s2.camera = o
    o.rotation_euler = (rad(90), 0, rad(-90))
    s2.render.image_settings.file_format = 'OPEN_EXR'
    s2.render.image_settings.color_depth = '32'
    s2.render.filepath = '/tmp/rendu/tex/ciel.exr'
    bpy.ops.render.render(write_still=True, scene='ciel')
    im = bpy.data.images.load('/tmp/rendu/tex/ciel.exr')
    a = np.empty(w * (w // 2) * 4, 'f4')
    im.pixels.foreach_get(a)
    a = a.reshape(w // 2, w, 4)[::-1, ::-1, :3].copy()
    bpy.data.scenes.remove(s2)
    np.save(fich, a)
    return a
