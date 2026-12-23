"""La Terre vue de loin sur la page Globe (ordinateur) : outils/assets/globe/terre-4k.webp, 4096 × 2048.

La photo de la NASA (Blue Marble, domaine public) est rehaussée par le relief éclairé des globes de l'accueil : montagnes et
fonds marins ressortent, l'image est nette sur un écran fin. À relancer seulement si on change l'une des deux images :
  python3 outils/carte/generer-terre.py <photo de la Terre 4096 × 2048>
La photo se trouve par exemple dans le paquet npm three-globe : package/example/img/earth-blue-marble.jpg
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

IMAGES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')


def gris(im):
    return np.asarray(im.convert('L'), np.float32) / 255


photo = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32) / 255
relief = Image.open(os.path.join(IMAGES, 'parcours', 'terre-relief.webp')).convert('L')
mer = np.asarray(Image.open(os.path.join(IMAGES, 'parcours', 'terre-pays.png')).convert('L')) == 0
bosses = gris(relief) - gris(relief.filter(ImageFilter.GaussianBlur(24)))   # les reliefs seuls, sans les grandes différences de clarté
force = np.where(mer, 0.8, 1.6)
rendu = np.clip(photo * (1 + force * bosses)[..., None], 0, 1)
im = Image.fromarray((rendu * 255 + 0.5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.2, 45, 0))
im.save(os.path.join(IMAGES, 'globe', 'terre-4k.webp'), quality=80, method=6)
