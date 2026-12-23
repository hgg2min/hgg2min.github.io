# Les images de l'écran d'entrée pour le site : s0_site.py format couches plaque.npy boite dossier [largeur]
#   <format>-silo.webp (fond un peu flou), <format>-pupitre.webp (pupitre détouré), <format>-bouton.webp (11 positions du bouton)
from s0_compo import *


def origine(n, c, bx):
    """retrouve au pixel près d'où vient le morceau rendu à part"""
    h, w = n.shape[:2]
    X, Y = int(bx[0] * w), int(bx[1] * h)
    b = (1e9, 0, 0)
    for dy in range(-2, 4):
        for dx in range(-2, 4):
            q = n[Y + dy : Y + dy + c.shape[0], X + dx : X + dx + c.shape[1], :3]
            if q.shape[:2] != c.shape[:2]:
                continue
            e = np.abs(q[-60:] - c[-60:, :, :3]).mean() + np.abs(q[:, :40] - c[:, :40, :3]).mean()
            b = min(b, (float(e), X + dx, Y + dy))
    return b


if __name__ == '__main__':
    fmt, ca, pl, bx, dos = sys.argv[1], sys.argv[2], sys.argv[3], [float(q) for q in sys.argv[4].split(',')], sys.argv[5]
    os.makedirs(dos, exist_ok=True)
    n = np.load(f'/tmp/rendu/tex/{ca}-n.npy').astype('f4')
    h, w = n.shape[:2]
    port = h > w
    f = np.load(pl).astype('f4')
    f = cv2.resize(f, (w, h), interpolation=cv2.INTER_CUBIC)
    f = flou_optique(np.maximum(f, 0), w * (0.0018 if not port else 0.0018 * 0.5625 / 0.21))
    R = dict(grain=0.0045, vign=0.30, contraste=1.18)
    EX = 0.45
    fd = developper(f, EX, **R)
    Image.fromarray(fd).save(f'{dos}/{fmt}-silo.webp', quality=88, method=6)
    I = developper(poser(f, n), EX, **R)
    a = np.clip(n[..., 3:], 0, 1)
    y0 = int(np.where(a[..., 0].max(1) > 0.004)[0][0]) - 2
    c = np.where(a > 0.004, (I - fd * (1 - a)) / np.maximum(a, 0.004), I).clip(0, 255)
    P = np.concatenate((c, a * 255), 2)[y0:]
    Image.fromarray((P + 0.5).astype('u1'), 'RGBA').save(f'{dos}/{fmt}-pupitre.webp', quality=90, alpha_quality=95, method=6)
    o = origine(n, np.load(f'/tmp/rendu/tex/{ca}-a1.npy').astype('f4'), bx)
    print('origine', o, 'boite', bx[0] * w, bx[1] * h)
    L = []
    for k in range(11):
        m = n.copy()
        if k:
            q = np.load(f'/tmp/rendu/tex/{ca}-a{k}.npy').astype('f4')
            m[o[2] : o[2] + q.shape[0], o[1] : o[1] + q.shape[1]] = q
        hh, ww = q.shape[:2] if k else np.load(f'/tmp/rendu/tex/{ca}-a1.npy', mmap_mode='r').shape[:2]
        v = developper(poser(f, m), EX, **R)
        L.append(v[o[2] : o[2] + hh, o[1] : o[1] + ww])
    Image.fromarray(np.concatenate(L, 0)).save(f'{dos}/{fmt}-bouton.webp', quality=88, method=6)
    print(
        'css poses : left',
        round(o[1] / w * 100, 3),
        'top',
        round(o[2] / h * 100, 3),
        'width',
        round(ww / w * 100, 3),
        'height',
        round(hh / h * 100, 3),
    )
    print({q: os.path.getsize(f'{dos}/{q}') // 1024 for q in sorted(os.listdir(dos))})
