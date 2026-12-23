import rasterio, numpy as np, os
from rasterio.windows import Window, from_bounds
from rasterio.warp import transform
from concurrent.futures import ThreadPoolExecutor

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIRANGE='YES')
S = 'S2B_17RNM_20240224_0_L2A'
u = f'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/17/R/NM/2024/2/{S}/'
x, y = transform('EPSG:4326', 'EPSG:32617', [-80.60408], [28.60839])
x, y = x[0], y[0]
print('pas de tir', x, y)


def lire(b):
    with rasterio.open('/vsicurl/' + u + b + '.tif') as d:
        g = d.read(1, out_shape=(2196, 2196))  # toute la tuile, 50 m
        w = from_bounds(x - 24000, y - 24000, x + 24000, y + 24000, d.transform)
        f = d.read(1, window=w, boundless=True, fill_value=0)  # 48 km, 10 m
        return g, f, d.bounds


with ThreadPoolExecutor(3) as ex:
    r = list(ex.map(lire, ['B04', 'B03', 'B02']))
G = np.stack([a[0] for a in r], -1)
F = np.stack([a[1] for a in r], -1)
print(G.shape, F.shape, r[0][2], F.max(), [np.percentile(F[..., i], [1, 50, 99]) for i in range(3)])
np.save('/tmp/rendu/refs/s2_large.npy', G)
np.save('/tmp/rendu/refs/s2_pres.npy', F)
with open('/tmp/rendu/refs/s2_pres.bin', 'wb') as b:
    np.array([F.shape[1], F.shape[0]], 'i4').tofile(b)
    F.astype('u2').tofile(b)  # lu par moteur/haut.cpp

from PIL import Image


def v(a):
    a = np.clip((a.astype('f4') - 1000 * 0) / 10000, 0, 1)
    a = np.clip(a / 0.3, 0, 1) ** (1 / 2.2)
    return Image.fromarray((a * 255).astype('u1'))


v(G[::2, ::2]).save('/tmp/rendu/out/s2_large.jpg')
v(F[1200:3600:2, 1200:3600:2]).save('/tmp/rendu/out/s2_pres.jpg', quality=90)
