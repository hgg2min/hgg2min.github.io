from plateau2 import *

m = ouvrir_dehors()
m('taille', 64, 40)
c = cam(*regard((13, -37, 1.5), (0, 0, 9)), 22, 1.6)
m('camera', c, c)
m.image('/tmp/rendu/out/x.raw')
m.fin()
print('cuit')
