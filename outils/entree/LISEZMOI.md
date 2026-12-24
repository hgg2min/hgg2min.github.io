# Le film d'entrée : comment il est fabriqué

Tout ce que montre l'entrée du site (le bouton rouge, le film du lancement, le ciel de l'accueil) est une image de synthèse, calculée une fois pour toutes ; le son aussi est entièrement fabriqué par le calcul. **Le site n'a pas besoin de ce dossier pour fonctionner** : il ne lit que les fichiers de `outils/assets/entree/`. On n'ouvre ce dossier que pour changer une image ou un plan.

## Ce que la page affiche (`outils/assets/entree/`)

| Fichier | Rôle |
|---|---|
| `ordinateur-silo.webp`, `telephone-silo.webp` | Le fond : la fusée dans son silo, floue |
| `ordinateur-pupitre.webp`, `telephone-pupitre.webp` | Le pupitre détouré, bouton relevé (il glisse un peu plus que le fond quand la souris bouge) |
| `ordinateur-bouton.webp`, `telephone-bouton.webp` | Le bouton dans 11 positions, de relevé à enfoncé, empilées de haut en bas |
| `ordinateur-film.mp4`, `telephone-film.mp4` | Le film (12,3 s, 30 images par seconde, sans son) |
| `ordinateur-ciel.webp` et `-2x`, `telephone-ciel.webp` | Le ciel et les nuages du haut de l'accueil |
| les mêmes avec `-nuit` | La même vue la nuit, avec les étoiles, pour le mode sombre |
| `ordinateur-devant.webp`, `telephone-devant.webp` | Le contour des nuages de devant : ils bougent un peu plus que le fond |
| `son.mp3` | Tous les sons à la suite ; où commence chacun : `SONS`, dans `entree.js` |

