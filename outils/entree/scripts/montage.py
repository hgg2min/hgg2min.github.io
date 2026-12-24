# Assemble le film : montage.py larg haut sortie.mp4 crf dossier_base [essai]
#   dossier_base contient S, A, B, C, D (images numérotées). « essai » : prend l'image la plus proche quand il en manque.
from film import *
import glob

PLANS = [('S', 27), ('A', 51), ('B', 69), ('C', 107), ('D', 115)]  # D s'arrête sur le ciel bleu tout vide : la page prend la suite


def lire_img(d, i, W, H, essai):
    f = f'{d}/{i:04d}.jpg'
    if not os.path.exists(f):
        assert essai, f
        L = sorted(glob.glob(d + '/*.jpg'), key=lambda q: abs(int(os.path.basename(q)[:4]) - i))
        f = L[0]
    im = np.asarray(Image.open(f))
    return im if im.shape[1] == W else cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA if im.shape[1] > W else cv2.INTER_CUBIC)


def adoucir(im, seuil=0.05):
    """bords en escalier de la fusée sur le ciel : moyenne le long du bord (principe FXAA), le reste ne bouge pas"""
    H, W = im.shape[:2]
    f = im.astype('f4') / 255
    l = f @ np.array([0.299, 0.587, 0.114], 'f4')
    d = lambda dx, dy: cv2.warpAffine(
        l, np.float32([[1, 0, -dx], [0, 1, -dy]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE
    )
    no, ne, so, se = d(-1, -1), d(1, -1), d(-1, 1), d(1, 1)
    mi = np.minimum.reduce([no, ne, so, se, l])
    ma = np.maximum.reduce([no, ne, so, se, l])
    zone = (ma - mi) > np.maximum(seuil, ma * 0.12)
    if not zone.any():
        return im
    dx = -((no + ne) - (so + se))
    dy = (no + so) - (ne + se)
    r = 1 / (np.minimum(np.abs(dx), np.abs(dy)) + np.maximum((no + ne + so + se) * 0.25 / 8, 1 / 128))
    dx = np.clip(dx * r, -8, 8)
    dy = np.clip(dy * r, -8, 8)
    y, x = np.mgrid[:H, :W].astype('f4')
    t = lambda k: cv2.remap(f, x + dx * k, y + dy * k, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    A = 0.5 * (t(1 / 3 - 0.5) + t(2 / 3 - 0.5))
    B = A * 0.5 + 0.25 * (t(-0.5) + t(0.5))
    lb = B @ np.array([0.299, 0.587, 0.114], 'f4')
    o = np.where(((lb < mi) | (lb > ma))[..., None], A, B)
    return np.where(zone[..., None], o * 255 + 0.5, im).clip(0, 255).astype('u1')


def zoom(im, z0, z1, vx, vy, px, py, n=14):
    """la caméra fonce : agrandit l'image de z0 à z1 pendant la pose (flou d'accélération), en amenant le point (vx, vy) de l'image en (px, py) de l'écran"""
    H, W = im.shape[:2]
    acc = np.zeros((H, W, 3), 'f4')
    for e in range(n):
        z = math.exp(math.log(z0) + (math.log(z1) - math.log(z0)) * (e + 0.5) / n)
        acc += cv2.warpAffine(
            im,
            np.float32([[z, 0, px * W - z * vx * W], [0, z, py * H - z * vy * H]]),
            (W, H),
            flags=cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REFLECT,
        )
    return acc / n


# de la vue du sol à la caméra de bord : elle fonce sur la fusée, puis se pose sur sa coque
FONCE, POSE, GRAND, RESTE = 13, 11, 16.0, 2.1


def images(W, H, base, essai=False, seul=None):
    k = 0
    NC = dict(PLANS)['C']
    port = H > W
    VC, VD = (
        ((0.5, 0.37), (0.52, 0.16)) if port else ((0.5, 0.325), (0.5, 0.12))
    )  # fusée dans la dernière vue du sol ; haut de la coque dans la première vue de bord

    def zc(i):
        u = max(0.0, (i - (NC - FONCE)) / FONCE)
        return math.exp(math.log(GRAND) * u**2.6)

    def zd(i):
        u = max(0.0, 1 - i / POSE)
        return math.exp(math.log(RESTE) * u**2.6)

    dern = None
    for p, n in PLANS:
        for i in range(n):
            if seul is None or k in seul or (p == 'C' and i == NC - 1):
                im = lire_img(f'{base}/{p}', i, W, H, essai)
                if p == 'C':
                    im = adoucir(im)
                if p == 'C' and i >= NC - FONCE:
                    u = (i - (NC - FONCE)) / FONCE
                    q = u * u * (3 - 2 * u)
                    im = zoom(im, zc(i), zc(i + 0.85), *VC, VC[0] + (0.5 - VC[0]) * q, VC[1] + (0.45 - VC[1]) * q)
                    im = (im + 0.5).clip(0, 255).astype('u1')
                if p == 'C' and i == NC - 1:
                    dern = im
                if p == 'D' and i < POSE:
                    im = zoom(im, zd(i), zd(i + 0.85), *VD, *VD)
                    if i < 2 and dern is not None:
                        q = (i + 1) / 3
                        g = zoom(dern, zc(NC + 0.3 * i) / zc(NC - 1), zc(NC + 0.3 * i + 0.85) / zc(NC - 1), 0.5, 0.45, 0.5, 0.45)
                        im = g * (1 - q) + im * q
                    im = (im + 0.5).clip(0, 255).astype('u1')
                if seul is None or k in seul:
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
            'fftdnoiz=sigma=2.2:amount=0.95:block=32:overlap=0.5:prev=1:next=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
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
