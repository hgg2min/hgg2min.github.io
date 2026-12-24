"""La Terre vue de loin sur la page Globe : outils/assets/globe/terre-4k.webp (ordinateur, 4096 × 2048) et terre-2k.webp (téléphone).

La photo de la NASA (Blue Marble, domaine public) est rehaussée par le relief éclairé des globes de l'accueil : montagnes et
fonds marins ressortent. Le globe entier tient dans 600 points d'écran de rayon : le grain de la photo et les petites rides,
qui fourmillent dès que le globe tourne, sont retirés (GRAIN) ; les grandes formes restent franches. À relancer seulement si on change l'une des deux images :
  python3 outils/carte/generer-terre.py <photo de la Terre 4096 × 2048>
La photo se trouve par exemple dans le paquet npm three-globe : package/example/img/earth-blue-marble.jpg
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

GRAIN = 5   # plus petite tache gardée de la photo, en pixels de l'image ; les côtes, elles, restent franches (filtre médian)
IMAGES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')


def gris(im):
    return np.asarray(im.convert('L'), np.float32) / 255


photo = np.asarray(Image.open(sys.argv[1]).convert('RGB').filter(ImageFilter.MedianFilter(GRAIN)).filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
relief = Image.open(os.path.join(IMAGES, 'parcours', 'terre-relief.webp')).convert('L')
mer = np.asarray(Image.open(os.path.join(IMAGES, 'parcours', 'terre-pays.png')).convert('L')) == 0
bosses = gris(relief) - gris(relief.filter(ImageFilter.GaussianBlur(24)))   # les reliefs seuls, sans les grandes différences de clarté
force = np.where(mer, 0.7, 1.25)
rendu = np.clip(photo * (1 + force * bosses)[..., None], 0, 1)
im = Image.fromarray((rendu * 255 + 0.5).astype(np.uint8))
im.save(os.path.join(IMAGES, 'globe', 'terre-4k.webp'), quality=82, method=6)
im.resize((2048, 1024), Image.LANCZOS).save(os.path.join(IMAGES, 'globe', 'terre-2k.webp'), quality=82, method=6)
