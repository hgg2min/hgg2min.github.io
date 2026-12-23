# compile les trois programmes (à lancer depuis /tmp/rendu, environnement Python activé)
set -e
cd /tmp/rendu/moteur
O="-O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -std=c++17 -w"
L=$(python -c "import bpy, os; print(os.path.dirname(bpy.__file__) + '/lib')")   # Embree et OpenImageDenoise sont livrés avec Blender
g++ $O moteur.cpp -o moteur -I/tmp/rendu/libs/embree/include -I/tmp/rendu/libs/libopenimagedenoise/include $L/libembree4.so.4 $L/libOpenImageDenoise.so.2 -Wl,-rpath,$L -Wl,--allow-shlib-undefined
g++ $O fumee.cpp -o fumee
g++ $O haut.cpp -o haut
