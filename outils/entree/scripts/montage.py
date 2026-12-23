# Assemble le film : montage.py larg haut sortie.mp4 crf dossier_base [essai]
#   dossier_base contient S, A, B, C, D (images numérotées). « essai » : prend l'image la plus proche quand il en manque.
from film import *
import glob

PLANS = [('S', 27), ('A', 51), ('B', 69), ('C', 107), ('D', 206)]


def bruit_tuile(n, pente, graine):
    r = np.random.default_rng(graine)
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None])
    f[0, 0] = 1
    s = f ** (-pente / 2)
    s[0, 0] = 0
    s[f < 2.5 / n] = 0
    a = np.fft.irfft2(np.fft.rfft2(r.standard_normal((n, n))) * s, s=(n, n))
    a = (a - a.mean()) / a.std()
    return a.astype('f4')


class Nuee:
    """fumée ou nuage qui passe tout contre l'objectif : couvre l'image puis la découvre"""

    def __init__(s, W, H):
        s.W, s.H = W, H
        a = bruit_tuile(1024, 3.3, 3)
        b = np.abs(bruit_tuile(1024, 3.0, 8))
        s.n = np.clip(0.5 + 0.20 * a - 0.16 * (b - 0.8), 0, 1)
        s.m = np.clip(0.5 + 0.22 * bruit_tuile(1024, 3.1, 21), 0, 1)
        y, x = np.mgrid[:H, :W].astype('f4')
        q = max(W, H)
        s.x = (x - W / 2) / q
        s.y = (y - H * 0.5) / q

    def lire(s, t, z, ox, oy):
        return cv2.remap(
            t,
            ((s.x * z + ox) % 1 * 1024).astype('f4'),
            ((s.y * z + oy) % 1 * 1024).astype('f4'),
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_WRAP,
        )

    def couvrir(s, im, p, k, bas, coul, loin):
        """p : 0 rien, 1 tout blanc ; k : avance ; bas : la nuée monte d'abord d'en bas ; loin : elle s'éloigne au lieu de foncer sur nous"""
        if p <= 0:
            return im
        acc = 0
        lum = 0
        for e in range(5):
            u = k + e * 0.10
            z1 = 0.95 * (0.62 if loin else 1) * math.exp((0.075 if loin else -0.16) * u)
            z2 = 0.55 * math.exp((0.10 if loin else -0.24) * u)
            n = 0.62 * s.lire(s.n, z1, 0.37, 0.21 + 0.02 * u) + 0.38 * s.lire(s.m, z2, 0.11, 0.63 + 0.03 * u)
            acc = acc + n
            lum = lum + s.lire(s.m, z1 * 1.02, 0.36, 0.20 + 0.02 * u)
        n = acc / 5
        lum = lum / 5
        se = 1.02 - 1.35 * p + (bas * (0.5 - (s.y * max(s.W, s.H) / s.H + 0.5)) * 0.8 * (1 - p))
        a = np.clip((n - se) / (0.52 if loin else 0.34), 0, 1)
        a = a * a * (3 - 2 * a)
        a = np.maximum(a, np.clip((p - 0.80) / 0.17, 0, 1))
        c = np.array(coul, 'f4')[None, None] * (
            1 + (np.clip(0.55 * n + 0.45 * lum, 0, 1)[..., None] - 0.5) * 0.42 * (1 - 0.8 * max(0, p - 0.6) / 0.4)
        )
        return (im.astype('f4') * (1 - a[..., None]) + np.clip(c, 0, 255) * a[..., None] + 0.5).clip(0, 255).astype('u1')


def lire_img(d, i, W, H, essai):
    f = f'{d}/{i:04d}.jpg'
    if not os.path.exists(f):
        assert essai, f
        L = sorted(glob.glob(d + '/*.jpg'), key=lambda q: abs(int(os.path.basename(q)[:4]) - i))
        f = L[0]
    im = np.asarray(Image.open(f))
    return im if im.shape[1] == W else cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA if im.shape[1] > W else cv2.INTER_CUBIC)


def images(W, H, base, essai=False, seul=None):
    nu = Nuee(W, H)
    k = 0
    for p, n in PLANS:
        for i in range(n):
            if seul is None or k in seul:
                im = lire_img(f'{base}/{p}', i, W, H, essai)
                if p == 'C' and i >= 95:
                    q = (i - 94) / 12
                    im = nu.couvrir(im, q**1.25, i - 95, 1.0, (233 - 6 * (1 - q), 225 - 14 * (1 - q), 218 - 22 * (1 - q)), False)
                if p == 'D' and i <= 13:
                    q = 1 - i / 13
                    im = nu.couvrir(im, q**0.9, i, 0.0, (233, 229, 225), True)
                yield k, im
            k += 1


if __name__ == '__main__':
    W, H, sortie, crf, base = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]
    essai = 'essai' in sys.argv
    if sortie.endswith('.jpg'):  # planche de contrôle : montage.py 640 400 x.jpg 0 base essai 250,255,...
        L = [int(q) for q in sys.argv[7].split(',')]
        I = [im for k, im in images(W, H, base, essai, set(L))]
        c = 4
        I += [np.zeros_like(I[0])] * (-len(I) % c)
        Image.fromarray(np.concatenate([np.concatenate(I[j : j + c], 1) for j in range(0, len(I), c)], 0)).save(sortie, quality=92)
        sys.exit()
    # transfert sRGB : mêmes couleurs que les images de la page (en bt709, Safari et Chrome sur Mac éclaircissent un peu le film)
    p = subprocess.Popen(
        [
            'ffmpeg',
            '-v',
            'error',
            '-y',
            '-f',
            'rawvideo',
            '-pix_fmt',
            'rgb24',
            '-s',
            f'{W}x{H}',
            '-r',
            '30',
            '-i',
            '-',
            '-vf',
            'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
            '-c:v',
            'libx264',
            '-preset',
            'slow' if not essai else 'veryfast',
            '-profile:v',
            'high',
            '-crf',
            crf,
            '-x264-params',
            'aq-mode=3:aq-strength=0.9:deblock=-1,-1:psy-rd=1.0,0.05:keyint=60:bframes=4',
            '-colorspace',
            'bt709',
            '-color_primaries',
            'bt709',
            '-color_trc',
            'iec61966-2-1',
            '-color_range',
            'tv',
            '-movflags',
            '+faststart',
            '-an',
            sortie,
        ],
        stdin=subprocess.PIPE,
    )
    n = 0
    for k, im in images(W, H, base, essai):
        p.stdin.write(im.tobytes())
        n += 1
    p.stdin.close()
    assert p.wait() == 0
    print(n, 'images', round(n / 30, 2), 's', os.path.getsize(sortie) // 1024, 'Ko')
