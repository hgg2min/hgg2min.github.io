# Convertit les nuages calculés par nuages.cpp (TGA avec transparence) en images légères pour l'accueil.
#   g++ -O3 -ffast-math -pthread outils/parcours/nuages.cpp -o /tmp/nuages && /tmp/nuages DOSSIER
#   python3 -I outils/parcours/nuages.py DOSSIER
import sys
from pathlib import Path
from PIL import Image

src, out = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'assets' / 'parcours'
out.mkdir(parents=True, exist_ok=True)
for f in sorted(src.glob('nuage-*.tga')):
    im = Image.open(f).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 3 else 0).getbbox())
    dest = out / (f.stem + '.webp')
    im.save(dest, 'WEBP', quality=86, method=6)
    print(dest.name, im.size, dest.stat().st_size // 1024, 'Ko')
