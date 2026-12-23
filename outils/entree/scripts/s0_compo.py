# pose le pupitre devant le silo flou et développe : s0_compo.py nom plaque.npy sortie.jpg [expo]
from film import *


def disque(r):
    n = int(math.ceil(r)) * 2 + 1
    y, x = np.mgrid[:n, :n] - n // 2
    k = np.clip(r + 0.5 - np.hypot(x, y), 0, 1).astype('f4')
    return k / k.sum()


def flou_optique(a, r):
    return a if r < 0.6 else cv2.filter2D(np.minimum(a, 40), -1, disque(r), borderType=cv2.BORDER_REPLICATE)


def poser(fond, pup):
    return fond * (1 - np.clip(pup[..., 3:], 0, 1)) + pup[..., :3]


if __name__ == '__main__':
    p = np.load(f'/tmp/rendu/tex/{sys.argv[1]}-n.npy').astype('f4')
    f = np.load(sys.argv[2]).astype('f4')
    h, w = p.shape[:2]
    f = cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA if f.shape[1] > w else cv2.INTER_CUBIC)
    f = flou_optique(f, w * 0.0018)
    ex = float(sys.argv[4]) if len(sys.argv) > 4 else 0.4
    Image.fromarray(developper(poser(f, p), ex, grain=0.006, vign=0.30, contraste=1.18)).save(sys.argv[3], quality=94)
