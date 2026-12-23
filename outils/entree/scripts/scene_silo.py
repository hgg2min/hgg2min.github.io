from exporter import *
from silo import *
from fusee import fusee

neuf(64, 64, 1)
f = fusee()
f.location = (0, 0, -75)
d = silo(0, tubes_lum=26, puissance=0)
salle(d)
d['portes'][0].name = 'porteG'
d['portes'][1].name = 'porteD'
for i, p in enumerate(d['portes']):
    p.rotation_euler = (0, 0, 0)
bpy.context.view_layer.update()
gy = []
for g in d['gyros']:
    m = g.parent.matrix_world
    c = m @ Vector((0, 0, 0.14))
    gy.append(
        [*c, *(m.to_3x3() @ Vector((0, 0, 1))).normalized(), *(m.to_3x3() @ Vector((1, 0, 0))).normalized(), g['phase'], m.to_scale().x]
    )
np.save('/tmp/rendu/tex/gyros.npy', np.array(gy))
exporter('/tmp/rendu/moteur/silo.bin', {'fusee': 'fusee', 'porteG': 'porteG', 'porteD': 'porteD'}, ignorer=('reflecteur', 'ampoule'))
print(len(gy), 'gyrophares', len(AIRES), 'lampes')
