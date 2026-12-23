# Forme des lettres HGG : distance signée au contour, en mètres (positive dans la lettre), angles un peu adoucis comme du verre poli
import numpy as np, cv2, sys
from PIL import Image, ImageDraw, ImageFont

haut_m = 520.0
H = 900
SS = 3
police = '/tmp/rendu/fontes/' + sys.argv[1]
f = ImageFont.truetype(police, 1000)
b = f.getbbox('H')
h = b[3] - b[1]
f = ImageFont.truetype(police, int(1000 * 760 * SS / h))
esp = 26 * SS
x = 70 * SS
L = []
for c in 'HGG':
    b = f.getbbox(c)
    L.append((c, x - b[0]))
    x += b[2] - b[0] + esp
W = (x - esp + 70 * SS) // SS
im = Image.new('L', (W * SS, H * SS), 0)
d = ImageDraw.Draw(im)
bh = f.getbbox('H')
y = (H * SS - (bh[3] - bh[1])) // 2 - bh[1]
for c, a in L:
    d.text((a, y), c, 255, font=f)
k = haut_m / (bh[3] - bh[1])  # mètres par pixel fin


def signee(m):
    return (
        cv2.distanceTransform(m.astype('u1'), cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
        - cv2.distanceTransform((~m).astype('u1'), cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    ) * k


s = signee(np.asarray(im) > 127)
convexe, creux = 16.0, 9.0  # rayons des angles saillants et rentrants
s = signee(s > convexe) + convexe
s = signee(s > -creux) - creux
s = cv2.GaussianBlur(cv2.resize(s, (W, H), interpolation=cv2.INTER_AREA), (0, 0), 1.6)
with open('/tmp/rendu/tex/lettres.sdf', 'wb') as F:
    np.array([W, H], 'i4').tofile(F)
    s.astype('f4').tofile(F)
K = k * SS
np.save('/tmp/rendu/tex/lettres.npy', np.array([W * K, H * K, (H - (bh[3] - bh[1]) / SS) / 2 * K]))
print(W, H, 'largeur', W * K, 'hauteur', H * K)
