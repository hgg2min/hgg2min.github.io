# La fusée seule, pour les plans en altitude
from exporter import *
from fusee import fusee

neuf(64, 64, 1)
fusee()
exporter('/tmp/rendu/moteur/fusee.bin', {}, None)
