# Le film d'entrée : comment il est fabriqué

Tout ce que montre l'entrée du site (le bouton rouge et le film du lancement) est une image de synthèse, calculée une fois pour toutes. **Le site n'a pas besoin de ce dossier pour fonctionner** : il ne lit que les huit fichiers de `outils/assets/entree/`. On n'ouvre ce dossier que pour changer une image ou un plan.

## Ce que la page affiche (`outils/assets/entree/`)

| Fichier | Rôle |
|---|---|
| `ordinateur-silo.webp`, `telephone-silo.webp` | Le fond : la fusée dans son silo, floue |
| `ordinateur-pupitre.webp`, `telephone-pupitre.webp` | Le pupitre détouré, bouton relevé (il glisse un peu devant le fond avec la souris) |
| `ordinateur-bouton.webp`, `telephone-bouton.webp` | Le bouton dans 11 positions, de relevé à enfoncé, empilées de haut en bas |
| `ordinateur-film.mp4`, `telephone-film.mp4` | Le film (15,3 s, 30 images par seconde, sans son) |

Le code de la page est dans `outils/assets/entree.js`, la mise en page dans `outils/gabarits/accueil.html` (« écran d'entrée »). La première image du film est exactement l'écran d'entrée avec le bouton enfoncé : c'est ce qui rend le départ invisible.

## Les cinq plans

| Plan | Images | Contenu |
|---|---|---|
| S | 27 | Juste après le clic : les projecteurs s'éteignent, l'alarme orange tourne, la netteté passe du bouton à la fusée, le pupitre sort du champ |
| A | 51 | Au bord du silo à l'aube : un gyrophare en gros plan, la vapeur, les portes qui se soulèvent |
| B | 69 | Au fond du silo, vers le haut : les portes s'ouvrent, la lumière tombe sur la fusée |
| C | 107 | Le décollage vu du sol, jusqu'à ce que la fumée avale la caméra |
| D | 206 | La caméra accrochée à la fusée au-dessus de la côte, puis larguée ; la fusée s'éloigne ; HGG apparaît, en verre, le pied pris dans les nuages |

Les mouvements de caméra (positions, points visés, focales, tremblements) sont dans `scripts/plans.py`, une classe par plan, et dans `scripts/s0b.py` pour le plan S. Sur téléphone, les mêmes plans sont recalculés en hauteur avec une focale plus longue (`KP`).

## Les programmes

- `scripts/` : la scène et la caméra, en Python. La géométrie et les matières viennent de Blender (module `bpy`) : `fusee.py`, `silo.py`, `dehors.py`, `pupitre.py`.
- `moteur/moteur.cpp` : le calcul des images (rayons, ombres, reflets, éclairage indirect précalculé, fumée, flamme, flou de mouvement et de profondeur).
- `moteur/fumee.cpp` : la simulation de la vapeur et de la fumée du décollage.
- `moteur/haut.cpp` : la vue d'altitude (nuages, mer, côte vue du ciel, lettres HGG en verre massif : la lumière y entre, s'y réfléchit et ressort en montrant les vrais nuages déformés).

## Tout refaire

Il faut une machine Linux (4 cœurs, 16 Go de mémoire) ; compter environ trois heures de calcul. Les chemins sont écrits en dur : le travail se fait dans `/tmp/rendu`.

```bash
mkdir -p /tmp/rendu && cp -r outils/entree/* /tmp/rendu/ && cd /tmp/rendu
mkdir -p tex refs vol/a vol/c out film film_t fontes libs
python3 -m venv venv && . venv/bin/activate
pip install bpy==5.2.6 numpy pillow scipy opencv-python-headless rasterio
```

À déposer à la main :

- `fontes/archivo600.ttf` et `fontes/archivo800.ttf` : police Archivo, graisses 600 et 800, élargie (paquet npm `@fontsource/archivo`, licence OFL) ;
- `libs/embree/include` et `libs/libopenimagedenoise/include` : les en-têtes des paquets conda-forge `embree` et `libopenimagedenoise` (les bibliothèques elles-mêmes viennent avec `bpy`).

```bash
sh moteur/compiler.sh

# 1. les matières, les lettres, la côte vue du ciel
python scripts/bruits.py ; python scripts/textures.py ; python scripts/lettres.py archivo800.ttf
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
```

`s0_site.py` affiche la place exacte du bouton dans l'image (« css poses ») : si le cadrage du pupitre change, recopier ces valeurs dans `#sp-poses` (`accueil.html`).

Pour changer un seul plan : modifier `scripts/plans.py`, effacer son dossier dans `film/`, relancer `file.py`, puis le montage. Pour essayer en petit avant : `python -I scripts/lance.py plans.py D 480 300 0 206 8 essai` calcule une image sur huit.

## Crédits

- La côte de Cap Canaveral vue du ciel : contient des données Copernicus Sentinel modifiées (2024), image Sentinel-2 du 24 février 2024. La mention figure en bas de l'accueil : la garder tant que le film est utilisé.
- Police Archivo : licence SIL Open Font.
- La fusée ressemble à un lanceur moderne à étage réutilisable, sans marque ni logo : seulement HGG et un petit drapeau français.
