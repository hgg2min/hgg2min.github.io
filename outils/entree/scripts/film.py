# Pilote du moteur, caméra de cinéma et développement des images
import numpy as np, subprocess, math, os, sys
from PIL import Image
import cv2

cv2.setNumThreads(1)
MOT = '/tmp/rendu/moteur/moteur'


def nv(a):
    a = np.asarray(a, 'f8')
    return a / np.linalg.norm(a)


class Moteur:
    def __init__(s, scene):
        s.p = subprocess.Popen([MOT, scene], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)

    def __call__(s, mot, *a):
        x = []
        for v in a:
            x += [str(v)] if isinstance(v, str) else [f'{float(q):.7g}' for q in np.asarray(v, 'f8').ravel()]
        s.p.stdin.write(mot + ' ' + ' '.join(x) + '\n')
        s.p.stdin.flush()

    def image(s, f):
        s('image', f)
        r = s.p.stdout.readline().strip()
        assert r == f, r
        return lire(f)

    def fin(s):
        s.p.stdin.close()
        s.p.wait()


def lire(f):
    with open(f, 'rb') as F:
        w, h = np.fromfile(F, 'i4', 2)
        c = np.fromfile(F, 'f4', w * h * 3).reshape(h, w, 3)
        z = np.fromfile(F, 'f4', w * h).reshape(h, w)
    return c, z


def regard(pos, vise, roulis=0.0):
    d = nv(np.subtract(vise, pos))
    h = np.array([0, 0, 1.0]) if abs(d[2]) < 0.9995 else np.array([0, 1.0, 0])
    r = nv(np.cross(d, h))
    u = np.cross(r, d)
    c, s = math.cos(roulis), math.sin(roulis)
    return np.array(pos, 'f8'), r * c + u * s, u * c - r * s, d


def cam(p, r, u, d, focale, asp, foc=1e3, f=1e9, capteur=36.0):
    tx = capteur / 2 / focale
    return list(p) + list(r) + list(u) + list(d) + [tx, tx / asp, foc, focale / 1000 / (2 * f)]


# ---------- développement : halo optique, courbe de film (AgX), grain
A = np.array(
    [
        [0.842479062253094, 0.0784335999999992, 0.0792237451477643],
        [0.0423282422610123, 0.878468636469772, 0.0791661274605434],
        [0.0423756549057051, 0.0784336, 0.879142973793104],
    ],
    'f4',
)
Ai = np.array(
    [
        [1.19687900512017, -0.0980208811401368, -0.0990297440797205],
        [-0.0528968517574562, 1.15190312990417, -0.0989611768448433],
        [-0.0529716355144438, -0.0980434501171241, 1.15107367264116],
    ],
    'f4',
)
_x = np.linspace(0, 1, 4096, dtype='f8')
_y = 15.5 * _x**6 - 40.14 * _x**5 + 31.96 * _x**4 - 6.868 * _x**3 + 0.4298 * _x**2 + 0.1191 * _x - 0.00232


def agx(c, contraste=1.12, sat=1.18):
    v = np.maximum(c @ A.T, 1e-10)
    v = np.clip((np.log2(v) + 12.47393) / 16.5, 0, 1)
    v = np.interp(v, _x, _y).astype('f4')
    v = np.clip(v, 0, 1)
    if contraste != 1:
        v = np.where(v < 0.5, 0.5 * (2 * v) ** contraste, 1 - 0.5 * (2 - 2 * v) ** contraste)
    l = (v @ np.array([0.2126, 0.7152, 0.0722], 'f4'))[..., None]
    v = l + (v - l) * sat
    return np.clip(v @ Ai.T, 0, 1)


def halo(c, force=0.06, seuil=0.0, niv=6, anam=0.0):
    h, w = c.shape[:2]
    m = np.minimum(c, 60.0)
    s = np.maximum(m - seuil, 0)
    acc = np.zeros_like(c)
    a = s
    pds = [0.30, 0.24, 0.18, 0.13, 0.09, 0.06]
    pyr = []
    for i in range(niv):
        a = cv2.resize(cv2.GaussianBlur(a, (0, 0), 1.6), (max(2, a.shape[1] // 2), max(2, a.shape[0] // 2)), interpolation=cv2.INTER_AREA)
        pyr.append(cv2.GaussianBlur(a, (0, 0), 2.2))
    r = None
    for i in reversed(range(niv)):
        q = pyr[i] * pds[i]
        r = q if r is None else q + cv2.resize(r, (q.shape[1], q.shape[0]), interpolation=cv2.INTER_LINEAR)
    acc = cv2.resize(r, (w, h), interpolation=cv2.INTER_LINEAR)
    o = c * (1 - force) + acc * force
    if anam > 0:
        q = np.maximum(cv2.resize(m, (w // 4, h // 4), interpolation=cv2.INTER_AREA) - 6, 0)
        q = cv2.blur(cv2.blur(cv2.GaussianBlur(q, (0, 0), 0.8), (w // 24, 1)), (w // 14, 1))
        o = o + cv2.resize(q, (w, h), interpolation=cv2.INTER_LINEAR) * np.array([0.55, 0.75, 1.3], 'f4') * anam
    return o


def developper(c, expo=0.0, force=0.06, grain=0.012, vign=0.22, graine=0, anam=0.0, teinte=(1, 1, 1), contraste=1.12, sat=1.18):
    c = c * (2.0**expo) * np.array(teinte, 'f4')
    c = halo(c, force, anam=anam)
    h, w = c.shape[:2]
    if vign:
        y, x = np.mgrid[-1 : 1 : h * 1j, -1 : 1 : w * 1j].astype('f4')
        c = c * (1 - vign * np.clip((x * x + y * y * 0.8) / 1.8, 0, 1) ** 1.4)[..., None]
    v = agx(c, contraste, sat)
    if grain:
        r = np.random.default_rng(graine)
        g = cv2.GaussianBlur(r.standard_normal((h, w, 3)).astype('f4'), (0, 0), 0.7) * 1.9
        g = g * 0.35 + g.mean(-1, keepdims=True) * 0.9
        v = v + g * grain * (0.45 + 1.1 * np.sqrt(np.clip(v, 0, 1)) * (1 - v) * 2)
    return (np.clip(v, 0, 1) * 255 + 0.5).astype('u1')
