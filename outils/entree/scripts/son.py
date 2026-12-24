# Le son de l'entrée. Les bruitages sont entièrement fabriqués par le calcul (aucun enregistrement) : bouton, alarme, portes du
# silo, vapeur, allumage, décollage, caméra de bord, largage, chute, arrivée d'HGG, puis les petits sons des éléments de l'accueil.
# La musique vient de musique.py : une partition jouée par un orchestre d'échantillons libres, calée sur les coupes du film.
# Usage : python -I scripts/lance.py son.py sortie.wav     (écrit aussi sortie.json : où commence chaque son)
import numpy as np, sys, json, wave
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR = 48000
PI2 = 2 * np.pi


def n_(s):
    return int(round(s * SR))


def db(x):
    return 10 ** (np.asarray(x, 'f8') / 20)


def cle(t, *k):
    k = np.array(k, 'f8')
    return np.interp(t, k[:, 0], k[:, 1])  # courbe par points (temps, valeur)


def bande(f, lo, hi, a=2.0, b=2.0):
    f = np.maximum(f, 1)
    return 1 / np.sqrt((1 + (lo / f) ** (2 * a)) * (1 + (f / hi) ** (2 * b)))


def peindre(dur, mag, graine, n=2048, corr=0.35):
    """bruit stéréo dont le spectre change dans le temps : mag(t, f) donne l'amplitude voulue"""
    h = n // 4
    nt = int(np.ceil(dur * SR / h)) + 4
    f = np.fft.rfftfreq(n, 1 / SR)
    t = np.arange(nt) * h / SR
    M = np.broadcast_to(mag(t[:, None], f[None]), (nt, len(f)))
    r = np.random.default_rng(graine)
    g = lambda: r.standard_normal((nt, len(f))) + 1j * r.standard_normal((nt, len(f)))
    c = g()
    w = np.hanning(n)
    o = np.zeros((2, nt * h + n))
    for k in (0, 1):
        x = np.fft.irfft((np.sqrt(corr) * c + np.sqrt(1 - corr) * g()) * M, n, axis=1) * w
        for i in range(nt):
            o[k, i * h : i * h + n] += x[i]
    o = o[:, n // 2 : n // 2 + n_(dur)]
    return o / (np.sqrt(n) * 0.61)


def pan(x, p):
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    return np.stack((x * np.cos(a), x * np.sin(a))) * np.sqrt(2)


def modes(F, A, D, dur, graine=0, montee=0.0004):
    t = np.arange(n_(dur)) / SR
    r = np.random.default_rng(graine)
    x = sum(a * np.sin(PI2 * f * t + r.uniform(0, 6.28)) * np.exp(-t / d) for f, a, d in zip(F, A, D))
    return x * np.minimum(1, t / montee)


def ri(dur, rt, graine, avant=0.0, premiers=()):
    """réponse d'une salle : bruit qui s'éteint, chaque bande à sa vitesse ; rt = [(fréquence, durée à -60 dB)…]"""
    r = np.random.default_rng(graine)
    n = n_(dur)
    t = np.arange(n) / SR
    o = np.zeros((2, n))
    L = sorted(rt)
    for i, (f, d) in enumerate(L):
        lo = 0 if i == 0 else np.sqrt(L[i - 1][0] * f)
        hi = SR / 2.05 if i == len(L) - 1 else np.sqrt(L[i + 1][0] * f)
        s = (
            butter(2, hi, 'low', fs=SR, output='sos')
            if i == 0
            else butter(2, lo, 'high', fs=SR, output='sos') if i == len(L) - 1 else butter(2, (lo, hi), 'band', fs=SR, output='sos')
        )
        o += sosfilt(s, r.standard_normal((2, n)), axis=1) * np.exp(-6.91 * t / d)
    o *= np.minimum(1, t / 0.004)
    o /= np.sqrt((o**2).sum(1, keepdims=True))
    o = np.concatenate((np.zeros((2, n_(avant))), o), 1)
    for q, g, p in premiers:
        o[:, n_(q)] += g * np.array([1 - max(0, p), 1 + min(0, p)])
    return o


def salle(x, h, mouille, sec=1.0):
    x = x if x.ndim == 2 else np.stack((x, x))
    y = np.stack([fftconvolve(x[k], h[k]) for k in (0, 1)])
    y *= mouille
    y[:, : x.shape[1]] += x * sec
    return y


class Piste:
    def __init__(s, dur):
        s.x = np.zeros((2, n_(dur)))

    def pose(s, t, x, g=0.0, p=None):
        x = pan(x, p) if p is not None and x.ndim == 1 else x if x.ndim == 2 else np.stack((x, x))
        i = n_(t)
        j = max(0, -i)
        m = min(x.shape[1], s.x.shape[1] - i)
        if m > j:
            s.x[:, i + j : i + m] += x[:, j:m] * db(g)


def passe(x, bas=None, haut=None, o=2):
    if bas:
        x = sosfilt(butter(o, bas, 'high', fs=SR, output='sos'), x, axis=-1)
    if haut:
        x = sosfilt(butter(o, haut, 'low', fs=SR, output='sos'), x, axis=-1)
    return x


def niveau(x, d):
    return x * db(d) / (np.sqrt((x**2).mean()) + 1e-12)  # règle le volume moyen (en dB)


def fort(x, d):  # règle le passage le plus fort (sur un vingtième de seconde), en dB
    from scipy.ndimage import uniform_filter1d

    return x * db(d) / (np.sqrt(uniform_filter1d((np.atleast_2d(x) ** 2).mean(0), n_(0.05), mode='constant').max()) + 1e-12)


def crete(x, d):
    return x * db(d) / (np.abs(x).max() + 1e-12)


def fondu(x, a, b):
    n = x.shape[-1]
    t = np.arange(n) / SR
    return x * np.minimum(1, t / max(a, 1e-4)) * np.minimum(1, (n / SR - t) / max(b, 1e-4))


def lent(dur, f, graine):
    n = n_(dur)
    r = np.random.default_rng(graine)
    k = int(dur * f) + 4
    return np.interp(np.arange(n) / SR * f, np.arange(k), r.standard_normal(k))  # variation lente au hasard


# ---------- les moments du film (secondes)
A, B, C, D = 0.9, 2.6, 4.9, 8.467
ALLUME, NEZ, FLAMME = 4.72, 5.95, 7.6
FONCE = D - 13 / 30
LARGUE = D + 45 / 30
LOIN = 12.2
HGG = 12.55
POSE = 13.9
FIN = 15.133
DUR = 20.0
SILO = ri(
    3.4,
    ((120, 3.2), (400, 2.8), (1200, 2.0), (4000, 1.0), (9000, 0.45)),
    1,
    0.012,
    ((0.016, 0.5, -0.6), (0.031, 0.4, 0.7), (0.054, 0.3, -0.3), (0.083, 0.22, 0.5)),
)
DEHORS = ri(1.6, ((150, 1.1), (900, 0.8), (4000, 0.35)), 2, 0.09, ((0.115, 0.35, 0.8), (0.19, 0.22, -0.7), (0.31, 0.12, 0.5)))
CABINE = ri(0.5, ((200, 0.35), (1500, 0.28), (6000, 0.16)), 3, 0.004, ((0.007, 0.5, 0.4), (0.011, 0.4, -0.5)))
CIEL = ri(5.0, ((150, 4.4), (600, 4.2), (2000, 3.2), (6000, 1.6)), 4, 0.03)


def bouton():
    """gros bouton coup de poing : la course, puis le contact qui claque"""
    x = np.zeros(n_(0.9))
    t = np.arange(len(x)) / SR

    def pose(s, y, g):
        i = n_(s)
        x[i : i + len(y)] += y[: len(x) - i] * g

    r = np.random.default_rng(5)
    fr = passe(r.standard_normal(n_(0.05)), 900, 5200) * np.linspace(0.2, 1, n_(0.05)) ** 2
    pose(0.0, fr, 0.10)  # frottement du ressort
    pose(0.040, modes((92, 141, 233, 377), (1, 0.8, 0.45, 0.3), (0.075, 0.05, 0.03, 0.02), 0.4, 1), 0.9)  # le corps
    pose(
        0.043,
        modes((640, 1130, 1870, 2930, 4410, 6230), (0.5, 0.6, 0.55, 0.4, 0.28, 0.15), (0.022, 0.017, 0.012, 0.009, 0.006, 0.004), 0.2, 2),
        0.42,
    )  # le contact
    pose(0.074, modes((1510, 2480, 3950, 5480), (0.6, 0.5, 0.35, 0.2), (0.010, 0.008, 0.006, 0.004), 0.1, 3), 0.20)
    pose(0.04, modes((48,), (1,), (0.13,), 0.6, 4, 0.004), 0.55)
    return crete(salle(x, CABINE, 0.32), -5)


def corne(dur, f0=220.0):
    """alarme douce : une corne grave et ronde, dont la note monte puis retombe comme une sirène lointaine (la et sa quinte, accordés au reste)"""
    t = np.arange(n_(dur)) / SR
    k = t / dur
    f = (
        f0
        * 2 ** (cle(k, (0, -4.0), (0.12, -1.6), (0.30, -0.25), (0.50, 0), (0.70, -0.2), (0.88, -1.5), (1, -3.6)) / 12)
        * (1 + 0.0022 * np.sin(PI2 * 5.1 * t))
    )
    o = 0
    for q, g in ((1.0, 1.0), (1.0032, 0.75), (0.5, 0.60), (1.4983, 0.16)):
        ph = PI2 * np.cumsum(f * q) / SR
        o = o + g * sum(a * np.sin(h * ph + 0.6 * h * h) for h, a in ((1, 1.0), (2, 0.30), (3, 0.17), (4, 0.065), (5, 0.035)))
    return o * np.sin(np.pi * k) ** 1.4


def alarme(P):
    c = passe(corne(0.86), 90, 1300)
    c = (
        c
        + 0.035
        * np.abs(c).max()
        * passe(np.random.default_rng(14).standard_normal(len(c)), 350, 1100)
        * np.sin(np.pi * np.arange(len(c)) / len(c)) ** 2
    )  # un peu de souffle
    for i, t in enumerate((0.38, 1.38, 2.38, 3.38)):
        if t < A:
            y = salle(c, CABINE, 0.5, 0.7)
            y = salle(y, DEHORS, 0.5, 0.7)
            g = -25.5
        elif t < 2.3:
            y = salle(pan(c, -0.35), DEHORS, 0.8, 0.6)
            g = -25
        else:
            y = salle(pan(passe(c, 90, 950), 0.4 if i % 2 else -0.3), SILO, 1.0, 0.30)
            g = -24.5
        y = fort(y, g)
        P.pose(t, y * cle(np.arange(y.shape[1]) / SR + t, (0, 1), (4.45, 1), (4.70, 0.1), (5.2, 0)))


def relais(P):
    """les projecteurs s'éteignent : relais, puis la tension qui retombe"""
    r = np.random.default_rng(11)
    for t, p in ((0.10, -0.6), (0.17, 0.5), (0.235, -0.2), (0.33, 0.3)):
        P.pose(
            t,
            salle(
                pan(
                    modes((1240, 2130, 3360, 5120), (1, 0.8, 0.5, 0.3), (0.012, 0.009, 0.006, 0.004), 0.15, int(t * 1000))
                    + 0.8 * modes((165, 260), (1, 0.6), (0.03, 0.02), 0.15, 7),
                    p,
                ),
                CABINE,
                0.5,
            ),
            -17,
        )
    t = np.arange(n_(0.8)) / SR
    f = 60 * np.exp(-t / 0.5) + 28
    P.pose(0.12, np.tanh(1.6 * np.sin(PI2 * np.cumsum(f) / SR)) * np.exp(-t / 0.28), -13)
    P.pose(0.0, fondu(niveau(peindre(1.0, lambda t, f: bande(f, 70, 260) + 0.10 * bande(f, 900, 2500), 12), -36), 0.05, 0.1), 0)


def vapeur(P):
    """jets de vapeur : dehors au bord des portes, puis les six buses du puits"""
    P.pose(
        A,
        fondu(
            niveau(
                peindre(
                    1.72,
                    lambda t, f: bande(f, 1500, 8500, 1.5, 1.2)
                    * cle(t, (0, 0.35), (0.5, 0.6), (1.2, 1.0), (1.7, 1.1))
                    * (1 + 0.25 * np.sin(PI2 * 3.1 * t)),
                    21,
                    1024,
                    0.2,
                ),
                -28,
            ),
            0.012,
            0.012,
        ),
        0,
    )
    for i, (t, p, d) in enumerate(
        ((2.45, 0.7, 1.5), (2.70, -0.7, 1.4), (2.95, 0.5, 1.4), (3.10, -0.6, 1.5), (3.40, -0.3, 1.2), (3.60, 0.6, 1.1))
    ):
        x = peindre(
            d,
            lambda t, f, i=i: bande(f, 1900 + 260 * i, 9000, 2.0, 1.2)
            * np.where(t < 0.03, t / 0.03, 1)
            * np.exp(-np.maximum(0, t - 0.25) / 0.42)
            * (1 + 0.5 * np.exp(-t / 0.05)),
            30 + i,
            1024,
            0.6,
        )
        y = salle(np.stack((x[0] * (1 - max(0, p) * 0.75), x[1] * (1 + min(0, p) * 0.75))), SILO, 0.55, 0.9)
        y = fort(y, -25.5)
        P.pose(t, y * cle(np.arange(y.shape[1]) / SR + t, (0, 1), (4.8, 1), (5.5, 0.2), (6.5, 0)), 0)


def portes(P):
    """verrous, moteurs hydrauliques, tôles qui travaillent, butée"""
    choc = lambda g, k=1.0: modes(
        np.array((61, 97, 154, 233, 371, 547, 811, 1240, 1890, 2710)) * k,
        (1.0, 0.9, 0.7, 0.55, 0.42, 0.34, 0.24, 0.16, 0.10, 0.06),
        (0.42, 0.55, 0.70, 0.62, 0.50, 0.38, 0.28, 0.18, 0.12, 0.07),
        2.4,
        g,
    ) + 0.7 * modes((44,), (1,), (0.30,), 2.4, 9, 0.006)
    P.pose(0.93, fort(salle(pan(choc(41, 1.35), 0.25), DEHORS, 0.55), -17))
    P.pose(1.06, fort(salle(pan(choc(42, 1.75), -0.4), DEHORS, 0.5), -21))
    P.pose(4.52, fort(salle(pan(choc(43, 1.2), 0.1), SILO, 0.7), -16))
    d = 3.75
    t = np.arange(n_(d)) / SR
    v = cle(t, (0, 0), (0.35, 0.55), (1.2, 1), (3.1, 1), (3.6, 0.3), (d, 0))
    f = 58 + 46 * v + 1.2 * lent(d, 7, 44)
    ph = PI2 * np.cumsum(f) / SR
    m = (
        sum(np.sin(ph * k + k) * a for k, a in ((1, 1.0), (2, 0.75), (3, 0.5), (4, 0.42), (6, 0.24), (9, 0.16), (14, 0.09)))
        * (0.35 + 0.65 * v)
        * (1 + 0.12 * lent(d, 18, 45))
    )
    sort = np.concatenate((salle(m[: n_(B - 0.97)], DEHORS, 0.4), np.zeros((2, 1))), 1)
    P.pose(0.97, fort(fondu(np.stack((m, np.roll(m, 160))), 0.05, 0.3), -27))
    g = niveau(
        peindre(
            d,
            lambda t, f: bande(f, 42, 130, 3, 1.6) * cle(t, (0, 0.2), (0.4, 0.8), (3.2, 1), (d, 0.2))
            + 0.16 * bande(f, 140, 700, 2, 1.5) * cle(t, (0, 0.3), (1, 1), (3.3, 0.8), (d, 0)),
            46,
            4096,
        ),
        -25,
    )
    P.pose(0.95, fondu(g, 0.08, 0.3), 0)
    r = np.random.default_rng(47)  # tôles : grincements graves, frottement saccadé
    for t0, F, du, p in ((1.35, 118, 1.0, 0.5), (2.72, 87, 1.5, -0.4), (3.55, 133, 1.0, 0.5)):
        t = np.arange(n_(du)) / SR
        f = F * (1 + 0.16 * np.sin(np.pi * t / du) + 0.02 * lent(du, 14, int(F)))
        s = np.cumsum(f) / SR
        e = ((s % 1) ** 5) * (0.6 + 0.4 * lent(du, 22, int(F) + 1))
        y = sum(
            sosfilt(butter(1, (q * 0.965, q * 1.035), 'band', fs=SR, output='sos'), e) * a
            for q, a in ((F * 2.02, 1.0), (F * 3.4, 0.9), (F * 5.3, 0.8), (F * 8.1, 0.55), (F * 12.7, 0.35))
        )
        P.pose(t0, fort(salle(pan(fondu(y, 0.12, 0.35), p), SILO if t0 > 2.5 else DEHORS, 0.6), -26))


def montee(P):
    """la tension monte jusqu'à l'allumage"""
    d = ALLUME - B
    t = np.arange(n_(d)) / SR
    k = t / d
    o = 0
    for q, g in ((36.7, 1.0), (36.9, 0.8), (55.0, 0.7), (73.4, 0.6), (73.9, 0.5), (110.0, 0.35)):
        ph = PI2 * np.cumsum(q * (1 + 0.06 * k**3)) / SR
        for h in range(1, 13):
            o = o + g * np.sin(h * ph + h) / h * np.exp(-h * q / (160 + 900 * k**2))
    P.pose(
        B,
        np.stack((o, np.roll(o, 220)))
        * (0.12 + 0.88 * k**2)
        * (1 - 0.35 * k * (0.5 + 0.5 * np.sin(PI2 * (3 * t + 1.6 * t**2))))
        * db(-24)
        / np.sqrt((o[-n_(0.3) :] ** 2).mean()),
    )
    P.pose(
        ALLUME - 1.1,
        fort(
            peindre(1.1, lambda t, f: bande(f, 300 + 900 * (t / 1.1) ** 2, 1600 + 6000 * (t / 1.1) ** 2) * (t / 1.1) ** 3.2, 51, 1024), -21
        ),
    )


def roulement(dur, graine, dens, doux_=1.0):
    """crépitement d'un moteur-fusée : ondes de choc irrégulières, par paquets ; doux_ allonge chaque onde (plus grave, plus grosse)"""
    r = np.random.default_rng(graine)
    n = n_(dur)
    o = np.zeros((2, n))
    t = np.arange(n_(0.06 * doux_)) / SR / doux_
    noy = np.where(t < 0.0004, t / 0.0004, np.exp(-(t - 0.0004) / 0.0024) * 1.25 - 0.25 * np.exp(-(t - 0.0004) / 0.011))
    mod = np.clip(1 + 0.75 * lent(dur, 9, graine + 1), 0.08, 3)
    m = int(dur * dens * 2)
    q = r.uniform(0, dur, m)
    q = q[r.uniform(0, 2.2, m) < np.interp(q, np.arange(n) / SR, mod)]
    m = len(q)
    a = np.minimum(r.pareto(1.9, m) + 0.15, 9)
    for k in (0, 1):
        i = (np.clip(q + r.normal(0, 0.0016, m), 0, dur - 0.08) * SR).astype(int)
        x = np.zeros(n)
        np.add.at(x, i, a * r.uniform(0.35, 1, m))
        o[k] = fftconvolve(x, noy)[:n]
    return passe(o, 45 / doux_, 6500 / doux_**0.5, 1)


VALLEE = ri(
    5.0,
    ((60, 4.6), (200, 3.8), (700, 2.4), (2500, 1.1), (7000, 0.4)),
    6,
    0.07,
    ((0.13, 0.30, 0.9), (0.24, 0.22, -0.8), (0.42, 0.14, 0.5), (0.66, 0.08, -0.5)),
)


def moteurs(P):
    """allumage puis décollage ; les volumes suivent la caméra : au sol, à bord, puis la fusée qui s'éloigne.
    La puissance vient du contraste (tout se tait juste avant), du grave, du tremblement et des claquements, pas du volume."""
    i, j = n_(ALLUME - 0.36), n_(ALLUME + 1.6)
    t = np.arange(i, j) / SR
    P.x[:, i:j] *= cle(
        t, (ALLUME - 0.36, 1), (ALLUME - 0.13, 0.13), (ALLUME, 0.10), (ALLUME + 0.4, 0.4), (ALLUME + 1.6, 1)
    )  # l'air se retire
    t = np.arange(n_(2.8)) / SR
    f = 31 + 78 * np.exp(-t / 0.15)
    coup = np.tanh(2.6 * np.sin(PI2 * np.cumsum(f) / SR) * np.exp(-t / 0.75)) * np.minimum(1, t / 0.004)
    P.pose(ALLUME, fort(salle(coup, DEHORS, 0.30), -9.5))  # le coup : une note très grave qui plonge
    corps = modes((43, 61, 88, 127, 181, 263), (0.8, 1, 0.9, 0.65, 0.4, 0.2), (0.6, 0.5, 0.36, 0.24, 0.16, 0.10), 2.2, 60, 0.006)
    P.pose(ALLUME, fort(salle(corps, DEHORS, 0.5), -12.5))
    eclat = peindre(0.5, lambda t, f: bande(f, 260, 4200, 1.5, 1.0) * np.exp(-t / 0.07), 61, 1024)
    P.pose(ALLUME, fort(eclat, -14.5))
    x = np.zeros((2, n_(0.5)))
    x[:, : eclat.shape[1]] += eclat * 0.8
    x += corps[None, : x.shape[1]]
    P.pose(ALLUME, fort(salle(x, VALLEE, 1.0, 0.0), -19.5))  # et son écho, qui roule au loin
    d = LOIN + 1.6 - ALLUME
    v = lambda t, *k: db(cle(t + ALLUME, *k))
    sol = (
        (ALLUME, -26),
        (4.95, -13),
        (5.4, -9),
        (6.2, -5),
        (7.3, 0),
        (7.9, -3),
        (FONCE + 0.1, -4.5),
        (D - 0.02, 1),
        (D + 0.01, -5),
        (LARGUE - 0.03, -4.5),
        (LARGUE + 0.02, 0.5),
        (LARGUE + 0.35, -2.5),
        (LARGUE + 1.0, -11),
        (LOIN, -25),
        (LOIN + 1.6, -60),
    )
    # clarté du son : étouffée par la structure à bord (D → largage), puis de plus en plus sourde en s'éloignant
    haut = lambda t: np.exp(
        cle(
            t + ALLUME,
            *[
                (a, np.log(b))
                for a, b in (
                    (ALLUME, 700),
                    (5.2, 1300),
                    (6.2, 2000),
                    (7.3, 4200),
                    (D - 0.1, 5600),
                    (D + 0.005, 420),
                    (LARGUE - 0.02, 460),
                    (LARGUE + 0.02, 6000),
                    (LARGUE + 0.6, 2200),
                    (LARGUE + 1.3, 800),
                    (LOIN, 260),
                    (LOIN + 1.6, 120),
                )
            ]
        )
    )
    x = peindre(
        d,
        lambda t, f: v(t, *sol)
        * np.maximum(f, 20.0) ** -0.68
        * (1 + 0.8 * np.exp(-((np.log(np.maximum(f, 1) / 250) / 0.7) ** 2)) + 1.5 * np.exp(-((np.log(np.maximum(f, 1) / 74) / 0.42) ** 2)))
        / np.sqrt(1 + (36 / np.maximum(f, 1)) ** 5)
        / np.sqrt(1 + (f / haut(t)) ** 3),
        62,
        4096,
        0.4,
    )
    dehors = lambda a: db(
        cle(
            np.arange(a.shape[1]) / SR + ALLUME,
            (ALLUME, -40),
            (5.3, -18),
            (6.0, -9),
            (6.8, -2),
            (7.3, 0),
            (7.9, -1),
            (D - 0.02, 0),
            (D + 0.01, -26),
            (LARGUE - 0.02, -26),
            (LARGUE + 0.03, -2),
            (LARGUE + 0.5, -7),
            (LARGUE + 1.2, -19),
            (LOIN, -38),
            (LOIN + 1.5, -60),
        )
    )
    r_ = lambda y: np.sqrt((y[:, n_(2.1) : n_(3.0)] ** 2).mean())
    y = np.zeros_like(x)
    y += x * (db(-13.2) / r_(x))
    for q, g in ((roulement(d, 63, 230), -17.0), (roulement(d, 67, 30, 2.6), -16.0)):
        q = q * dehors(q)
        q = salle(q, DEHORS, 0.22)[:, : y.shape[1]]
        m = q.shape[1]
        y[:, :m] += q * (db(g) / r_(q))  # les claquements : petits et serrés, puis gros et rares
    t = np.arange(y.shape[1]) / SR
    y *= np.clip(1 + (0.16 * lent(d, 7, 64) + 0.10 * lent(d, 15, 68))[None, : y.shape[1]], 0.45, 1.7)  # tout tremble
    g = np.tanh(1.8 * np.sin(PI2 * np.cumsum(41 + 4 * lent(d, 4, 65)) / SR)) * v(np.arange(n_(d)) / SR, *sol) * (0.8 + 0.3 * lent(d, 6, 66))
    y = y + 0.085 * np.stack((g, g))[:, : y.shape[1]]
    y = np.tanh(1.45 * y) / 1.45
    P.pose(ALLUME, y, NIVEAU)
    e = passe(y[:, n_(LARGUE - ALLUME) : n_(LARGUE - ALLUME + 1.6)], 30, 700)
    P.pose(LARGUE, fort(salle(e, VALLEE, 1.0, 0.0), -25))  # la fusée partie, le ciel gronde encore un moment


NIVEAU = 0.0


def bord(P):
    """la caméra fonce sur la fusée, se pose, puis elle est à bord : vent, structure qui vibre"""
    d = D - FONCE + 0.06
    P.pose(
        FONCE - 0.12,
        fort(
            fondu(
                peindre(
                    d + 0.12,
                    lambda t, f: (t / d) ** 2.6 * bande(f, 180 + 1500 * (t / d) ** 2, 700 + 5200 * (t / d) ** 2, 2, 1.6),
                    71,
                    1024,
                    0.5,
                ),
                0.02,
                0.03,
            ),
            -11,
        ),
    )
    P.pose(D - 0.005, fort(modes((62, 98, 151, 248, 392), (1.0, 0.9, 0.7, 0.4, 0.25), (0.16, 0.12, 0.09, 0.05, 0.03), 0.9, 72, 0.002), -13))
    d = LARGUE - D
    af = lent(d + 0.1, 9, 73)
    x = peindre(d, lambda t, f: bande(f, 240, 1300, 2, 1.4) * (1 + 0.0 * t), 74, 2048, 0.25)
    P.pose(D, fort(fondu(x * (1 + 0.45 * af[None, : x.shape[1]]), 0.05, 0.01), -21))
    r = np.random.default_rng(75)
    for t in np.sort(r.uniform(D + 0.15, LARGUE - 0.1, 13)):
        P.pose(
            t,
            modes(
                np.array((830, 1410, 2290, 3480)) * r.uniform(0.85, 1.2),
                (1, 0.7, 0.5, 0.3),
                (0.018, 0.013, 0.009, 0.006),
                0.12,
                int(t * 997),
            ),
            -34 + r.uniform(-5, 3),
            r.uniform(-0.7, 0.7),
        )


def largage(P):
    """le verrou lâche, l'air comprimé, puis la chute : le vent tourne avec la caméra et finit par se calmer"""
    k = modes(
        (196, 311, 487, 733, 1130, 1760, 2690, 4020),
        (1, 0.9, 0.8, 0.6, 0.5, 0.35, 0.22, 0.12),
        (0.09, 0.10, 0.12, 0.09, 0.07, 0.05, 0.03, 0.02),
        0.7,
        81,
    )
    P.pose(LARGUE - 0.055, fort(k, -20), 0, -0.2)
    P.pose(LARGUE - 0.005, fort(k + 0.8 * modes((82,), (1,), (0.12,), 0.7, 82, 0.002), -14), 0, 0.1)
    P.pose(LARGUE, fort(peindre(0.6, lambda t, f: bande(f, 1400, 9000, 2, 1.2) * np.exp(-t / 0.13), 83, 1024), -17))
    d = HGG + 2.6 - LARGUE
    tr = (
        lambda t: 0.42 * np.exp(-(((t - 0.50) / 0.20) ** 2))
        + 0.62 * np.exp(-(((t - 1.18) / 0.26) ** 2))
        + 0.44 * np.exp(-(((t - 1.95) / 0.32) ** 2))
    )
    x = peindre(
        d,
        lambda t, f: (cle(t, (0, 0.25), (0.3, 0.32), (1.6, 0.26), (2.5, 0.12), (3.4, 0.05), (d, 0.0)) + tr(t))
        * (bande(f, 170 + 330 * tr(t), 620 + 1700 * tr(t), 2, 1.5) + 0.25 * np.exp(-(((f - 380 - 260 * tr(t)) / 60) ** 2))),
        84,
        2048,
        0.2,
    )
    P.pose(LARGUE, fort(x, -19.5))


def nuages(P):
    """HGG : une grande vague douce, puis un accord grave et clair (ré majeur, neuvième), très réverbéré"""
    P.pose(
        HGG - 0.55,
        fort(
            peindre(
                1.6,
                lambda t, f: bande(f, 260, 1500 + 2600 * np.exp(-(((t - 0.55) / 0.3) ** 2)), 2, 1.4)
                * np.where(t < 0.55, (t / 0.55) ** 2, np.exp(-(t - 0.55) / 0.42)),
                91,
                2048,
                0.3,
            ),
            -24,
        ),
    )
    P.pose(
        HGG,
        fort(
            salle(
                modes((36.7, 55.0, 73.4, 110.0, 146.8), (0.8, 0.8, 0.7, 0.42, 0.2), (0.95, 0.8, 0.7, 0.5, 0.35), 3.5, 92, 0.02), CIEL, 0.20
            ),
            -16.5,
        ),
    )
    d = DUR - HGG - 0.2
    t = np.arange(n_(d)) / SR
    o = np.zeros((2, len(t)))
    r = np.random.default_rng(93)
    for f, g, e in (
        (73.42, 0.9, 0.0),
        (110.0, 0.7, 0.05),
        (146.83, 0.75, 0.10),
        (185.0, 0.50, 0.22),
        (220.0, 0.42, 0.30),
        (293.66, 0.32, 0.42),
        (329.63, 0.26, 0.55),
        (440.0, 0.15, 0.70),
        (587.33, 0.08, 0.85),
    ):
        en = np.clip((t - e) / 0.75, 0, 1)
        en = en * en * (3 - 2 * en) * np.exp(-np.maximum(0, t - 2.4 - e * 0.5) / 1.35)
        for k in (0, 1):
            for dt in (-0.0021, 0.0004, 0.0026):
                ph = PI2 * f * (1 + dt * (1 if k else -1)) * t + r.uniform(0, 6.28) + 0.10 * np.sin(PI2 * (0.31 + 0.13 * k) * t)
                o[k] += (
                    g
                    * en
                    * (
                        np.sin(ph)
                        + 0.22 * np.sin(2 * ph) * np.exp(-f / 500)
                        + 0.10 * np.sin(3 * ph) * np.exp(-f / 300)
                        + 0.04 * np.sin(5 * ph) * np.exp(-f / 200)
                    )
                    / 3
                )
    P.pose(HGG + 0.05, fort(salle(o, CIEL, 0.42, 0.75), -19.5))


MIXAGE = {  # gain (dB), place (-1 à gauche, 1 à droite), coupe-bas et coupe-haut (Hz), part de salle, chaleur (saturation)
    'basses tenues': (1, 0.15, 28, 2200, 0.25, 0),
    'celli tenues': (2, 0.25, 45, 5000, 0.30, 0),
    'altos tenues': (2, 0.12, 120, 9000, 0.40, 0),
    'violons2 tenues': (0, -0.10, 180, 14000, 0.45, 0),
    'violons tenues': (1, -0.30, 220, 15000, 0.45, 0),
    'celli': (10, 0.25, 70, 7000, 0.25, 1.5),
    'altos': (10, 0.10, 140, 9000, 0.28, 1.2),
    'basses': (4, 0.20, 35, 3500, 0.20, 1.5),
    'violons': (10, -0.35, 220, 14000, 0.30, 0),
    'violons tremolo': (5, -0.30, 250, 12000, 0.45, 0),
    'altos tremolo': (5, 0.15, 160, 9000, 0.45, 0),
    'violons aigus': (0, -0.15, 350, 13000, 0.60, 0),
    'violons theme': (8, -0.25, 280, 15000, 0.45, 0),
    'violons2 theme': (5, 0.05, 220, 14000, 0.45, 0),
    'cors': (6, -0.18, 90, 6000, 0.50, 1.0),
    'cors theme': (6, -0.15, 90, 8000, 0.42, 1.6),
    'cors accords': (5, 0.10, 160, 7000, 0.45, 1.2),
    'cuivres': (6, 0.05, 90, 10000, 0.35, 1.8),
    'trompettes': (6, 0.14, 200, 13000, 0.40, 1.0),
    'trombones': (-1, 0.22, 60, 7000, 0.30, 2.2),
    'tuba': (-1, 0.05, 28, 3000, 0.22, 2.0),
    'choeur': (5, 0.0, 140, 12000, 0.60, 0),
    'choeur theme': (6, 0.0, 200, 12000, 0.65, 0),
    'cloches': (3, 0.20, 200, 12000, 0.60, 0),
    'harpe': (5, -0.30, 120, 13000, 0.50, 0),
    'taiko': (6, 0.0, 38, 7000, 0.35, 2.0),
    'grosse caisse': (9, 0.0, 26, 4000, 0.30, 2.0),
    'timbales': (2, 0.18, 40, 7000, 0.35, 1.0),
    'cymbales': (3, 0.05, 350, 16000, 0.30, 0),
    'caisse claire': (3, -0.12, 160, 13000, 0.35, 0),
}


def rugir(notes, dur, ouvre):
    """le grand cuivre grave des bandes-annonces : des dents de scie qui s'ouvrent puis se referment"""
    t = np.arange(n_(dur)) / SR
    r = np.random.default_rng(31)
    o = np.zeros((2, len(t)))
    e = np.minimum(1, t / 0.035) * np.exp(-np.maximum(0, t - 0.25) / (dur * 0.34))
    fc = 140 + ouvre * np.exp(-(((t - 0.16) / 0.30) ** 2)) + 0.35 * ouvre * np.exp(-t / 0.8)
    for q, g in notes:
        for k in range(6):
            f = q * 2 ** (r.normal(0, 7) / 1200)
            ph = PI2 * f * t + r.uniform(0, 6.28)
            h = np.arange(1, min(40, int(5200 / f)) + 1)
            y = sum(np.sin(j * ph) / j / np.sqrt(1 + (j * f / fc) ** 4) for j in h)
            a = (k / 5 - 0.5) * 1.2
            o += g * np.stack((y * (1 - a), y * (1 + a)))
    o = np.tanh(1.6 * o * e / (np.abs(o * e).max() + 1e-9))
    return fondu(o, 0.002, 0.2)


def musique(P):
    """l'orchestre (scripts/musique.py) : les bruitages s'effacent un peu devant lui, sauf l'allumage"""
    from musique import COUPE, orchestre

    O = orchestre()
    n = P.x.shape[1]
    sec = np.zeros((2, n))
    salle_ = np.zeros((2, n))
    for nom, x in O.items():
        g, p, bas, haut, part, chaud = MIXAGE[nom]
        x = passe(np.pad(x, ((0, 0), (0, n)))[:, :n], bas, haut) * db(g)
        if chaud:
            m = np.abs(x).max() + 1e-9
            x = np.tanh(chaud * x / m) / np.tanh(chaud) * m
        x = np.stack((x[0] * min(1, 1 - p), x[1] * min(1, 1 + p)))
        sec += x
        salle_ += x * part
        if nom == 'cymbales':  # la même cymbale à l'envers, qui aspire vers les temps forts
            for fin, d, v in ((COUPE, 1.5, -4), (LARGUE - 0.02, 1.2, -3), (HGG - 0.02, 0.8, -7)):
                i = n_(ALLUME)
                y = fondu(x[:, i : i + n_(d)], 0.004, 0.1)[:, ::-1] * db(v)
                j = n_(fin)
                sec[:, j - y.shape[1] : j] += y
                salle_[:, j - y.shape[1] : j] += 0.4 * y
    for t, notes, d, o, v in (
        (A, ((36.71, 1), (73.42, 0.8), (110, 0.4)), 1.9, 420, -15),
        (B, ((36.71, 1), (73.42, 0.9), (110, 0.5), (116.54, 0.25)), 1.5, 800, -14),
        (ALLUME, ((36.71, 1), (73.42, 0.9), (110, 0.5), (146.83, 0.4)), 1.6, 1300, -13),
        (LARGUE, ((58.27, 1), (116.54, 0.7), (174.61, 0.4)), 1.4, 1300, -14),
        (HGG, ((36.71, 1), (73.42, 0.9), (110, 0.5), (146.83, 0.35)), 2.4, 1000, -14),
    ):
        y = fort(rugir(notes, d, o), v)
        j = n_(t)
        y = y[:, : n - j]
        sec[:, j : j + y.shape[1]] += y
        salle_[:, j : j + y.shape[1]] += 0.3 * y
    for t, f, v in ((A, 36.7, -15), (B, 36.7, -12), (LARGUE, 58.3, -13), (HGG, 36.7, -12)):  # l'impact, très grave
        u = np.arange(n_(1.8)) / SR
        y = np.tanh(1.8 * np.sin(PI2 * np.cumsum(f * (1 + 1.3 * np.exp(-u / 0.05))) / SR) * np.exp(-u / 0.45)) * np.minimum(1, u / 0.003)
        y = fort(np.stack((y, y)), v)
        j = n_(t)
        y = y[:, : n - j]
        sec[:, j : j + y.shape[1]] += y
    hall = ri(
        3.0,
        ((120, 2.6), (500, 2.5), (2000, 2.0), (6000, 1.1)),
        23,
        0.022,
        ((0.019, 0.35, -0.7), (0.029, 0.30, 0.7), (0.043, 0.22, -0.3), (0.061, 0.18, 0.4)),
    )
    m = sec + np.stack([fftconvolve(salle_[k], hall[k])[:n] for k in (0, 1)]) * 0.9
    t = np.arange(n) / SR
    m *= cle(
        t,
        (0, 1),
        (COUPE, 1),
        (COUPE + 0.09, 0.12),
        (ALLUME - 0.01, 0.05),
        (ALLUME, 1),
        (HGG - 0.14, 0.92),
        (HGG - 0.07, 0.30),
        (HGG - 0.012, 0.25),
        (HGG - 0.004, 1.12),
        (HGG + 0.8, 1.12),
        (POSE, 1),
        (DUR, 1),
    )  # le silence avant l'allumage, et une respiration juste avant HGG
    e = np.sqrt(uniform_filter1d((m**2).mean(0), n_(0.12)))
    s = db(-19)
    m *= np.where(e > s, (np.maximum(e, 1e-9) / s) ** -0.28, 1)  # resserre un peu les écarts, comme au mastering
    m += 0.35 * passe(m, 4500, None, 1)
    m = passe(m, 26, None)
    P.x *= db(
        cle(
            t,
            (0, -2.5),
            (ALLUME - 0.2, -2.5),
            (ALLUME, -2),
            (ALLUME + 0.35, -2.5),
            (ALLUME + 1.0, -7),
            (D, -7),
            (D + 0.1, -4.5),
            (LARGUE, -4.5),
            (LARGUE + 0.6, -6.5),
            (HGG, -6),
            (DUR, -5),
        )
    )
    P.x += m * db(GAIN_MUSIQUE)


GAIN_MUSIQUE = -3.0


def petits():
    """les éléments de l'accueil : un souffle qui vient d'un côté, puis un petit choc rond, accordé sur l'accord d'HGG"""
    S = {}
    for nom, c in (('gauche', -1), ('droite', 1)):
        d = 0.42
        x = peindre(
            d,
            lambda t, f: np.clip(t / 0.05, 0, 1)
            * np.exp(-np.maximum(0, t - 0.17) / 0.06)
            * bande(f, 380 + 1400 * np.exp(-(((t - 0.16) / 0.08) ** 2)), 1500 + 4200 * np.exp(-(((t - 0.16) / 0.08) ** 2)), 2, 1.6),
            101 + c,
            512,
            0.7,
        )
        p = c * cle(np.arange(x.shape[1]) / SR, (0, 1), (0.2, 0.25), (0.42, 0))
        S[nom] = crete(np.stack((x[0] * np.sqrt((1 - p) / 2), x[1] * np.sqrt((1 + p) / 2))), -17)
    for nom, f in (('toc', 146.83), ('pop1', 293.66), ('pop2', 369.99), ('pop3', 440.0)):
        t = np.arange(n_(0.5)) / SR
        q = f * (1 + 0.9 * np.exp(-t / 0.011)) if nom != 'toc' else f * (1 + 0.5 * np.exp(-t / 0.018))
        y = (
            np.sin(PI2 * np.cumsum(q) / SR) * np.exp(-t / (0.055 if nom != 'toc' else 0.075)) * np.minimum(1, t / 0.0015)
            + 0.22 * np.sin(PI2 * np.cumsum(2.01 * q) / SR) * np.exp(-t / 0.03)
            + 0.20 * passe(np.random.default_rng(110).standard_normal(len(t)), 1800, 6000) * np.exp(-t / 0.0035)
        )
        S[nom] = crete(salle(y, CIEL[:, : n_(1.0)] * np.linspace(1, 0, n_(1.0)), 0.10), -9 if nom == 'toc' else -11)
    return S


if __name__ == '__main__':
    P = Piste(DUR)
    for q in (relais, alarme, vapeur, portes, montee, moteurs, bord, largage, nuages, musique):
        q(P)
        print(q.__name__, flush=True)
    x = passe(P.x * db(-2), 24, None, 2)
    # l'accord d'HGG doit s'entendre : le reste s'efface devant lui ; limiteur doux à la fin
    e = np.abs(x).max(0)
    w = n_(0.004)
    g = 1 / np.maximum(1, maximum_filter1d(e, 2 * w) / 0.80)
    x = x * uniform_filter1d(g, 2 * w)
    x = fondu(x, 0.002, 0.9)
    S = {'bouton': bouton(), 'film': x, **petits()}
    o = []
    carte = {}
    p = 0
    for nom, y in S.items():
        y = fondu(y, 0.0005, 0.02) if nom != 'film' else y
        carte[nom] = [round(p / SR, 4), round(y.shape[1] / SR, 4)]
        o += [y, np.zeros((2, n_(0.12)))]
        p += y.shape[1] + n_(0.12)
    y = np.concatenate(o, 1)
    print('crête', np.abs(y).max().round(3), 'durée', round(y.shape[1] / SR, 2))
    json.dump(carte, open(sys.argv[1].replace('.wav', '.json'), 'w'))
    with wave.open(sys.argv[1], 'wb') as F:
        F.setnchannels(2)
        F.setsampwidth(2)
        F.setframerate(SR)
        F.writeframes((np.clip(y.T, -1, 1) * 32767).round().astype('<i2').tobytes())
