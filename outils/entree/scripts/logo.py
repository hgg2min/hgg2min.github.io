# Le logo HGG de l'accueil : écrit le tracé des trois lettres d'une police, à coller dans <svg class="logo-hgg"> (accueil.html).
# python -I scripts/logo.py police.woff2 [écart H-G] [écart G-G]      (écarts en millièmes de la taille ; négatif = plus serré)
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

police = TTFont(sys.argv[1])
ecarts = [float(x) for x in sys.argv[2:4]] + [0, 0, 0]
dessins = police.getGlyphSet()
noms = police.getBestCmap()
em = police['head'].unitsPerEm


def cadre(n):
    p = BoundsPen(dessins)
    dessins[n].draw(p)
    return p.bounds


h = cadre(noms[ord('H')])
e = 1000 / h[3]
x = -h[0]
trace = []
droite = 0
haut = 0  # le H fait 1000 de haut
for k, lettre in enumerate('HGG'):
    n = noms[ord(lettre)]
    c = cadre(n)
    p = SVGPathPen(dessins, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    dessins[n].draw(TransformPen(p, (e, 0, 0, -e, x * e, 1000)))
    trace.append(p.getCommands())
    droite = (x + c[2]) * e
    haut = max(haut, c[3] * e - 1000)
    x += dessins[n].width + ecarts[k] * em / 1000
print(f'viewBox="0 {-round(haut)} {round(droite)} {1000 + 2 * round(haut)}"')
print(' '.join(trace))
