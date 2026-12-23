# Le fond de l'écran d'entrée : le silo vu depuis le poste de tir. plaque.py larg haut sortie.npy [portrait]
from plateau import *


def cam_s0(W, H, foc=32.0):
    O = np.array([0, -21.83, -42.9])
    return O, regard(O, O + [0, 1, -math.tan(math.radians(3.5))]), foc


if __name__ == '__main__':
    W, H, f = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    m = ouvrir_silo()
    m('taille', W, H)
    m('qualite', 6, 2, 40, 1)
    gyros(m, 0.3, 0.32, 0.0)
    O, r, fo = cam_s0(W, H)
    fo = float(sys.argv[4]) if len(sys.argv) > 4 else fo
    c = cam(*r, fo, W / H)
    m('camera', c, c)
    m('lampes', (1, 1, 1), (1, 1, 1))
    m('brume', 0.0065, 0, 0, 0.012, (0, 0, 0.02), 0, 0.5)
    a, z = m.image('/tmp/rendu/out/plaque.raw')
    np.save(f, a.astype('f2'))
    Image.fromarray(developper(a, 0.6, grain=0)).save(f.replace('.npy', '.jpg'), quality=93)
    cv2.imwrite(f.replace('.npy', '.hdr'), a[..., ::-1])
    m.fin()
    print(a.mean((0, 1)), np.percentile(a, 99))
