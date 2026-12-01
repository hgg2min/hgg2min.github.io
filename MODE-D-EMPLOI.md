# Mode d'emploi — L'HGG en un peu plus de 2 min

Tu n'as jamais besoin de toucher au code. Tout se fait depuis le site de GitHub, dans ton navigateur.

## Ajouter une nouvelle fiche

1. **Nomme ton fichier** selon ce modèle :

   ```
   M1-T1-C5-guerre-froide.html
   ```

   - `M1` = module 1
   - `T1` = thème 1
   - `C5` = sous-chapitre n°5
   - `guerre-froide` = un nom court de ton choix, **en minuscules, sans espace ni accent** (utilise des tirets `-`)

2. Va sur la page de ton dépôt GitHub, ouvre le dossier **`cours`**.
3. Clique sur **Add file → Upload files** (en haut à droite).
4. **Glisse ton fichier** dans la zone, puis clique sur le bouton vert **Commit changes** en bas.
5. Attends **2 à 3 minutes** : le site se met à jour tout seul. La fiche apparaît sur l'accueil, son lexique rejoint le lexique général,
   et sa **version PDF** (prête à imprimer) est créée automatiquement. Tu n'as jamais besoin de faire le PDF toi-même.

## Remplacer une fiche (après l'avoir améliorée)

Même chose : dépose le nouveau fichier **avec exactement le même nom** dans `cours`. GitHub remplace l'ancien.

## Vérifier que tout va bien

Ouvre la page **`/verification.html`** de ton site (ajoute `verification.html` à la fin de l'adresse).
Elle liste toutes les fiches reconnues, et te signale en rouge les fichiers mal nommés.

## Pour que le lexique général fonctionne

Garde le même modèle de fiche que la Guerre froide :
- le lexique en haut (Notions / Auteurs / Échelles & lieux), chaque terme étant un lien vers sa carte ;
- les sections Acteurs, Chiffres clés et Échelles & espaces en bas.

Si tu fais tes fiches avec Claude, demande-lui simplement de « garder exactement la même structure que la fiche Guerre froide ».

## Changer un titre, le nombre de sous-chapitres d'un thème…

Tout est dans le fichier **`programme.json`**. Le plus simple : demande à Claude de le faire pour toi.
(Exemple : `"nbChapitres": 6` indique que le thème 1 du module 1 compte 6 sous-chapitres.)

## L'essentiel de chaque chapitre

La sélection se trouve dans le fichier **`essentiels.json`**. Pour chaque fiche, elle contient **20 notions, 10 acteurs, 10 dates, 10 chiffres clés** et les **échelles** pertinentes, avec la raison pour laquelle chacun compte.
Quand tu ajoutes une nouvelle fiche, demande simplement à Claude : « choisis l'essentiel de la fiche X ». Il les ajoutera pour toi.
Les essentiels apparaissent ensuite automatiquement : page ★ Les essentiels, badge dans la fiche en ligne, filtre « ★ Essentiels » dans le lexique général.

## Les fiches générées (dossier `sources`)

Les fiches n°1, 2, 3, 4 et 6 du thème 1 sont produites à partir d'un fichier texte simple, rangé dans le dossier **`sources`**. Le programme `outils/fiche.mjs` le transforme en fiche HTML dans la même présentation que la fiche Guerre froide : lexique et index sont créés automatiquement.
Pour corriger ou compléter l'une de ces fiches (par exemple avec tes notes manuscrites), le plus simple est de demander à Claude : « ajoute à la fiche 1939 telle notion dans telle partie ».

## Menu

- **☰ en haut à gauche** : ouvre le menu du site. Dans une fiche, il affiche d'abord le **plan de la fiche** (parties et sous-parties, lexique, index), puis les pages du site et toutes les fiches par module et thème.
- À côté du ☰, trois raccourcis : accueil, lexique général, essentiels. La roue crantée (jour / nuit) est en haut à droite.

## Réviser : par cœur et flashcards

- **Cible ◎** à côté du titre de chaque carte et encadré : **pleine et rouge** = à savoir par cœur (sélection du site, 15 par fiche, dans **`par-coeur.json`**, ou ajout personnel). Un appui l'ajoute ou la retire ; tes choix sont enregistrés dans ton navigateur et repris dans la liste et les flashcards.
- **Écran d'entrée** : à la première visite (une fois par session), on fait glisser le curseur (ou on maintient la barre espace) pour que l'avion tire sur la cible et ouvre le site.
- **Espace révision** (bouton sur l'accueil, ou ◎ dans la barre) : flashcards avec la répétition espacée d'Anki (espace = retourner ; ← Q à revoir, ↓ S difficile, → D correct, ↑ Z facile ; 20 nouvelles cartes par jour) et l'onglet « À savoir par cœur ».

## Synchronisation entre appareils (Firebase)

- Menu ☰ → **Compte** → « Se connecter avec Google ». Une fois connecté, tes cibles « par cœur », ta progression des flashcards et ton thème suivent ton compte sur tous tes appareils.
- Projet Firebase : **hgg-cb0c6**. Les règles de sécurité de la base sont dans le fichier **`firestore.rules`** (à copier dans Firestore → Règles → Publier si on les modifie).
