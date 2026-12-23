# file d'attente : N calculs à la fois, reprend là où il s'est arrêté ; relit la liste à chaque tour
import subprocess, time, os, sys

faits, en, N = set(), [], 2
while True:
    T = [tuple(l.split()) for l in open('/tmp/rendu/file.txt') if l.strip() and not l.startswith('#')]
    en = [p for p in en if p.poll() is None]
    reste = [t for t in T if t not in faits]
    if not reste and not en:
        break
    if reste and len(en) < N:
        t = reste[0]
        faits.add(t)
        n, W, H, a, b, d = t
        os.makedirs(d, exist_ok=True)
        en.append(
            subprocess.Popen(
                ['python', '-I', 'scripts/lance.py', 'plans.py', n, W, H, a, b, '1', d],
                cwd='/tmp/rendu',
                stdout=open(d + '.log', 'a'),
                stderr=subprocess.STDOUT,
            )
        )
        time.sleep(12)
    time.sleep(3)
print('file finie')
