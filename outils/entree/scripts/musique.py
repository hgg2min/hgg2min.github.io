"""La musique de l'entrée : un orchestre (banque de sons libre MuseScore_General, licence MIT) joué par FluidSynth, puis mixé ici.
Ré mineur pendant la montée, ré majeur quand HGG apparaît. Les temps forts tombent exactement sur les coupes du film :
une grille de doubles croches passe par les instants de REPERES (elle ralentit ou accélère de 3 % au plus entre deux)."""

import hashlib
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np

BANQUE = '/usr/share/sounds/sf3/MuseScore_General_Full.sf3'  # apt install fluidsynth musescore-general-soundfont
SR = 48000
# (numéro de double croche, instant du film) : gyrophare, silo, allumage, à bord, largage, HGG
REPERES = ((0, 0.9), (9, 2.6), (20, 4.72), (40, 8.467), (48, 9.967), (62, 12.55), (102, 20.05))
COUPE = 4.36  # tout se tait juste avant l'allumage
FIN = 19.6
# instruments : (banque, programme, avance en secondes pour que l'attaque tombe juste)
CORDES = {'violons': (20, 48, 0.045), 'altos': (30, 48, 0.055), 'celli': (40, 48, 0.08), 'basses': (50, 48, 0.075)}
LENTES = {'violons': (21, 49, 0.18), 'violons2': (26, 49, 0.18), 'altos': (31, 49, 0.17), 'celli': (41, 49, 0.18), 'basses': (51, 49, 0.16)}
TREMOLO = {'violons': (21, 44, 0.05), 'altos': (31, 44, 0.05)}
COR, TROMPETTE, TROMBONE, TUBA, CUIVRES = (17, 60, 0.09), (17, 56, 0.03), (17, 57, 0.055), (17, 58, 0.03), (17, 61, 0.03)
CHOEUR, CLOCHES, HARPE, TIMBALES, TAIKO, GROSSE_CAISSE = (
    (17, 52, 0.15),
    (0, 14, 0.0),
    (0, 46, 0.02),
    (0, 47, 0.0),
    (0, 116, 0.022),
    (8, 116, 0.007),
)
KIT = (128, 48, 0.003)


def temps(i):
    """instant du film (en secondes) de la double croche i"""
    a = np.array(REPERES)
    return float(np.interp(i, a[:, 0], a[:, 1]))


def midi(notes, nuances, banque, programme, avance):
    """fichier MIDI d'une partie : un « tic » dure une milliseconde"""
    canal = 9 if banque == 128 else 0
    ev = [(0, bytes((0xB0 | canal, 0, banque if banque < 128 else 0))), (0, bytes((0xC0 | canal, programme)))]
    ev += [(max(1, round((t - avance) * 1000)), bytes((0xB0 | canal, c, int(np.clip(v, 0, 127))))) for t, c, v in nuances]
    for t, duree, hauteur, force in notes:
        a = max(2, round((t - avance) * 1000))
        ev += [
            (a, bytes((0x90 | canal, hauteur, int(np.clip(force, 1, 127))))),
            (a + max(20, round(duree * 1000)), bytes((0x80 | canal, hauteur, 0))),
        ]
    ev.append((round(FIN * 1000), bytes((0xB0 | canal, 3, 0))))
    ev.sort(key=lambda e: (e[0], e[1][0] & 0xF0 == 0x90))

    def longueur(n):
        out = [n & 127]
        while n := n >> 7:
            out.append(n & 127 | 128)
        return bytes(out[::-1])

    piste, avant = bytes((0, 0xFF, 0x51, 3)) + (1000000).to_bytes(3, 'big'), 0
    for t, e in ev:
        piste, avant = piste + longueur(t - avant) + e, t
    piste += bytes((0, 0xFF, 0x2F, 0))
    return b'MThd' + bytes((0, 0, 0, 6, 0, 0, 0, 1)) + (1000).to_bytes(2, 'big') + b'MTrk' + len(piste).to_bytes(4, 'big') + piste


