# L'écran d'entrée : pupitre (Cycles) posé devant le silo (mon moteur). s0.py larg haut spp couches [appuis]
import os, sys, time, math

os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import numpy as np, cv2
from pupitre import *

T0 = time.time()


def exr(nom):
    """rend en lumière linéaire (rouge, vert, bleu, opacité) et range en .npy"""
    sc = bpy.context.scene
    r = sc.render
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_mode = 'RGBA'
    r.image_settings.color_depth = '16'
    r.filepath = f'/tmp/rendu/tex/{nom}.exr'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath, check_existing=False)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * 4, 'f4')
    im.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[::-1]
    bpy.data.images.remove(im)
    np.save(f'/tmp/rendu/tex/{nom}.npy', a.astype('f2'))
    print(nom, a.shape, round(time.time() - T0, 1), 's', flush=True)
    return a


def ambre(cote):
    """gyrophare : lumière orange rasante, venue du haut du tunnel"""
    l = lampe(f'gyro{cote}', 'AREA', (cote * 1.7, -20.1, -42.05), 26, (1.0, 0.30, 0.03), 0.28, vise=(0, -21.05, -43.1))
    return l


if __name__ == '__main__':
    W, H, spp, quoi, nom = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5]
    foc = float(sys.argv[6]) if len(sys.argv) > 6 else 32.0
    sc, d = scene(W, H, spp, fond='/tmp/rendu/tex/plaque.hdr')
    d['cam'].data.lens = foc
    print('scene', round(time.time() - T0, 1), 's', flush=True)
    base = [o for o in bpy.data.objects if o.type == 'LIGHT']
    g = {c: ambre(c) for c in (-1, 1)}
    for o in g.values():
        o.hide_render = True
    if 'n' in quoi:
        exr(nom + '-n')
    if 'a' in quoi:  # le bouton qui s'enfonce : 11 positions, seulement la zone du bouton
        r = sc.render
        x0, y0, x1, y1 = [float(q) for q in sys.argv[7].split(',')]
        r.use_border = True
        r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
        for k in range(1, 11):
            d['bouton'].location.z = -COURSE * k / 10
            exr(f'{nom}-a{k}')
        d['bouton'].location.z = 0
        r.use_border = False
    if 'g' in quoi or 'd' in quoi:
        for o in base:
            o.hide_render = True
        nt = sc.world.node_tree
        nt.nodes['Background'].inputs[1].default_value = 0
        d['fond'].inputs[1].default_value = 0
        mats = [d['anneau'], *d['voyants']]
        for m in mats:
            for n in m.node_tree.nodes:
                if n.type == 'EMISSION':
                    n.inputs[1].default_value = 0
                if n.type == 'BSDF_PRINCIPLED':
                    n.inputs['Emission Strength'].default_value = 0
        for c, l in ((-1, 'g'), (1, 'd')):
            if l in quoi:
                g[c].hide_render = False
                g[-c].hide_render = True
                exr(nom + '-' + l)
