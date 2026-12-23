# Cartes de détail du Globe (relief et profondeurs en aplats), à partir des tuiles d'altitude
# « terrarium » (AWS Open Data, données SRTM, GMTED2010, ETOPO1).
# Usage : python3 generer-relief.py <dossier de cache> ../assets/globe
import math, os, sys, urllib.request
from PIL import Image, ImageFilter

CACHE, OUT = sys.argv[1], sys.argv[2]
ZONES = {  # nom : ((ouest, sud, est, nord), niveau des tuiles) ; les mêmes boîtes que globe-zooms.json
    'malacca': ((95.0, -1.0, 106.5, 8.0), 8),
    'mandeb': ((41.0, 10.6, 46.2, 15.0), 9),
    'ormuz': ((53.0, 23.4, 59.4, 28.4), 9),
    'suez': ((30.0, 28.6, 34.6, 31.8), 9),
    'panama': ((-81.0, 8.0, -78.6, 10.0), 10),
    'gibraltar': ((-7.0, 34.8, -4.0, 37.0), 10),
    'turcs': ((25.6, 39.6, 29.8, 41.6), 10),
    'taiwan': ((116.0, 21.0, 124.0, 27.0), 8),
    'dbp': ((102.90, 21.28, 103.12, 21.50), 13),  # la cuvette de Diên Biên Phu : altitudes par paliers
}
# paliers propres à la cuvette : fond clair, hauteurs de plus en plus sombres, courbes de niveau entre les deux
CUVETTE = [(0, (163, 151, 112)), (500, (132, 117, 83)), (600, (112, 95, 66)), (800, (94, 77, 53)), (1000, (78, 63, 44)), (1200, (62, 50, 36))]
MER = [(-10000, (13, 30, 52)), (-200, (19, 47, 78)), (-50, (31, 72, 108))]  # du plus profond au moins profond
TERRE = [(0, (66, 63, 48)), (100, (92, 82, 55)), (500, (122, 104, 68)), (1500, (158, 138, 94))]

def tile(z, x, y):
    f = f'{CACHE}/{z}-{x}-{y}.png'
    if not os.path.exists(f):
        urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', f)
    return Image.open(f).convert('RGB')

for name, ((w, s, e, n), z) in ((k, v) for k, v in ZONES.items() if not sys.argv[3:] or k in sys.argv[3:]):
    N = 2 ** z
    mx = lambda lon: (lon + 180) / 360 * N * 256
    my = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N * 256
    x0, x1, y0, y1 = int(mx(w) // 256), int(mx(e) // 256), int(my(n) // 256), int(my(s) // 256)
    mos = Image.new('RGB', ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            mos.paste(tile(z, x, y), ((x - x0) * 256, (y - y0) * 256))
    W = 1800; H = round(W * (n - s) / (e - w))
    if name == 'dbp':
        src = mos.load(); mw, mh = mos.width - 1, mos.height - 1
        def alt_at(lon, lat):  # altitude interpolée entre les quatre points voisins
            px, py = mx(lon) - x0 * 256 - 0.5, my(lat) - y0 * 256 - 0.5
            i, j = max(0, min(mw - 1, int(px))), max(0, min(mh - 1, int(py))); u, v = max(0, min(1, px - i)), max(0, min(1, py - j))
            h = lambda c: c[0] * 256 + c[1] + c[2] / 256 - 32768
            return (h(src[i, j]) * (1 - u) + h(src[i + 1, j]) * u) * (1 - v) + (h(src[i, j + 1]) * (1 - u) + h(src[i + 1, j + 1]) * u) * v
        cls = Image.new('L', (W, H)); cp = cls.load()
        for j in range(H):
            for i in range(W):
                a_ = alt_at(w + (i + 0.5) / W * (e - w), n - (j + 0.5) / H * (n - s))
                cp[i, j] = sum(1 for lim, _ in CUVETTE[1:] if a_ >= lim)
        cls = cls.filter(ImageFilter.ModeFilter(7)); cp = cls.load()
        img = Image.new('RGB', (W, H)); px = img.load()
        for j in range(H):
            for i in range(W):
                k = cp[i, j]
                edge = k != cp[min(W - 1, i + 2), j] or k != cp[i, min(H - 1, j + 2)]
                px[i, j] = (196, 184, 146) if edge and k <= 3 else CUVETTE[k][1]
        img.quantize(16, dither=Image.Dither.NONE).save(f'{OUT}/{name}.png', optimize=True)
        print(name, W, H, os.path.getsize(f'{OUT}/{name}.png') // 1024, 'Ko')
        continue
    src = mos.load(); alt = [[0.0] * W for _ in range(H)]
    for j in range(H):
        sy = min(mos.height - 1, int(my(n - (j + 0.5) / H * (n - s)) - y0 * 256))
        for i in range(W):
            r, g, b = src[min(mos.width - 1, int(mx(w + (i + 0.5) / W * (e - w)) - x0 * 256)), sy]
            alt[j][i] = r * 256 + g + b / 256 - 32768
    def color(a):
        for lim, c in reversed(TERRE if a > 0 else MER):
            if a >= lim: return c
        return MER[0][1]
    img = Image.new('RGB', (W, H)); px = img.load()
    for j in range(H):
        for i in range(W):
            a = alt[j][i]; c = color(a)
            if a > 0 and (alt[j][max(0, i - 1)] <= 0 or alt[max(0, j - 1)][i] <= 0 or alt[j][min(W - 1, i + 1)] <= 0 or alt[min(H - 1, j + 1)][i] <= 0):
                c = (178, 166, 128)  # trait de côte
            px[i, j] = c
    img.quantize(16, dither=Image.Dither.NONE).save(f'{OUT}/{name}.png', optimize=True)
    print(name, W, H, os.path.getsize(f'{OUT}/{name}.png') // 1024, 'Ko')
