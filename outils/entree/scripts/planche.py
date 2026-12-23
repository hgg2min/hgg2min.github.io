# planche de vérification : planche.py sortie colonnes largeur_vignette images…
import sys
from PIL import Image

o, c, w, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f) for f in fs]
ims = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) if i.width != w else i for i in ims]
h = ims[0].height
r = -(-len(ims) // c)
S = Image.new('RGB', (c * w, r * h))
for k, i in enumerate(ims):
    S.paste(i, ((k % c) * w, (k // c) * h))
S.save(o, quality=90)
