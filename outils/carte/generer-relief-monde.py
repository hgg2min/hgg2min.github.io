"""Le relief du monde entier pour la page Globe : à relancer seulement si le code des altitudes change (relief.js, `code`).

  python3 outils/carte/generer-relief-monde.py <dossier des 1024 tuiles d'altitude du niveau 5, nommées x_y.png>
  (adresse des tuiles : voir outils/parcours/terre.py, qui utilise les mêmes)

Écrit outils/assets/globe/altitudes-monde.webp (4096 × 2048, un gris par altitude, sans perte). Ce n'est pas une image à
regarder : la carte graphique y lit la hauteur de chaque point et choisit elle-même la couleur, à chaque zoom.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 'parcours'))
from terre import H, L, altitudes  # noqa: E402

RIDES = 1.6   # plus petite bosse gardée, en pixels de 5 km : de plus près, le détail vient des tuiles

z = ndimage.gaussian_filter(altitudes(sys.argv[1]), RIDES, mode=('nearest', 'wrap'))
# la même formule que `code` dans relief.js : beaucoup de nuances près du niveau de la mer, peu au sommet des montagnes
v = np.where(z >= 0, 0.3 + 0.7 * np.sqrt(np.clip(z, 0, 6400) / 6400), 0.3 * (1 - np.sqrt(np.clip(-z, 0, 1000) / 1000)))
sortie = os.path.join(ICI, '..', 'assets', 'globe', 'altitudes-monde.webp')
Image.fromarray((v * 255 + 0.5).astype(np.uint8)).resize((L // 2, H // 2), Image.BOX).save(sortie, lossless=True, quality=100, method=6)
print('altitudes-monde.webp', os.path.getsize(sortie) // 1024, 'Ko')
