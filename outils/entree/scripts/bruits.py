# Bruits fractals en image (raccordables) : bien plus rapides à lire que les bruits calculés
import numpy as np
from PIL import Image

D = '/tmp/rendu/tex/'


def fbm(n, base, oct, pers, seed, crete=False):
    r = np.random.default_rng(seed)
    out = np.zeros((n, n), 'f4')
    a = 1
    tot = 0
    x = np.arange(n) / n
    for o in range(oct):
        f = base * 2**o
        if f > n // 2:
            break
        ang = r.random((f, f)) * 2 * np.pi
        gx, gy = np.cos(ang), np.sin(ang)
        p = x * f
        i0 = np.floor(p).astype(int) % f
        i1 = (i0 + 1) % f
        t = p - np.floor(p)
        s = t * t * t * (t * (t * 6 - 15) + 10)

        def c(iy, ix, dy, dx):
            return gx[np.ix_(iy, ix)] * dx[None] + gy[np.ix_(iy, ix)] * dy[:, None]

        a00, a01, a10, a11 = c(i0, i0, t, t), c(i0, i1, t, t - 1), c(i1, i0, t - 1, t), c(i1, i1, t - 1, t - 1)
        v = (a00 * (1 - s)[None] + a01 * s[None]) * (1 - s)[:, None] + (a10 * (1 - s)[None] + a11 * s[None]) * s[:, None]
        if crete:
            v = 0.5 - np.abs(v) * 1.4
        out += a * v.astype('f4')
        tot += a
        a *= pers
    out -= out.mean()
    out /= out.std() * 5
    return np.clip(out + 0.5, 0, 1)


n = 2048
a = np.stack([fbm(n, 4, 9, 0.62, 1), fbm(n, 24, 7, 0.66, 2), fbm(n, 6, 9, 0.55, 3, True)], -1)
Image.fromarray((a * 255).astype('u1')).save(D + 'bruit.png', compress_level=1)
# rayures fines dans tous les sens (micro-griffes) : 1 = griffe
from PIL import ImageDraw

im = Image.new('L', (2 * n, 2 * n), 0)
d = ImageDraw.Draw(im)
r = np.random.default_rng(9)
for _ in range(1500):
    x, y = r.random(2) * 2 * n
    t = r.random() * 6.283
    l = r.lognormal(3.6, 0.8)
    c = r.uniform(-0.6, 0.6)
    p = [(x + l * s * np.cos(t + c * s), y + l * s * np.sin(t + c * s)) for s in np.linspace(0, 1, 9)]
    for ox in (-2 * n, 0, 2 * n):
        for oy in (-2 * n, 0, 2 * n):
            d.line([(q[0] + ox, q[1] + oy) for q in p], fill=int(r.uniform(40, 220)), width=int(r.integers(1, 3)))
im.resize((n, n), Image.LANCZOS).save(D + 'griffes.png', compress_level=1)
print('ok')
