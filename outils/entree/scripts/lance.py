# lance un script du dossier avec ses arguments (python -I lance.py essai3.py …)
import sys

sys.path.insert(0, '/tmp/rendu/scripts')
sys.argv = sys.argv[1:]
exec(compile(open('/tmp/rendu/scripts/' + sys.argv[0]).read(), sys.argv[0], 'exec'))