Le code de la page est dans `outils/assets/entree.js`, la mise en page dans `outils/gabarits/accueil.html` (« écran d'entrée »). La première image du film est exactement l'écran d'entrée avec le bouton enfoncé, et la dernière est un ciel bleu tout vide, dont la page reprend les couleurs avant de faire monter ses propres nuages : c'est ce qui rend le départ et l'arrivée invisibles.

## Les cinq plans

| Plan | Images | Contenu |
|---|---|---|
| S | 27 | Juste après le clic : les projecteurs s'éteignent, l'alarme orange tourne, la netteté passe du bouton à la fusée, le pupitre sort du champ |
| A | 51 | Au bord du silo à l'aube : un gyrophare en gros plan, la vapeur, les portes qui se soulèvent |
| B | 69 | Au fond du silo, vers le haut : les portes s'ouvrent, la lumière tombe sur la fusée |
| C | 107 | Le décollage vu du sol ; à la fin, la caméra fonce sur la fusée (fait au montage) |
| D | 115 | La caméra accrochée à la fusée au-dessus de la côte, puis larguée ; la fusée s'éloigne et sort de l'image : il ne reste que le bleu du ciel |

Les mouvements de caméra (positions, points visés, focales, tremblements) sont dans `scripts/plans.py`, une classe par plan, et dans `scripts/s0b.py` pour le plan S. Sur téléphone, les mêmes plans sont recalculés en hauteur avec une focale plus longue (`KP`).

Contre le scintillement de la fusée : pas de grain ajouté, un flottement lent de la caméra de bord au lieu d'un tremblement, des bords adoucis (`adoucir`) et un filtre qui compare chaque image à ses voisines (`fftdnoiz`), dans `scripts/montage.py`.

## Les programmes

- `scripts/` : la scène et la caméra, en Python. La géométrie et les matières viennent de Blender (module `bpy`) : `fusee.py`, `silo.py`, `dehors.py`, `pupitre.py`.
- `moteur/moteur.cpp` : le calcul des images (rayons, ombres, reflets, éclairage indirect précalculé, fumée, flamme, flou de mouvement et de profondeur).
- `moteur/fumee.cpp` : la simulation de la vapeur et de la fumée du décollage.
- `moteur/haut.cpp` : la vue d'altitude (nuages, mer, côte vue du ciel).
- `scripts/son.py` : la bande-son, plan par plan, avec les moments du film en haut du fichier ; il mélange aussi la musique aux bruitages (`MIXAGE`, `GAIN_MUSIQUE`).
- `scripts/musique.py` : la partition d'orchestre, écrite en doubles croches. `REPERES` relie la grille des doubles croches aux coupes du film : si une coupe change, il suffit d'y changer l'instant.

## Tout refaire

Il faut une machine Linux (4 cœurs, 16 Go de mémoire) ; compter environ trois heures de calcul. Les chemins sont écrits en dur : le travail se fait dans `/tmp/rendu`.

```bash
mkdir -p /tmp/rendu && cp -r outils/entree/* /tmp/rendu/ && cd /tmp/rendu
mkdir -p tex refs vol/a vol/c out film film_t fixe site fontes libs
python3 -m venv venv && . venv/bin/activate
pip install bpy==5.2.6 numpy pillow scipy opencv-python-headless rasterio
```

À déposer à la main :

- `fontes/archivo600.ttf` et `fontes/archivo800.ttf` : police Archivo, graisses 600 et 800, élargie (paquet npm `@fontsource/archivo`, licence OFL) ;
- `fontes/noto-serif-display-latin-800-normal.woff2` (paquet npm `@fontsource/noto-serif-display`), pour le logo HGG de l'accueil ;
- `libs/embree/include` et `libs/libopenimagedenoise/include` : les en-têtes des paquets conda-forge `embree` et `libopenimagedenoise` (les bibliothèques elles-mêmes viennent avec `bpy`).

```bash
sh moteur/compiler.sh

# 1. les matières, les lettres, la côte vue du ciel
python scripts/bruits.py ; python scripts/textures.py
python scripts/s2_lire.py

# 2. les scènes, puis la fumée (142 images chacune)
python scripts/scene_silo.py ; python scripts/dehors.py ; python scripts/scene_fusee.py
moteur/fumee 1 vol/a 0.16 -1.4 3.3 2
moteur/fumee 0 vol/c 0.36 -0.1 4.6 2
python -I scripts/lance.py cuire.py

# 3. l'écran d'entrée : le fond, puis le pupitre et les 11 positions du bouton
python -I scripts/lance.py plaque.py 1920 1200 tex/plaque.npy
python -I scripts/lance.py plaque.py 640 1386 tex/plaque_t.npy 85.7
python scripts/s0.py 2560 1600 64 n paysage
python scripts/s0.py 1170 2532 64 n portrait 39.6
python scripts/s0.py 2560 1600 56 a paysage 32 0.383,0.606,0.617,0.919
python scripts/s0.py 1170 2532 56 a portrait 39.6 0.186,0.582,0.814,0.824
python scripts/s0.py 1920 1200 40 gd paysagev
python scripts/s0.py 640 1386 40 gd portraitv 39.6
python -I scripts/lance.py s0_site.py ordinateur paysage tex/plaque.npy 0.383,0.606,0.617,0.919 site
python -I scripts/lance.py s0_site.py telephone portrait tex/plaque_t.npy 0.186,0.582,0.814,0.824 site

# 4. le film : tous les plans de file.txt, deux à la fois (reprend là où il s'est arrêté)
python file.py

# 5. le montage
python -I scripts/lance.py montage.py 1920 1200 site/ordinateur-film.mp4 24 film
python -I scripts/lance.py montage.py 640 1386 site/telephone-film.mp4 24 film_t

# 6. le ciel de l'accueil, de jour et de nuit
python -I scripts/lance.py fixe.py ordinateur 2560 1600 4 fixe/o.npz ; python -I scripts/lance.py accueil.py ordinateur fixe/o.npz site
python -I scripts/lance.py fixe.py telephone 1080 2339 4 fixe/t.npz ; python -I scripts/lance.py accueil.py telephone fixe/t.npz site
# le logo : le tracé à coller dans accueil.html (<svg class="logo-hgg">) ; les deux nombres rapprochent les lettres
python -I scripts/logo.py fontes/noto-serif-display-latin-800-normal.woff2 -30 -34

# 7. le son (son.json donne les valeurs à recopier dans SONS, dans entree.js)
sudo apt install fluidsynth musescore-general-soundfont      # l'orchestre de la musique
python -I scripts/lance.py son.py son.wav && ffmpeg -i son.wav -c:a libmp3lame -b:a 192k site/son.mp3
```

`s0_site.py` affiche la place exacte du bouton dans l'image (« css poses ») : si le cadrage du pupitre change, recopier ces valeurs dans `#sp-poses` (`accueil.html`).

Pour changer un seul plan : modifier `scripts/plans.py`, effacer son dossier dans `film/`, relancer `file.py`, puis le montage. Pour essayer en petit avant : `python -I scripts/lance.py plans.py D 480 300 0 115 8 essai` calcule une image sur huit.

## Crédits

- La côte de Cap Canaveral vue du ciel : contient des données Copernicus Sentinel modifiées (2024), image Sentinel-2 du 24 février 2024. La mention figure en bas de l'accueil : la garder tant que le film est utilisé.
- Polices Archivo et Noto Serif Display : licence SIL Open Font.
- Bruitages : aucun enregistrement, tout est fabriqué par `son.py`. Musique : composée pour le film (`musique.py`) et jouée avec la banque de sons libre MuseScore_General (S. Christian Collins, Frank Wen, Michael Cowgill, Versilian Studios ; licence MIT, parties CC0 et domaine public).
- La fusée ressemble à un lanceur moderne à étage réutilisable, sans marque ni logo : seulement HGG et un petit drapeau français.