def jouer(partie):
    """rend une partie en stéréo, sans effet"""
    (banque, programme, avance), notes, nuances = partie
    with tempfile.TemporaryDirectory() as d:
        open(f'{d}/p.mid', 'wb').write(midi(notes, nuances, banque, programme, avance))
        ordre = [
            'fluidsynth',
            '-ni',
            '-q',
            '-R',
            '0',
            '-C',
            '0',
            '-g',
            '0.5',
            '-r',
            str(SR),
            '-O',
            'float',
            '-T',
            'raw',
            '-F',
            f'{d}/p.raw',
            BANQUE,
            f'{d}/p.mid',
        ]
        subprocess.run(ordre, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x = np.fromfile(f'{d}/p.raw', '<f4').reshape(-1, 2).T.astype(np.float64)
    n = int(FIN * SR)
    return np.pad(x, ((0, 0), (0, max(0, n - x.shape[1]))))[:, :n]


class Partition:
    """les parties d'orchestre ; tout est écrit en doubles croches"""

    def __init__(self):
        self.parties, self.hasards = {}, {}

    def partie(self, nom, instrument):
        self.hasards.setdefault(nom, np.random.default_rng(list(nom.encode())))
        return self.parties.setdefault(nom, (instrument, [], []))

    def note(self, nom, instrument, debut, duree, hauteurs, force, humain=0.005):
        """une note ou un accord ; debut et duree en doubles croches ; chaque musicien arrive avec quelques millisecondes d'écart"""
        _, notes, _ = self.partie(nom, instrument)
        a, b, r = temps(debut), temps(debut + duree), self.hasards[nom]
        for h in np.atleast_1d(hauteurs):
            notes.append((round(float(a + r.normal(0, humain)), 4), round(b - a, 4), int(h), round(float(force * r.uniform(0.94, 1.04)))))

    def nuance(self, nom, instrument, *points, controle=2):
        """crescendo ou decrescendo : points (instant du film, valeur 0 à 127)"""
        _, _, nuances = self.partie(nom, instrument)
        p = np.array(points, float)
        nuances += [
            (round(float(t), 3), controle, round(float(np.interp(t, p[:, 0], p[:, 1])))) for t in np.arange(p[0, 0], p[-1, 0] + 0.001, 0.03)
        ]


def ecrire():
    """la partition"""
    S = Partition()
    # --- 1. la tension : bourdon de ré, cordes qui martèlent, accords qui montent, puis tout se coupe
    grave = {'basses': (26, 38), 'celli': (38, 45)}
    for p, h in grave.items():
        S.note(p + ' tenues', LENTES[p], 0, 18.2, h, 90)
    motif = (50, 50, 53, 50, 50, 55, 50, 50, 57, 50, 50, 53, 50, 50, 58, 50, 50, 57)
    for i, h in enumerate(motif):
        f = 48 + 3.4 * i + (16 if i % 3 == 0 else 0)
        S.note('celli', CORDES['celli'], i, 0.6, h, f)
        if i >= 9:
            S.note('altos', CORDES['altos'], i, 0.6, h + 12, f - 6)
            S.note('basses', CORDES['basses'], i, 0.6, h - 12, f - 6)
    for i, d, accord in ((9, 4, (50, 57, 62, 65)), (13, 3, (50, 58, 62, 65)), (16, 2.2, (52, 58, 62, 67))):
        S.note('cors', COR, i, d, accord[:3], 84)
        S.note('choeur', CHOEUR, i, d, accord[1:], 88)
        S.note('violons tremolo', TREMOLO['violons'], i, d, [h + 12 for h in accord[2:]], 84)
        S.note('altos tremolo', TREMOLO['altos'], i, d, accord[2:], 84)
    # --- 2. le décollage : ré mineur, si bémol, do ; les cors lancent le thème (des sauts de quarte et de quinte)
    accords = (
        (20, 8, 38, (50, 57, 62), (62, 65, 69, 74)),
        (28, 6, 34, (46, 53, 58), (62, 65, 70, 74)),
        (34, 6, 36, (48, 55, 60), (60, 64, 67, 72)),
        (48, 7, 34, (46, 53, 58), (65, 70, 74, 77)),
        (55, 7, 36, (48, 55, 60), (67, 72, 76, 79)),
    )
    for i, d, basse, milieu, haut in accords:
        fort_ = 104 if i < 40 else 118
        S.note('basses', CORDES['basses'], i, d * 0.96, (basse, basse - 12 if basse > 35 else basse), fort_)
        S.note('basses tenues', LENTES['basses'], i, d, basse, 110)
        S.note('choeur', CHOEUR, i, d, haut, fort_)
        S.note('violons tenues', LENTES['violons'], i, d, [h + 12 for h in haut[-2:]], fort_)
        S.note('violons2 tenues', LENTES['violons2'], i, d, haut[-3:], fort_)
        S.note('altos tenues', LENTES['altos'], i, d, haut[:2], fort_)
        S.note('cors accords', COR, i, d * 0.98, haut[:3] if i < 40 else (62, 65, 70) if basse == 34 else (60, 64, 67), 108)
        for k in range(d):  # les cordes martèlent l'accord, accents 3 + 3 + 2
            a = 14 if k % 3 == 0 and k < 6 or k == 6 else 0
            S.note('celli', CORDES['celli'], i + k, 0.62, (milieu[0], milieu[0], milieu[1])[k % 3], fort_ - 16 + a)
            S.note('altos', CORDES['altos'], i + k, 0.62, (milieu[2], milieu[2], milieu[1] + 12)[k % 3], fort_ - 18 + a)
            S.note('violons', CORDES['violons'], i + k, 0.62, (haut[3], haut[2], haut[1])[k % 3], fort_ - 22 + a)
        for k, l in ((0, 2.4), (3, 2.4), (6, 1.0)) if d != 6 else ((0, 2.4), (3, 2.4)):  # cuivres graves, sur les accents
            S.note('trombones', TROMBONE, i + k, l, milieu, fort_)
            S.note('tuba', TUBA, i + k, l, (basse, basse + 12), fort_)
    theme = (
        (20, 3, 62),
        (23, 5, 69),
        (28, 3, 70),
        (31, 3, 65),
        (34, 3, 67),
        (37, 3, 72),
        (40, 3, 69),
        (43, 5, 74),
        (48, 3, 77),
        (51, 4, 82),
        (55, 3, 79),
        (58, 4, 84),
        (62, 5.6, 86),
    )
    for i, d, h in theme:
        if i < 40:
            S.note('cors theme', COR, i, d * 0.97, (h, h - 12), 116)
            S.note('cuivres', CUIVRES, i, d * 0.95, h - 12, 100)
        elif i >= 48:  # après le largage, les trompettes et les violons le reprennent une octave plus haut
            S.note('trompettes', TROMPETTE, i, d * 0.97, (h - 12, h) if h < 84 else (h - 12,), 118)
            S.note('cors theme', COR, i, d * 0.97, (h - 12, h - 24), 118)
            S.note('cuivres', CUIVRES, i, d * 0.96, (h - 12, h - 24), 106)
            S.note('violons theme', LENTES['violons'], i, d, (h, h + 12) if h < 80 else (h,), 118)
            S.note('violons2 theme', LENTES['violons2'], i, d, h, 114)
    # --- 3. à bord, un moment suspendu : chœur et violons aigus, sol mineur, qui enfle jusqu'au largage
    S.note('choeur', CHOEUR, 40, 7.9, (62, 67, 70), 100)
    S.note('violons aigus', TREMOLO['violons'], 40, 7.9, (74, 79, 86), 96)
    S.note('basses tenues', LENTES['basses'], 40, 7.9, (31, 43), 100)
    S.note('celli tenues', LENTES['celli'], 40, 7.9, (43, 50), 100)
    for i, d, h in theme[6:8]:
        S.note('choeur theme', CHOEUR, i, d, (h, h + 12), 112)
        S.note('cors theme', COR, i, d * 0.97, h - 12, 92)
    for k in range(8):
        S.note('celli', CORDES['celli'], 40 + k, 0.6, (43, 43, 50)[k % 3], 50 + 7 * k)
    # --- 4. HGG : ré majeur, tout l'orchestre, puis un accord qui s'éteint sous les « pop »
    for p, h in (('basses', (26, 38)), ('celli', (38, 45, 50)), ('altos', (57, 62)), ('violons2', (66, 69, 74)), ('violons', (78, 81, 86))):
        S.note(p + ' tenues', LENTES[p], 62, 20, h, 112)
    S.note('choeur', CHOEUR, 62, 18, (62, 66, 69, 74), 114)
    S.note('trombones', TROMBONE, 62, 6.4, (38, 45, 50, 54), 112)
    S.note('tuba', TUBA, 62, 6.4, (26, 38), 112)
    S.note('cors theme', COR, 62, 7.0, (50, 57, 62, 66), 108)
    S.note('cors accords', COR, 62, 7.0, (62, 66, 69), 112)
    S.note('cloches', CLOCHES, 62, 12, (62, 74), 84)
    for k, h in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86)):
        S.note('harpe', HARPE, 62 + 0.22 * k, 10, h, 84)

    # --- percussions
    def coup(i, force, crash=0):
        S.note('taiko', TAIKO, i, 3, (41, 48), force)
        S.note('grosse caisse', GROSSE_CAISSE, i, 4, (36, 43), force)
        if crash:
            S.note('cymbales', KIT, i, 6, (49, 57), crash, 0.002)

    coup(0, 84)
    coup(9, 104)
    for i, f in ((3, 40), (6, 48), (12, 70), (14, 76), (15.5, 84), (16.5, 92), (17, 98), (17.5, 106)):
        S.note('taiko', TAIKO, i, 1.5, 45, f)
    coup(20, 127, 124)
    for i, f in ((23, 106), (26, 100), (28, 118), (31, 104), (34, 118), (37, 108), (38, 92), (38.5, 88), (39, 104), (39.5, 112)):
        S.note('taiko', TAIKO, i, 1.5, (41, 45), f)
        S.note('timbales', TIMBALES, i, 2, 38 if i < 28 else 34 if i < 34 else 36, f)
    for i in np.arange(20, 40, 1):
        S.note('caisse claire', KIT, i, 0.5, 38, 46 + 1.6 * (i - 20) + (18 if (i - 20) % 8 in (0, 3, 6) else 0))
    coup(40, 88)
    for i, f in ((43, 62), (46, 74)):
        S.note('taiko', TAIKO, i, 2, 41, f)
    coup(48, 127, 127)
    for i, f in ((51, 112), (54, 96), (55, 122), (58, 114), (59, 92), (60, 100), (60.5, 96), (61, 112), (61.5, 120)):
        S.note('taiko', TAIKO, i, 1.5, (41, 45), f)
        S.note('timbales', TIMBALES, i, 2, 34 if i < 55 else 36, f)
    for i in np.arange(48, 62, 1):
        S.note('caisse claire', KIT, i, 0.5, 38, 66 + 3 * (i - 48) + (14 if (i - 48) % 7 in (0, 3) else 0))
    S.note('cymbales', KIT, 55, 6, 57, 84)
    coup(62, 127, 127)
    S.note('timbales', TIMBALES, 62, 4, 38, 124)
    for a, b, h, f0, f1 in ((3.25, COUPE, 38, 30, 118), (9.2, 9.95, 41, 34, 116), (12.2, 12.53, 36, 80, 122)):  # roulements de timbales
        t = np.arange(a, b, 0.062)
        S.partie('timbales', TIMBALES)[1].extend(
            (round(float(x), 3), 0.3, h, round(float(f0 + (f1 - f0) * ((x - a) / (b - a)) ** 1.6))) for x in t
        )
    # --- nuances (contrôle 2 : l'intensité du jeu, pas seulement le volume)
    monte = ((0.85, 34), (2.6, 56), (3.5, 74), (COUPE, 126))
    vie = (
        (4.4, 122),
        (8.40, 118),
        (8.44, 58),
        (9.95, 116),
        (9.96, 122),
        (12.3, 118),
        (12.36, 127),
        (13.3, 118),
        (14.0, 88),
        (15.6, 66),
        (17.2, 40),
        (18.6, 6),
    )
    for p in ('basses', 'celli'):
        S.nuance(p + ' tenues', LENTES[p], *monte, *vie)
    for p in ('violons', 'violons2', 'altos'):
        S.nuance(p + ' tenues', LENTES[p], (4.4, 112), (8.4, 112), (9.96, 122), *vie[5:])
    S.nuance('violons theme', LENTES['violons'], (9.8, 124), (12.6, 124), (13.6, 84), (14.4, 20))
    S.nuance('violons2 theme', LENTES['violons2'], (9.8, 124), (12.6, 124), (13.6, 84), (14.4, 20))
    S.nuance('choeur', CHOEUR, (2.5, 40), (3.4, 66), (COUPE, 126), *vie)
    S.nuance('choeur theme', CHOEUR, (8.3, 78), (9.95, 122))
    S.nuance('cors', COR, (2.5, 40), (3.4, 66), (COUPE, 126))
    S.nuance('cors theme', COR, (4.5, 124), (8.4, 120), (8.45, 72), (9.9, 108), (9.95, 126), (12.6, 124), (13.5, 84), (14.1, 26))
    S.nuance('cors accords', COR, (4.5, 116), (8.4, 112), (9.9, 120), (12.6, 124), (13.5, 84), (14.1, 26))
    for nom, i in (('cuivres', CUIVRES), ('trompettes', TROMPETTE), ('trombones', TROMBONE), ('tuba', TUBA)):
        S.nuance(nom, i, (4.5, 122), (9.9, 122), (12.6, 124), (13.3, 88), (13.9, 30))
    S.nuance('violons tremolo', TREMOLO['violons'], (2.5, 28), (3.4, 58), (COUPE, 127))
    S.nuance('altos tremolo', TREMOLO['altos'], (2.5, 28), (3.4, 58), (COUPE, 124))
    S.nuance('violons aigus', TREMOLO['violons'], (8.4, 52), (9.95, 120))
    return S.parties


def orchestre(garde='/tmp/rendu/out/orchestre'):
    """toutes les parties : {nom: son stéréo} ; une partie qui n'a pas changé est reprise dans le dossier « garde »"""
    os.makedirs(garde, exist_ok=True)

    def rendre(partie):
        f = f'{garde}/{hashlib.sha1(repr(partie).encode()).hexdigest()[:16]}.npy'
        if not os.path.exists(f):
            np.save(f, jouer(partie).astype(np.float32))
        return np.load(f).astype(np.float64)

    P = ecrire()
    with ThreadPoolExecutor(4) as t:
        return dict(zip(P, t.map(rendre, P.values())))
