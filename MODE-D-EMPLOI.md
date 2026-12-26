# Mode d'emploi — L'HGG en un peu plus de 2 min

Adresse du site : **https://hgg2min.github.io/** (projet GitHub : hgg2min/hgg2min.github.io).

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

## L'encyclopédie (lexique + dates)

La page **Encyclopédie** (icône livre en haut) réunit **tous les termes** et **toutes les dates** des fiches, avec **une seule barre de recherche** pour les deux. Comme partout sur le site, il y a **une seule chose à faire d'abord** : ici, chercher.

- **En arrivant** : « Que veux-tu retrouver ? », une grande barre de recherche, des exemples à toucher (Yalta, Bandung, 1956), la frise des années, puis trois portes : **Parcourir de A à Z**, **Toutes les dates**, **L'essentiel**. Rien n'est choisi d'office (avant, le premier acteur de l'alphabet s'affichait). « ← Revenir à la recherche » ramène à cet accueil.
- **La frise des années charnières** : une barre par année (par 5 ans sur téléphone, plus « av. 1900 »), les grandes années étiquetées. **Le détail se lit juste en dessous** (et non plus dans une bulle qui suivait la souris et se coupait dans une petite fenêtre) : l'année en grand, le nombre de dates, ses principaux repères et « Tout voir → ». Survole une barre (ordinateur) ou touche-la (téléphone). Toucher une barre filtre la recherche sur cette année (les mots tapés sont gardés : `guerre froide` + barre 1962 → `guerre froide 1962`) ; la retoucher, ou « Effacer la date ✕ », enlève la date.
- **Les termes façon dictionnaire** : chaque ligne = pastille de couleur (catégorie), nom, définition en une ligne. Choisir un terme ouvre **sa fiche** : catégorie, ◎ L'essentiel, définition, liens vers ses articles, **ses dates clés** en mini-frise (repères des frises qui le concernent, sinon dates de son article ; chaque date ouvre l'article) et **Voir aussi** (termes du même article puis du même chapitre).
- **Les dates** : rangées par **période** (Avant 1914, 1914 – 1945, 1945 – 1991, Depuis 1991), puis par **année** ; les raccourcis de période sautent au bon endroit. Deux filtres : **Les repères** (ceux des frises, par défaut) ou **Tout** (aussi toutes les dates en rouge écrites dans les articles). Dès qu'on tape une recherche, on voit « Tout ». L'année cherchée est surlignée. Touche une date pour lire son article ; « Voir sur les frises → » ouvre la même recherche sur la page Frises.
- **Sur ordinateur** : en parcourant ou en cherchant, **trois colonnes** : **Termes** à gauche, **la fiche du terme** au centre, **Dates** à droite, chacune défilant pour elle-même. Pendant une recherche, le meilleur résultat est choisi d'office (↑ ↓ parcourent la liste).
- **Sur téléphone** : toucher un terme déplie sa fiche juste dessous (un seul ouvert à la fois). Deux onglets **Termes** et **Dates** avec leur nombre de résultats restent collés sous la barre du haut. Taper une date (`1956`, `mai 1968`, `années 60`) ouvre tout seul l'onglet Dates ; quand l'autre onglet a des résultats et pas celui-ci, son compteur passe en rouge.
- **Ce qu'on peut taper** : un mot (`Suez`), une année (`1956`), une période (`1947-1950`), un mois (`mai 1968`), une décennie (`années 60`), un siècle (`XIXe`), ou une date et un mot (`1919 Versailles`).
- **Retour** : après avoir lu un article, « ← Revenir à l'encyclopédie » rouvre la même recherche, le même onglet, le même terme et la même position.
- Les dates sont recalculées à chaque publication (fichier `dates.json`) à partir de `frises-themes.json` et des fiches : dater une phrase dans une fiche (en rouge) l'ajoute à l'encyclopédie.

## Changer un titre, le nombre de sous-chapitres d'un thème…

Tout est dans le fichier **`programme.json`**. Le plus simple : demande à Claude de le faire pour toi.
(Exemple : `"nbChapitres": 6` indique que le thème 1 du module 1 compte 6 sous-chapitres.)

## L'essentiel de chaque chapitre

Une seule catégorie regroupe les éléments les plus importants de chaque chapitre, rangés par type : **citations, définitions, auteurs & œuvres, notions, acteurs, dates, chiffres, lieux**. La sélection est dans **`essentiel.json`** ; demande à Claude pour la modifier.
On la retrouve sur la page **★ L'essentiel** (on choisit d'abord son chapitre, puis on arrive sur ses éléments), dans le filtre du lexique général et dans les fiches. À côté du titre de chaque carte, deux boutons :
- l'**étoile ★** (jaune quand elle est pleine) ajoute ou retire l'élément de **ta page L'essentiel** ;
- la **cible ◎** (rouge quand elle est pleine) en fait une **flashcard**. Ajouter une flashcard l'ajoute aussi à L'essentiel ; l'étoile seule ne crée pas de flashcard.

## Deux règles pour chaque nouveau contenu

1. **Tout nouveau contenu arrive avec tous ses exercices** : questions de quiz (au moins une par article), questions « Qu'est-ce que… ? », L'essentiel (flashcards), questions de cours, dates et lieux pour Placer, explications. À chaque publication, le programme vérifie qu'aucun article n'est oublié : sinon il affiche **« ⚠ N article(s) sans exercice dans … »** avec la liste.
2. **Pas de contenu en double entre les fiches.** Quand une notion est déjà expliquée dans une autre fiche (par exemple le New Deal en HGG et en éco), on se demande si la répéter a un intérêt :
   - **oui** (rappel utile dans un autre chapitre, ou autre angle) : on garde un court rappel et on ajoute un **renvoi** ;
   - **non** : on supprime la redite et on laisse seulement le renvoi.

   Le renvoi s'affiche sous l'article : **« → Voir aussi New Deal (Éco 3) »**, un lien qui ouvre directement l'article complet (on revient avec « ← Revenir à … »). Il est masqué en mode « Me tester ». Dans une source, c'est une ligne `-> M1-T3-C3#eco-new-deal` placée sous les points de la carte (ou de l'encadré, au même retrait). À chaque publication, le programme signale **« ⚠ doublon possible sans renvoi »** quand deux fiches ont un article du même titre sans renvoi entre elles.

**Bilan de la vérification de décembre 2026.** 182 articles n'avaient aucun exercice (dont les trois cours d'éco en entier) : ils en ont tous un. Doublons : 4 redites supprimées (le panarabisme résumé dans la fiche 6 alors que la fiche 5 le détaille, la liste des dragons, la définition du totalitarisme et l'origine du mot Tiers Monde, répétées dans la fiche 5 ; les 5 étapes de Rostow et la DIT de 1913, répétées dans les cours d'éco ; la ruine des classes moyennes dans l'hyperinflation, en éco) et environ 50 renvois « Voir aussi » entre les articles qui se complètent (HGG ↔ éco : première mondialisation, DIT, étalon-or, libre-échange, 2e révolution industrielle, fordisme, plan Dawes, hyperinflation, gold exchange standard, krach, Grande Dépression, New Deal, Keynes ; fiche 1 ↔ fiches 3, 5, 6 et thème 2 : containment, hyperpuissance, fin de l'histoire, choc des civilisations, mondialisation, acteurs des relations internationales, révisionnisme, puissance normative, ingérence ; fiche 5 ↔ fiche 6 et thème 2 : Tiers Monde, non-alignement, dragons, mur de Berlin, guerre de Corée, maoïsme). Ont été gardés comme rappels utiles : les définitions de la fiche 1 (boîte à outils réutilisée partout), Fukuyama et Huntington dans le thème 2 (c'est la question du chapitre), le Social Security Act en HGG et en éco. Dix phrases de compléments (chevron ⌄) qui répétaient leur article (blocus de Berlin, maccarthysme, Madagascar, Indonésie, Indochine, bataille d'Alger, Bandung, non-alignement) ont été réécrites ou supprimées.

## Les fiches générées (dossier `sources`)

Les fiches n°1, 2, 3, 4 et 6 du thème 1 sont produites à partir d'un fichier texte simple, rangé dans le dossier **`sources`**. Le programme `outils/fiche.mjs` le transforme en fiche HTML dans la même présentation que la fiche Guerre froide : lexique et index sont créés automatiquement.

**Le plan de la fiche 1 (refait le 24/12/2026).** Introduction (géopolitique, relations internationales, les deux traditions) ; **I. Dominer ?** la naissance d'un savoir de puissance (A. les ancêtres, B. l'école allemande, C. la réplique française) ; **II. Expliquer** (A. terre contre mer, B. les trois écoles des relations internationales, C. lire le monde d'après la Guerre froide) ; **III. Représenter** (A. Lacoste et *Hérodote*, B. frontières et récits rivaux, C. l'Ukraine et la Russie) ; **IV. Boîte à outils**. Les articles et leurs identifiants n'ont pas changé : quiz, flashcards, frises et globe pointent toujours au bon endroit. Les records du quiz « partie par partie » de ce chapitre repartent de zéro (dans `build.mjs`, `pv` = version du plan).

**Boîte à outils (fiche 1, partie IV).** La fiche Géopolitique se termine par les définitions générales et grilles d'analyse, à réutiliser dans tous les chapitres : l'État, la nation et la souveraineté (État-nation, autodétermination, *uti possidetis*, responsabilité de protéger), les identités (nationalisme, irrédentisme, minorité, diaspora), la hiérarchie des puissances (superpuissance, puissance moyenne et émergente, hégémonie, empire, polarité, ordre international, équilibre des puissances, révisionnisme, piège de Thucydide), la sécurité (sécurité collective, alliance, dissuasion, dilemme de sécurité, neutralité, guerre asymétrique, terrorisme), les espaces (État tampon, État pivot, État failli, zone grise, interface, détroits, espaces maritimes, ressources) et la méthode (enjeu, rapport de force, temporalités, mondialisation, régionalisation, sanctions, puissance normative). Chaque article a son complément derrière le chevron ⌄ et apparaît dans l'encyclopédie, les quiz et les flashcards du chapitre 1.
Une ligne `-> M1-T1-C5#truman` sous les points d'une carte ajoute un renvoi « → Voir aussi » vers l'article d'une autre fiche (voir « Deux règles pour chaque nouveau contenu »).
Pour corriger ou compléter l'une de ces fiches (par exemple avec tes notes manuscrites), le plus simple est de demander à Claude : « ajoute à la fiche 1939 telle notion dans telle partie ».

## Thème 2 du module 1 : le monde depuis les années 1990

Première fiche du thème 2 : **« Fin de l'histoire, choc des civilisations ou époque de transition ? »** (nom court « Années 1990 », fichier `M1-T2-C1-monde-annees-1990`), tirée des notes de cours prises en classe (photos, décembre 2026).

- **Plan** : Introduction (chute du mur, fin du XX^e siècle, victoire de l'Ouest, Fukuyama et Huntington, nouveaux acteurs, mondialisation révélée) ; **I.A** la suprématie américaine (hyperpuissance, exceptionnalisme, unilatéralisme, refus des traités, limites internes et externes) ; **I.B** les pôles émergents (Japon, Chine, Inde, Russie, Afrique, Amérique latine, Europe) ; **I.C** réalités et limites de la mondialisation (processus ancien, phénomène radicalement nouveau). La partie I.C.3 « Les contemporains : opportunité ou malédiction ? » et la suite du cours seront ajoutées quand les notes arriveront.
- 44 articles, index acteurs / chiffres / lieux, explications derrière le chevron ⌄ pour les articles principaux (`explications/M1-T2-C1-monde-annees-1990.json`), 45 éléments dans L'essentiel, 43 questions de quiz (au moins une par article), 10 questions « Qu'est-ce que… ? », 5 questions de cours, et ses dates et lieux dans Placer (frise, carte, Mercosur, série « Le monde des années 1990 »).
- Les chiffres ou attributions douteux des notes sont corrigés dans la fiche avec la mention « chiffre du cours » quand l'écart compte (ex. pauvreté aux États-Unis, IDH de la Chine, participation électorale de 2000) ; la transcription brute et la liste des corrections sont gardées hors du site.
- Sur l'accueil, le thème 2 n'est plus « À venir » : il a sa propre rangée de fiches, sans nombre total de chapitres tant que le découpage du thème n'est pas connu (à régler avec `"nbChapitres"` dans `programme.json`).

## Cours d'économie (en parallèle des cours d'HGG)

Le cours d'économie (1 h par semaine) correspond au **thème 3 du module 1**, « L'économie mondiale d'un siècle à l'autre ». Il n'est pas affiché comme un grand thème à part : sur l'accueil, il forme une **petite bande « Éco »** (couleur bleu-vert) rangée **juste sous les fiches d'HGG du thème 1**, au-dessus de « À venir dans ce module ».

**Les chapitres, rangés par époque** (chacun relié au chapitre d'HGG de la même période) :

| Chapitre | Époque | Fichier | En parallèle de (HGG) |
|---|---|---|---|
| Éco 1 · Croissance et développement : les notions de base | toutes époques | `M1-T3-C1-croissance-developpement` | 1. Géopolitique |
| Éco 2 · Avant 1914 : la première mondialisation économique | 1870-1914 | `M1-T3-C2-premiere-mondialisation` | 2. Le monde en 1913 |
| Éco 3 · 1914-1939 : économie de guerre, années 1920 et grande crise | 1914-1939 | `M1-T3-C3-guerre-crise-1914-1939` | 3. Le monde en 1939 |
| Éco 4 · Les modèles de croissance de 1945 à nos jours, et la finance internationale | 1945 → aujourd'hui | *à venir* | 4, 5 et 6 |

- Chaque carte « Éco » de la bande indique son époque, le ou les chapitres d'HGG correspondants (liens), et les boutons **Lire** et **PDF**.
- **Alignement vertical (écran d'ordinateur, à partir de 1180 px de large)** : les fiches d'HGG du thème 1 se rangent sur une seule ligne de 6 colonnes, et chaque cours d'éco se place **exactement sous le chapitre d'HGG de la même époque** : Éco 1 sous la fiche 1, Éco 2 sous la fiche 2, Éco 3 (1914-1939) sous la fiche 3, Éco 4 sous les fiches 4 à 6. On lit ainsi les époques en suivant chaque colonne de haut en bas. Sur un écran plus étroit (et au téléphone), les cartes d'éco s'empilent simplement et rappellent sous leur titre « ↔ HGG … » le chapitre correspondant. Réglage : `--col` (colonne), `--row` (rangée) et `--span` (largeur) calculés par `build.mjs` à partir de `"hgg"` dans `programme.json`.
- Dans l'autre sens, chaque carte d'HGG porte un petit lien **« Éco 3 · 1914-1939 »** (par exemple) qui fait descendre jusqu'au cours d'éco de la même époque.
- Ces fiches sont des fiches comme les autres : lexique, encyclopédie, recherche, PDF, hors ligne, « Me tester »… Dans « Mes cours » (haut de l'accueil), leur numéro est précédé de **É** et leur nom court de « Éco · ».
- Le module 1 affiche le nombre de fiches d'HGG puis « · 3 en éco ».
- **Éco 3 réunit en une seule fiche** la Grande Guerre, les années 1920 et la crise de 1929 (parties I à V), pour avoir une seule carte sous « Le monde en 1939 ».

**Où c'est réglé.** Dans `programme.json`, le thème 3 du module 1 porte `"matiere": "eco"` et un bloc `"parallele"` : le thème d'HGG qu'il accompagne (`"theme": 1`) et, pour chaque chapitre d'éco, son époque (`"epoque"`) et les chapitres d'HGG correspondants (`"hgg": [3]`). Un chapitre sans fiche s'affiche en pointillés « À venir » avec son titre (`"titre"`). Pour ajouter l'Éco 4 (1945 à nos jours), il suffit d'écrire `sources/M1-T3-C4-….txt` puis `node outils/fiche.mjs sources/M1-T3-C4-….txt`.

**Graphiques et schémas.** Les graphiques et schémas du cours (TCAM, frise de la croissance, Rostow, Kuznets, découplage PIB/CO₂, donut, Easterlin, cercle fordiste, travail à la chaîne, circuit des réparations, bulle financière, offre et demande, krach, cycle de Minsky, schéma de Keynes, enchaînement de la crise de 1929, Aghion) ont été **redessinés** à partir des photos : ils sont nets, s'adaptent au téléphone, au mode sombre et à l'impression. Chacun est un fichier `outils/figures/<nom>.svg`. Dans une source, on place un graphique sous une carte avec une ligne `[fig:nom | légende]`, au même retrait que la carte (ou que l'encadré) qu'il illustre.

**Exercices.** Les trois cours d'éco ont tous leurs exercices, comme les fiches d'HGG : une question de quiz par article (77), 30 questions « Qu'est-ce que… ? », L'essentiel du chapitre (donc flashcards, Défi du jour, Mode 2 minutes), 10 questions de cours notées, et leurs dates et lieux dans Placer (série « L'économie de 1914 à 1939 », Wall Street, Gênes).

**Confidentialité.** Le cours est reformulé ; ni le nom du professeur, ni les photocopies distribuées ne sont publiés (le texte sur la crise de 1929 est seulement résumé).

## Menu

- **☰ en haut à gauche** : ouvre le menu du site. En haut, **⚙ Réglages** (jour / nuit / auto). Dans une fiche, il affiche ensuite le **plan de la fiche** (parties et sous-parties, lexique, index), puis les pages du site en détail (accueil, lexique, outils de révision et chacun de leurs outils). Les fiches se trouvent sur l'accueil.
- À côté du ☰, trois raccourcis, identiques sur toutes les pages : accueil, encyclopédie (lexique et dates), outils de révision. Sur toutes les pages sauf l'accueil, une **flèche ← un peu transparente**, sous la barre en haut à gauche, remonte d'un cran dans le fil d'Ariane : depuis un outil (L'essentiel, flashcards, exercices, cartes mentales) elle ramène aux Outils de révision ; depuis les autres pages, à l'accueil. Dans un sous-niveau (un chapitre de L'essentiel, un paquet de flashcards), elle remonte d'abord à la liste.
- **Lire un article puis revenir** : quand tu ouvres une fiche depuis une autre page (L'essentiel, lexique, flashcards…), un bouton noir **« ← Revenir à … »** apparaît en bas à gauche de la fiche. Un clic te ramène exactement où tu étais (même chapitre, même élément à l'écran). La flèche ronde fait la même chose.
- Après le titre, le **fil d'Ariane** indique où tu es (ex. « Outils de révision › Flashcards »). La roue crantée (jour / nuit) est en haut à droite.

## Réviser : flashcards

- **Cible ◎** à côté du titre de chaque carte et encadré : un appui l'ajoute à **ton** essentiel (ou retire un élément de la sélection). Tes ajouts apparaissent dans « Mes ajouts » sur la page L'essentiel et dans les flashcards.
- **Écran d'entrée** : à la première visite (une fois par session), on appuie sur le gros buzzer **LANCER** (voir « Écran d'entrée » plus bas).
- **Flashcards** (bouton sur l'accueil, ou ◎ dans la barre) : répétition espacée d'Anki (espace = retourner ; ← Q à revoir, ↓ S difficile, → D correct, ↑ Z facile ; 20 nouvelles cartes par jour).
- **Plusieurs chapitres, dans ton ordre** (Flashcards, au-dessus de « Par chapitre ») : touche les chapitres dans l'ordre où tu veux les faire (repères « 1er », « 2e »…), par ex. 6 puis 5, puis « Commencer ». Toutes les cartes du 1er chapitre (en cours, à revoir, nouvelles) passent d'abord, puis celles du 2e, etc. Les 20 nouvelles cartes du jour sont prises dans le même ordre. Pour changer l'ordre, retire un chapitre et touche-le à nouveau ; « Effacer » vide la sélection. Elle est gardée pour la fois suivante. (La séance et les questions de cours ne gèrent pas d'ordre : les chapitres choisis y sont mélangés.)
- **Revenir à la carte d'avant** (mauvaise touche, swipe raté) : le petit lien discret **« ↶ Carte précédente »** en haut à droite (juste « ↶ » sur téléphone), ou **Ctrl+Z** (⌘+Z sur Mac). La réponse est annulée (planning de la carte, carnet d'erreurs, compteur du jour, « Faire le point ») et la carte revient, déjà retournée : tu peux répondre à nouveau. On peut annuler plusieurs fois de suite (jusqu'à 30 cartes) ; revenir à la liste des paquets vide l'historique.
- Onglet **Statistiques** des flashcards : cartes vues aujourd'hui, minutes, série de jours, taux de réussite sur 30 jours, graphique des 30 derniers jours, état des cartes (nouvelles → maîtrisées), prévision des 14 prochains jours et tableau par chapitre.

## Animations entre les pages (façon iPhone)

- **Sur téléphone** : en ouvrant une page, elle glisse depuis la droite par-dessus l'ancienne, qui recule un peu en s'assombrissant. En revenant en arrière (flèche ← du site ou bouton Précédent du navigateur), c'est l'inverse : la page part vers la droite.
- **Sur ordinateur** : même mouvement en plus court (petit glissement et fondu), pour ne pas fatiguer.
- La **barre noire du haut ne bouge pas** : seul le contenu glisse.
- Rien ne s'anime quand on recharge la page, ni si l'appareil demande de **réduire les animations** (réglage d'accessibilité).
- Marche dans Chrome, Edge et Safari récents (Safari 18.2 et plus) ; ailleurs, la page s'affiche simplement sans animation.
- Réglages : en bas de `outils/assets/site.css` (et `lecture.css` pour les fiches) ; le sens « retour » est décidé dans `outils/assets/nav.js`.

## Signaler une erreur

- **Dans une fiche, sur ordinateur** : en passant la souris sur un article, un petit drapeau ⚑ apparaît au bout de son titre (après ★, ◎ et le chevron). Il ouvre une fenêtre « Signaler une erreur » : on décrit le problème, puis **Envoyer**.
- **Partout (et sur téléphone)** : menu ☰ → tout en bas, « ⚑ Signaler une erreur sur cette page ». Dans une fiche, le signalement vise l'article affiché au milieu de l'écran.
- Il faut être connecté et avoir internet. Le signalement garde la page, l'article, le texte et le nom du compte.
- **Lire les signalements (administrateur)** : menu ☰ → Compte → **⚑ Signalements (nombre)**. Chaque ligne mène à l'article concerné ; « Traité » supprime le signalement une fois corrigé.
- Les signalements sont dans la collection Firestore `signalements` : les règles correspondantes sont dans `firestore.rules` (à republier dans la console Firebase, voir ci-dessous).

## Synchronisation entre appareils (Firebase)

- Menu ☰ → **Compte** → « Se connecter avec Google ». Une fois connecté, tes cibles « par cœur », ta progression des flashcards et ton thème suivent ton compte sur tous tes appareils.
- **Comment les données se fusionnent** (`sync.js`, revu le 17/12/2026) : chaque donnée `hgg-…` porte sa date de dernière modification (`hgg-mod`). Flashcards : carte par carte ; points : appareil par appareil ; **Mes erreurs : erreur par erreur** (chaque erreur datée, et les erreurs retirées par « Je savais » notées avec leur date dans `hgg-err-del`, gardées 90 jours) : une erreur ajoutée sur le téléphone et une autre ajoutée sur l'ordinateur au même moment sont toutes les deux gardées, et une erreur retirée sur un appareil ne revient pas depuis l'autre. Le reste : la version la plus récente gagne.
- Correction du 17/12/2026 : quand un appareil adoptait une donnée venue de l'autre, il gardait son ancienne date ; à l'envoi suivant, la donnée paraissait plus vieille qu'elle n'était. La date adoptée est maintenant gardée, et un résultat de fusion est renvoyé tout de suite à l'autre appareil.
- Projet Firebase : **hgg-cb0c6**. Les règles de sécurité de la base sont dans le fichier **`firestore.rules`** (à copier dans Firestore → Règles → Publier si on les modifie).

## Cartes mentales

- Page **Cartes mentales** (menu ☰ ou icône de la barre du haut) : cherche une notion, un acteur, un lieu ou un chiffre dans toutes les fiches, clique pour l'ajouter, fais glisser les cases, relie-les (bouton « Relier »), ajoute des cases libres, affiche ou masque les définitions, puis **Imprimer** (une page A4 paysage, la carte recadrée).
- Plusieurs cartes possibles ; elles sont enregistrées dans ton navigateur et suivent ton compte si tu es connecté.
- **Cartes du cours toutes faites** : dans la liste des cartes, groupe « Cartes du cours ». Chaque carte suit le plan du chapitre (parties → sous-parties → 2 ou 3 articles clés). Une fois ouverte, elle t'appartient : tu peux tout déplacer, compléter, supprimer. Le bouton ↗ d'un article ouvre la fiche au bon endroit.
- **Suggestions** : quand la recherche est vide, la colonne de gauche propose les éléments du cours liés au sujet de la carte (ou à la case sélectionnée) : même article, même partie du cours, mots du sujet. Un clic ajoute l'élément et le relie à la bulle sélectionnée ; « + 5 premières » en ajoute cinq d'un coup.
- Déplacement des cases revu : les cases sont déplacées par la carte graphique (une image par rafraîchissement d'écran), la carte n'est plus reconstruite à chaque clic, défilement automatique au bord de l'écran.

## Exercices
Page **Exercices** (icône crayon dans la barre du haut) :
- **Page blanche** : le panneau propose directement **un sujet tiré au hasard** (de préférence un sujet jamais traité ou mal réussi ; la ligne sous le titre donne ta dernière note). **🎲 Un autre sujet** en tire un nouveau ; **☰ Choisir dans la liste** ouvre le carrousel de tous les sujets du chapitre, pour qui veut choisir. Chaque carte du cours devient un sujet. Lance le chrono, écris tout ce que tu sais, puis **Corriger**.
  - **La correction suit le même algorithme que les questions de cours**, avec un barème tiré de l'article : **une idée attendue par puce** de la carte (en question courte, s'y ajoute le repère que le titre ne donne plus : auteur, date). Chaque idée se reconnaît à ses mots-clés : les éléments en couleur de la puce (dates, acteurs, lieux, chiffres, notions) et, à défaut, ses mots les plus rares (le barème est fabriqué par `outils/build.mjs`, objet `BM`). Idée acquise avec 2 mots-clés sur 3 (tous s'il n'y en a que 1 ou 2), à moitié avec un seul.
  - Note = moyenne des idées (en question courte, les 4 meilleures), **+ 0,5 par élément « bien vu en plus »** (une année ou un nom propre juste tiré de l'explication de l'article, 2 points au plus), plafonnée à 10 si la réponse fait moins de 25 mots (10 en question courte).
  - Affichage : chaque idée ✓ / ≈ / ✗ avec, dans son texte, **en vert** les mots que tu as dits, **en jaune** ceux à moitié là, **soulignés en rouge** ceux qui manquaient ; « À corriger » pour une année à un an près ; « Dates à vérifier » pour une année loin de toutes celles du cours sur ce sujet ; un ou deux conseils ; **ta réponse corrigée** surlignée. **Touche le rond d'une idée** pour la rectifier (✗ → ✓ → ≈) : la note, ta progression et « Mes erreurs » suivent. Les idées manquantes vont dans « Mes erreurs » si la note est sous 14.
- **Défi du jour** : 10 questions à choix multiple tirées des flashcards, les mêmes pour tout le monde le même jour. Les 4 propositions sont volontairement proches (mêmes phrases avec des dates ou des chiffres légèrement changés, ou réponses de même forme). Tant que le défi du jour n'est pas fait, un bouton rouge **Défi du jour** s'affiche en haut de l'accueil ; il disparaît une fois le défi réalisé. Le score du premier essai est gardé, avec la série de jours d'affilée (synchronisée si tu es connecté).
- **Mode question** (bouton en haut de la page blanche) : au lieu de « écris tout ce que tu sais », une question précise sur un élément du cours (« Plan Marshall : quel en était le but, et que prévoyait-il ? »), corrigée de la même façon mais en attendant une réponse plus courte.
Les sujets se mettent à jour tout seuls quand tu ajoutes ou modifies une fiche.

## Quiz
Page **Quiz** (Outils de révision, le grand bouton en tête) :
- En haut de la page, **trois grandes cases** choisissent la sorte de quiz ; une seule est affichée à la fois (le choix est gardé, clé `hgg-quiz-mode`) :
  - **Un chapitre** : les chapitres sont des **cartes** (numéro, titre, nombre de questions) rangées sous **Thème 1, Thème 2, Éco** ; la carte choisie est entourée. Dessous, le quiz du chapitre (3 niveaux), puis « Ou une seule partie du chapitre » : une ligne par partie (I, II, III…) avec ses 3 niveaux à droite, qui affichent le meilleur score (case pleine quand le niveau est réussi à 80 %). Au téléphone, les cartes vont 2 par ligne, et toucher un chapitre fait descendre directement à son quiz ;
  - **Chapitres au choix** : les mêmes cartes, avec une case à cocher ; une ligne rappelle les chapitres cochés, avec « Tout décocher » (voir plus bas) ;
  - **Tout le programme** : le grand quiz.
  Au téléphone, les trois cases tiennent sur une ligne, et les 3 niveaux aussi.
- Il y a trois sortes de quiz, 28 en tout, chacun en 3 niveaux :
  - le **grand quiz** sur tout le programme, en haut de la page : **30 questions** ;
  - le **quiz sur plusieurs chapitres**, juste en dessous : touche les chapitres à mélanger (au moins 2, par exemple ch. 5 + ch. 6 + Éco 2), puis un des 3 niveaux. **20 questions** pour 2 chapitres, **30** à partir de 3, prises dans tous les chapitres choisis (au plus une ou deux par notion, toutes les parties représentées). Le choix est gardé pour la fois suivante ; « Tout décocher » le vide. Chaque combinaison a son propre meilleur score ; le quiz en cours se reprend comme les autres. (Techniquement, un tel quiz porte le numéro de chapitre `-2 - masque`, un bit par chapitre choisi.)
  - un **quiz du chapitre**, qui mélange toutes les parties : **20 questions** ;
  - un **quiz par grande partie** : **15 questions** au plus. Une partie qui a peu de notions en a moins (5 ou 6), car il y a **une seule question par notion**.
- **Pendant le quiz** : en haut, le niveau et le nom du quiz à gauche ; à droite « Question 3/20 » et le score (« ✓ 2/3 · 30 pts »), puis la barre de progression. Dans la carte : le type de question (Question, Définition, Citation…) et son sujet, puis la question en grand. Les propositions passent sur 2 colonnes à l'ordinateur quand il y en a 4 courtes. L'indice (touche I) reste sous les propositions.
- **Après la réponse** : chaque proposition a sa ligne d'explication, puis le verdict et la phrase du cours ; le bouton « Question suivante » (touche Entrée) vient tout de suite après, avant la remise en contexte. Au téléphone, il reste collé en bas de l'écran.
- **Écran de fin** : le niveau et le quiz, le score en grand avec une appréciation (Excellent, Très bien, Bien, Passable, À revoir), puis des cases (note sur 20 si le quiz ne fait pas 20 questions, nombre d'erreurs, points, indices). Le conseil, puis les boutons principaux (Refaire mes erreurs, Réviser en flashcards, Passer au niveau suivant), et en dessous Recommencer / Tous les quiz. La reprise expliquée des erreurs suit.
- **La bonne réponse ne se devine pas à sa longueur** : réponse et pièges ont la même forme et le même niveau de détail. Revu en décembre sur les 495 questions rédigées (167 questions corrigées : réponse raccourcie ou pièges détaillés). La publication avertit si une question redevient repérable ; pour les pièges tirés automatiquement (définitions, flashcards), le quiz refait le tirage jusqu'à 8 fois pour éviter une réponse nettement plus longue, et au niveau 1 (2 pièges) il garde toujours le piège le plus long.
- Les 3 niveaux :

| Niveau | Pièges |
|---|---|
| ★ Niveau 1 · découverte | tirés d'autres chapitres, dates éloignées |
| ★★ Niveau 2 · maîtrise | tirés du même chapitre |
| ★★★ Niveau 3 · expert | tirés de la même partie, dates à 1 ou 2 ans près |

- Les sortes de questions :
  - **« Qu'est-ce que… ? »** (Définition) : « Qu'est-ce qu'un régime de parti unique ? », « Qu'est-ce que le soft power ? »… Les mauvaises réponses sont les définitions de notions voisines (un régime militaire, une démocratie libérale…), donc il faut vraiment connaître la notion ;
  - **flashcards par cœur** et **citations** (qui a dit… ?) ;
  - **de vraies questions rédigées** (« Quels pays entrent dans l'OTAN en 1999 ? », « Qui commande le Viet Minh à Diên Biên Phu ? »…) : 495 questions, au moins une par article du cours (thème 1, thème 2 et cours d'éco), chacune avec trois pièges écrits à la main et, sous chaque piège, pourquoi il est faux (« la Norvège est membre fondateur (1949) »). Elles sont rangées dans `quiz-questions.json` (on peut en ajouter : une ligne par question).
- Il n'y a plus de « vrai ou faux » où l'on remplace juste un nom par un autre (Philippines à la place d'Israël) : ils n'apprenaient rien.
- **Le sujet de la question est écrit en gros** au-dessus de la question (« Sur : Élargissement de l'OTAN »), avec un trait de la couleur du niveau. Quand le titre de l'article donnerait la réponse, c'est le chapitre qui s'affiche.
- Il n'y a pas non plus de textes à trous (« complète la phrase »), ni de questions « de quel article vient cette idée ? », ni deux questions sur la même chose.
- Les propositions sont alignées les unes sous les autres.
- Les questions d'un quiz sont toujours les mêmes : on peut le refaire pour battre son record.
- Inspiré des quiz de NotebookLM :
  - **Indice** (bouton sous les propositions, ou touche I) : il situe la question dans le cours (chapitre › partie › sous-partie) et donne des repères (dates, lieux, acteurs), sans jamais montrer la réponse ni un mot d'une proposition. Une bonne réponse avec indice rapporte deux fois moins de points ;
  - **une explication sous chaque proposition** après ta réponse : ✓ pour la bonne ; pour les mauvaises, ce qu'elles sont vraiment (« C'est la définition d'une thalassocratie · même chapitre », « 3 ans trop tard · 1922, c'est plutôt « Traité de Rapallo » », « Trop élevé », « Citation déformée »…) ;
  - **la remise en contexte** juste en dessous : où on est dans le cours, le moment (« Nous sommes en février 1945 » ou « Le cadre : le monde en 1945 »), les repères en couleur, ce que dit le cours (la phrase utile surlignée) et un lien pour relire l'article. Quand le moment n'est pas clair (pas de date précise) ou que le cours tient en très peu de mots, une phrase de **contexte** rédigée (dossier `explications`) s'ajoute avant ce que dit le cours. (La réponse courte « Pourquoi c'est faux » et le texte repliable « Comprendre » sont réservés à la correction globale, à la fin.)
- Le cadre de jeu est plus large et le texte plus grand qu'avant, pour lire facilement (sur ordinateur comme sur téléphone).
- Les pièges chiffrés gardent l'année de référence (« … de sa superficie de 1937 ») et changent les fractions en d'autres fractions simples.
- Clavier : touches 1 à 4 pour répondre, I pour l'indice, Entrée pour passer à la suite.
- Un quiz interrompu se reprend depuis le bandeau noir en haut de la page.
- **La correction se garde aussi** : si tu quittes l'écran de fin pour lire un article (« Relire l'article »), le lexique ou n'importe quelle autre page, la correction se rouvre toute seule en revenant sur la page Quiz (par « ← Revenir à Quiz », la flèche du navigateur ou le menu), au même endroit, avec les mêmes textes dépliés. Si tu es revenu à la liste des quiz, un bandeau noir propose **« Reprendre la correction »** (ou « Fermer »). Lancer un autre quiz remplace l'ancienne correction.
- À la fin : ta note sur 20, ton record, le nombre d'indices, puis :
  - **↻ Refaire mes erreurs** : un mini-quiz avec seulement les questions ratées, propositions remélangées (ne compte pas pour le record). On peut recommencer tant qu'il en reste ;
  - **Réviser en flashcards** : ouvre directement le carnet « Mes erreurs » (les erreurs du quiz y sont rangées) ;
  - la **reprise** de tes erreurs, remises en contexte (voir plus bas).
- Les points (combo ×1,5 dès 3 bonnes réponses d'affilée, ×2 dès 8) comptent dès chaque bonne réponse pour les grades et le classement (voir « Points, grades et classement »).
- Le quiz est validé (✓) à partir de 80 % de bonnes réponses.
- Les quiz se mettent à jour tout seuls quand une fiche change. Les anciens records sur 50 ne comptent plus depuis que les quiz sont plus courts.

### Ajouter ou corriger une question « Qu'est-ce que… ? »
Les définitions sont dans le fichier **`quiz-definitions.json`** (à la racine du projet), rangées par fiche. Une ligne par notion :

```
{"a": "nouveaux-etats-fragiles", "fam": "regime", "q": "Qu'est-ce qu'un régime de parti unique ?", "r": "Un régime où un seul parti est autorisé et contrôle l'État, les élections et la vie politique"}
```

- `a` : l'article du cours où se trouve la notion (ce qui suit le `#` dans l'adresse de la fiche) ;
- `q` : la question ;
- `r` : la bonne définition, courte (une ligne) ;
- `fam` : la famille de notions : `regime`, `ri` (relations internationales), `eco`, `ecole` (écoles de pensée), `concept`, `idee`, `colonial`, `crime`, `org` (organisations), `these`, `conflit`.

Les mauvaises réponses proposées sont les définitions des autres notions de la même famille. Plus une famille est fournie, plus les pièges sont proches. Pour modifier le fichier : ouvre-le sur GitHub, clique sur le crayon, change la ligne, puis « Commit changes ». Le site se met à jour en quelques minutes.

## Reprise d'évaluation (après un quiz, le Mode 2 minutes ou des flashcards)
À la fin d'un quiz et à la fin du chrono du **Mode 2 minutes** (sous le score), le site rédige : « Reprise : tes N erreurs remises en contexte ». Elle ne s'occupe pas des liens entre articles : elle **remet chaque erreur dans son contexte**, et l'article n'apparaît qu'en lien (« Relire l'article → »).
- **Dans le temps** : si au moins trois erreurs sont datées, une petite frise les range dans l'ordre chronologique.
- Les erreurs sont rangées par chapitre, dans l'ordre du cours. Chaque erreur a sa fiche, au contour teinté de la couleur de sa partie :
  - **où on est** : partie › sous-partie (« II La paix inachevée › A. Les négociations ») et le titre de la notion ;
  - la question, ta réponse barrée et la bonne réponse ;
  - **Pourquoi c'est faux**, en une ou deux phrases : la définition d'une autre notion (laquelle, et dans quel chapitre), une date décalée (« 3 ans trop tard », et ce qui se passe plutôt cette année-là), un mauvais jour, un chiffre trop élevé ou trop bas, une citation déformée ou un autre auteur, ou ce que dit vraiment le cours pour un vrai ou faux. En flashcards (pas de mauvaise réponse), c'est **Pour t'en souvenir** : la phrase clé du cours ;
  - **Comprendre : le contexte et le fonctionnement**, texte **repliable** (clique pour l'ouvrir) : les repères (Dates, Où, Acteurs), **le contexte** de la notion, **comment elle fonctionne** (ou « Ce qui se joue » pour un événement, « Le raisonnement » pour un auteur), **dans le cours** (les phrases du cours, la plus utile surlignée), puis le détail de ta confusion : l'autre notion replacée dans le cours, et les deux définitions côte à côte (✓ / ✗).
- Le texte reprend le **code couleur des fiches** : dates en rouge, acteurs en vert, lieux en rose, chiffres en or, notions surlignées. Une légende et « À retenir en une ligne » terminent la reprise.
- Les dates viennent du titre des articles (la parenthèse datée), sinon de la sous-partie ou du chapitre : pour améliorer les repères d'une notion, il suffit de dater son titre dans la fiche.

### Modifier une explication (contexte et fonctionnement)
Les textes « Le contexte » et « Comment ça fonctionne » sont dans le dossier **`explications`**, un fichier par fiche (même nom que la fiche, en `.json`). Les 361 articles des 6 chapitres en ont un. Une ligne par article :

```
"ostpolitik": { "titre": "Ostpolitik (dès 1969)", "type": "notion", "contexte": "En 1969, le chancelier…", "fonctionnement": "C'est une politique d'ouverture vers l'Est…" },
```

- la clé (`"ostpolitik"`) : l'article du cours (ce qui suit le `#` dans l'adresse de la fiche) ;
- `type` : `notion` (titre « Comment ça fonctionne »), `evenement` (« Ce qui se joue ») ou `auteur` (« Le raisonnement ») ;
- `contexte` : pourquoi et quand la notion apparaît (1 ou 2 phrases) ;
- `fonctionnement` : comment elle marche, ce qu'elle produit, ses limites (2 ou 3 phrases) ;
- `titre` ne sert qu'à s'y retrouver ;
- `long` (facultatif) : le **complément** affiché dans les fiches, `"long": { "contexte": "…", "fonctionnement": "…" }`. Pour faire plusieurs paragraphes, laisse une ligne vide (`\n\n`) ; `**gras**` et `*italique*` sont reconnus.

**Dans les fiches : le chevron ⌄.** Au bout du titre d'un article, un petit cercle gris avec une flèche signale un complément. Touche-le : la flèche se retourne et le complément se déplie juste sous le titre, en deux parties, **Contexte** puis **Comment ça fonctionne** (ou « Ce qui se joue », « Le raisonnement »). Touche-le encore pour le replier. Le chevron disparaît en mode « Me tester » ; à l'impression, seuls les compléments ouverts sont imprimés.

Règle d'écriture : le complément **n'est que du complément**. Il ne redit rien de l'article, même en partie ; il apporte des faits, des causes, des débats ou des exemples absents des points clés. Seul `long` est affiché dans les fiches (les textes courts `contexte` / `fonctionnement` servent à la reprise après un quiz). À chaque publication, le programme compare chaque phrase de `long` à l'article et affiche **⚠ redite possible (fiche #article) : « … »** quand une phrase partage la moitié de ses mots avec l'article ou en reprend quatre mots d'affilée : reformule ou supprime la phrase.

Pour corriger un texte : ouvre le fichier sur GitHub, clique sur le crayon, change le texte entre guillemets (garde les guillemets et la virgule de fin), puis « Commit changes ». Pour une nouvelle fiche, crée un fichier du même nom dans `explications` ; un article sans explication garde l'ancien texte automatique (repères + phrases du cours). Si une clé ne correspond à aucun article, la publication l'indique par un ⚠ sans rien casser.
- **Mode 2 minutes** : la reprise apparaît sous le score quand les 2 minutes sont écoulées, avec toutes les cartes ratées pendant le chrono (une fois chacune). Elle explique aussi d'où vient chaque mauvaise réponse : réponse d'une autre carte, piège de citation, date ou chiffre décalés.
- En **flashcards** : pendant une séance, le bouton **« Faire le point · N »** (en haut) apparaît dès que tu as mis des cartes en « À revoir ». Il ouvre la reprise de ces cartes, puis « ← Reprendre la séance » te ramène où tu en étais. La reprise s'affiche aussi d'elle-même à la fin de la séance.
- **Partir lire le cours ou le lexique puis revenir** : la reprise n'est jamais perdue. Après un quiz, le Mode 2 minutes ou « Faire le point », elle se rouvre au même endroit (mêmes textes dépliés) quand tu reviens sur la page, même par le menu. Le Mode 2 minutes propose aussi, sous « Lancer le chrono », **« Reprendre la correction de ta dernière partie »** (jusqu'à ce que tu relances une partie). En flashcards, les cartes « À revoir » de la séance restent dans « Faire le point » tant que l'onglet est ouvert (6 h au plus), même après un rechargement.

## Méthode de la dissertation
Page **Méthode de la dissertation** (Outils de révision → « Rédiger et passer l'oral » → **La méthode** ; aussi en lien sous l'exercice Plan de dissertation). Le contenu reprend la méthode de la dissertation distribuée en classe, **reformulée** (rien n'est copié mot pour mot, ni nom ni coordonnées du professeur, pas de PDF : les documents du Drive de la classe ne doivent pas être diffusés en dehors du groupe). Les exemples de sujets sont ceux des concours 2024. Cinq onglets (au téléphone : Méthode, Flashcards, Formulation, Intro, Grille) :
- **Fiche méthode** : en haut, deux grandes cartes pour choisir sa façon de lire, **🧭 Pas à pas** ou **📋 Aide-mémoire** (la carte choisie passe en violet, le choix est retenu), puis une bande des **chiffres clés** (4 h, 1 h 15 de brouillon au plus, 20–30 lignes d'intro, 2–4 parties, 8 pages max. à Ecricome).
  - **Pas à pas** : à gauche, les 11 étapes rangées par phase avec leur durée (L'épreuve · Brouillon 1 h – 1 h 15 · Rédaction ≈ 2 h 30 · Relecture 10–15 min) ; sur téléphone, une rangée d'onglets numérotés qui défile. À droite, l'étape choisie : sa phase, son titre, **« en une phrase »**, les points de la méthode, puis un encadré **À retenir** (✓ à faire, ✕ à éviter). « Compris · étape suivante » marque l'étape comme lue (✓ dans la liste, barre de progression, **+5 points** la première fois). Les étapes : les trois épreuves (Essec, ESCP, Ecricome, oral), ce que la copie doit faire, le brouillon, la problématique, le plan détaillé, le type de plan (avec les sujets 2024), l'introduction, le développement, la conclusion, le style et la forme, la gestion des quatre heures.
  - **L'introduction modèle, surlignée étape par étape** (dans l'étape « L'introduction ») : 4 sujets au choix ; « Étape suivante ▸ » surligne tour à tour l'amorce, la définition des termes, les bornes, la problématisation, la problématique et l'annonce du plan, chacune avec sa couleur, son numéro et sa note (« Tout surligner » / « Effacer »). Toucher un passage surligné rallume sa note. Lien direct vers l'exercice « Remettre l'intro ».
  - **Aide-mémoire** : toute la méthode sur une page, en trois colonnes (Avant d'écrire · En rédigeant · Avant de rendre), ✓ et ✕ ; « l'étape → » ouvre l'étape détaillée. **🖨 Imprimer sur une page** (au-dessus des colonnes) imprime cet aide-mémoire sur une page, quel que soit le mode affiché.
- En dessous, la **banque de 53 phrases types**, rangée dans l'ordre de la copie : à gauche un sommaire (Introduction · Développement · Conclusion · Style, puis les 16 catégories avec leur nombre de phrases et combien sont maîtrisées) qui fait défiler jusqu'à la catégorie ; sur téléphone, une rangée de pastilles. Chaque phrase montre sa fonction et sa formule (les mots entre crochets sont à remplacer) ; la toucher déplie **un exemple rédigé** et **pourquoi ça marche**. « Tout déplier » / « Tout replier » en haut.
- **Flashcards** : deux paquets au choix. **Phrases types** (filtrables par catégorie) et **Règles de la méthode** (30 questions : « Combien de questions dans la problématique ? »…). Séries de 12 ; « À revoir » fait repasser la carte, « Je savais » la fait avancer. Sue après une bonne réponse, maîtrisée après deux. Clavier : Espace pour retourner, 1 et 2 pour répondre.
- **Meilleure formulation** : 8 questions tirées parmi 26. Trois formulations, une seule de bonne copie ; les autres sont banales, familières, fausses ou enfreignent une règle de forme (futur, sigle non développé, « je », plan numéroté dans la copie…). Chaque proposition est expliquée.
- **Remettre l'intro** : quatre introductions (Guerre froide mondiale ?, L'Europe centre du monde en 1913 ?, Le monde en 1945, Les décolonisations : une rupture ?) découpées en 6 blocs à remettre dans l'ordre (amorce, définition des termes, bornes, problématisation, problématique, annonce).
- **Grille d'autoévaluation** : après une dissertation, coche chacun des 27 critères (introduction, développement, conclusion, forme, brouillon) en **Acquis / À améliorer / À travailler**, note le devoir (DS, colle…), le sujet, ta note sur 20 et trois conseils. **Enregistrer** garde la grille ; **Mes priorités** affiche les 5 critères les plus souvent « à travailler » sur toutes tes grilles. Le lien « relire la méthode » d'un critère ouvre la rubrique de la fiche concernée. Le brouillon de grille reste si tu fermes la page.
- Le contenu est dans **`methode.json`** ; la progression des flashcards (`hgg-methode`) et les grilles enregistrées (`hgg-grilles`) suivent ton compte.

## Khôlles & annales
Page **Khôlles & annales** (Outils de révision) :
- **Khôlle** : choisis un chapitre, tire un sujet au sort, puis préparation chronométrée (10, 20, 30 min ou 1 h pour un plan de dissertation) où tu écris ton plan, puis exposé chronométré avec une liste de méthode à cocher. À la fin, le site affiche les **éléments attendus** (les articles du cours les plus liés au sujet) : ✓ s'ils sont dans ton plan, ✗ sinon, avec le lien pour les réviser. Il propose une note que tu ajustes, et tu enregistres.
- Les sujets sont dans **`kholles.json`** (un par ligne : chapitre, intitulé, mots-clés).
  - Les 21 sujets de colle de ta prépa (document « sujets de khôlles » du Drive) portent `"src": "Colle de la prépa · série N"`, et `"cs"` donne les autres chapitres qu'ils mobilisent.
  - Le menu « Sujets » choisit entre les colles de ta prépa (par défaut), les sujets d'entraînement rédigés d'après le cours, ou tous les sujets.
- **Mes annales** : recopie les vrais sujets (BCE, Ecricome, khôlles, DS) avec l'année, le chapitre et tes notes. Chacun se travaille ensuite en khôlle ou en plan de dissertation d'une heure. Le site n'invente pas de sujets officiels.
- **Historique** : toutes tes khôlles avec la note, le plan et la moyenne par chapitre. Tout suit ton compte si tu es connecté.

## Le globe (chronologie, batailles et grands axes)

Page **Globe** (menu ☰, ou Outils de révision → « Jouer et se repérer » → « Le globe »). La page tient sur un seul écran : à gauche (en bas sur téléphone) le panneau **Chronologie**, à droite la **Terre**.

### Le panneau

- Il contient les filtres (époque, chapitre, « Avec flèches », recherche) et la liste des événements. Toucher un événement ouvre sa fiche à la place de la liste, avec « ← Tous les événements », « Précédent » et « Suivant ».
- **Le replier** : le bouton ‹ en haut du panneau ; il reste un bouton « Chronologie » pour le rouvrir. Le choix est retenu d'une visite à l'autre.
- **En lien avec cet événement** : sous chaque événement, des clés d'analyse (acteurs, frontière, passage stratégique…) et les autres événements à rapprocher, chacun avec la raison en une ligne. Survoler un événement lié le montre sur la carte ; le toucher l'ouvre.
- **Ce qui s'est passé** : chaque événement ouvert affiche d'abord sa phrase clé en bleu, puis un **récit** de deux ou trois phrases en gros, et un lien « Voir le cours : … » (l'article précis quand il existe, sinon la fiche). Les récits sont dans `globe-recits.txt`, une ligne par événement (`année|titre|texte`) ; la publication signale un événement sans récit.
- Sur un événement d'avant 1992, la carte zoomée n'écrit pas les noms de pays (ce seraient ceux d'aujourd'hui).
- **Taille du texte** (réglages) : elle agrandit le panneau, jamais la carte.
- Les **batailles** s'ouvrent depuis leur événement (« Voir la bataille phase par phase »). Les **grands axes** ne sont plus dans le panneau : ils restent à l'adresse `globe.html#axes` (les batailles à `globe.html#batailles`).

### Se déplacer sur le globe

- **Deux doigts** sur le globe (pavé tactile) : il se déplace dans tous les sens. Deux doigts sur le panneau : le panneau défile, comme d'habitude.
- **Zoomer** : pincer (ou Ctrl + molette), double-clic, boutons − et +. Le zoom se fait vers le point visé.
- On peut aussi glisser avec la souris ou un doigt.
- **Plein écran** retire le panneau ; « Fermer » ou Échap pour revenir.

### La carte, selon la distance

- **De loin** (on voit l'espace autour) : la photo de la Terre.
- **De près** : plus de photo, une carte en **aplats nets** avec le **relief** et les profondeurs de la mer. Le monde entier en relief est prêt d'avance : côtes, fleuves et grandes lignes du relief sont **nets tout de suite**, sans rien télécharger, puis le relief fin vient s'y fondre une ou quelques secondes après. Côtes, lacs, fleuves, canaux, noms des pays, villes, mers, déserts et montagnes, et **échelle en kilomètres**.
- **Une carte qui ne scintille pas** : le détail suit le zoom (de loin, seulement les grandes chaînes de montagnes, les grands fleuves et les grandes îles ; le reste arrive en s'approchant). La carte est toujours dessinée sur la même grille : quand on la déplace, ses points ne sautent plus d'une image à l'autre. Points et noms apparaissent et disparaissent en fondu, et celui qui est déjà affiché garde sa place.
- **Dès qu'il y a des zones ou des flèches** (axes, batailles, époque, événement avec mouvements, zoom sur un détroit) : la photo de la Terre disparaît, **même de loin**. Il reste la carte avec son relief, pour que les figurés se lisent bien.

### Plus on zoome, plus on voit

Comme dans un jeu vidéo, le globe n'affiche que ce qui est à l'écran et utile à cette distance.

- **Chronologie** : de loin, seuls les grands repères (événements avec des mouvements, un zoom ou une bataille) ; les autres points apparaissent en zoomant, sans se chevaucher. **Un événement ouvert est seul sur la carte** (avec ses flèches), pour ne pas s'y perdre : on passe aux autres par « En lien avec cet événement », « Précédent / Suivant » ou « ← Tous les événements ».
- **Surfaces colorées** (« qui tient quoi »), **de loin seulement** : à une époque choisie ou sur un événement ouvert, les pays sont coloriés par camp uniquement quand on est dézoomé, à partir de l'échelle de 500 km, et jamais sur la carte d'un canal ou d'un détroit.
- **De près, le terrain et la légende de l'événement** : sous l'échelle de 500 km, les couleurs des camps disparaissent au profit du **relief**, et une légende propre à l'événement s'affiche (celui qui est ouvert, ou à une époque celui qui est au centre de l'écran) : ses flèches numérotées et expliquées, les fleuves qui ont compté, le sens des couleurs du sol. Pour un combat sur une petite zone, le bouton **« Voir de près »** descend sur le terrain (à Diên Biên Phu, on voit la cuvette).
- **Tout est légendé** : points, routes, couleurs du relief, camps, flèches.
- La carte est dessinée à la finesse de l'écran (Retina comprise).
- **Canaux et détroits** : dès qu'on est assez près (Suez, Panama, Gibraltar, Malacca, Bab el-Mandeb, Ormuz, détroits turcs, Taïwan), la carte du passage s'affiche toute seule avec **sa propre légende** : ce qu'on voit (canal, ports, lacs, fleuve, rives) expliqué en une ligne. À Suez, le canal est tracé précisément et le **Nil** est nommé à côté. Sur téléphone, la légende ne garde que les noms ; les explications sont dans la fiche.
- Ouvrir un événement qui porte sur un canal ou un détroit (« Ouverture du canal de Suez ») mène directement à cette carte ; **« Voir sa route dans le monde »** montre le trajet complet. Les routes maritimes passent par la mer et par les canaux.
- Les traits animés s'arrêtent après dix secondes sans rien toucher, et la carte ne se redessine que quand quelque chose change : l'ordinateur chauffe moins et le globe reste fluide.

### Les époques d'un lieu

Quand on a assez zoomé sur un lieu (moins de 2 700 km de large à l'écran), des **boutons apparaissent à droite** : les époques qui ont marqué ce lieu (pour Suez : 1869, 1917, 1942, 1948, 1956, 1973…). Toucher un bouton passe **tout le globe** à cette époque :

- les pays sont coloriés en **aplats par camp** (empires coloniaux avant 1914, Entente et Empires centraux, Axe et Alliés, blocs Est et Ouest et non-alignés, OTAN et Russie aujourd'hui…), avec les frontières de l'époque et une légende en haut ;
- **toutes les offensives et tous les conflits du monde** de cette époque sont dessinés en même temps (flèches et pastilles rouges barrées) ;
- toucher une flèche ou une pastille ouvre le conflit : carte rapprochée, mouvements numérotés, expliqués et datés ;
- « Voir le monde » (ou « Voir les camps » quand on est de près) dézoome ; « Revenir à aujourd'hui » quitte l'époque.

On peut aussi choisir une époque directement dans la Chronologie (boutons en haut de la liste) : Avant 1914, 1914-1918, 1919-1938, 1939-1945, 1946-1955, 1956-1962, 1963-1975, 1976-1991, 1992-2021, Depuis 2022.

Les frontières des époques sont **approximatives** (elles servent à voir les camps à l'échelle du monde).

- **Grands axes** : six routes du commerce mondial (Asie-Europe par Suez, pétrole du Golfe par Ormuz, détour par le Cap, Pacifique et Panama, route du Nord, trains Chine-Europe). Le globe tourne vers la route choisie, avec une explication courte, des boutons **« Zoomer sur… »** sur certaines routes, des chiffres clés, l'actualité et les liens vers les fiches.
- **Grandes batailles** : Tsushima, Stalingrad, Normandie, Corée, Diên Biên Phu, guerre des Six-Jours. Le globe vole jusqu'au lieu, la zone devient une carte du **relief** (le reste de la Terre s'éteint), avec **seulement les fleuves qui ont compté** (le Don et la Volga à Stalingrad, le Naktong et le Yalou en Corée…) et les mouvements des deux camps (flèches bleues et rouges). Les phases défilent toutes seules ; en toucher une l'affiche et arrête le défilement.
  - **Diên Biên Phu** montre le **vrai relief de la cuvette** (paliers d'altitude et courbes de niveau), la rivière Nam Youm, la piste d'aviation, les points d'appui français, la zone tenue par les Français qui rétrécit, les tranchées et l'artillerie du Viet Minh sur les hauteurs. Les positions sont approximatives.
- **Chronologie** : 300 événements, placés et datés (de 1679 à 2026) : ceux des fiches et les grands conflits de chaque époque.
  - En haut du panneau : choix de l'époque et du chapitre, case « Avec flèches » (offensives et mouvements), recherche, liste.
  - **Toucher un pays** (hors d'un point) : la carte s'en approche en douceur, avec un peu des pays voisins, son contour passe en or et la liste ne garde que **ses événements** (ceux qui s'y sont déroulés, sur les frontières d'aujourd'hui). « Tous les pays » ou Échap revient à la vue du monde.
  - Toucher un événement (dans la liste, sur le globe ou sur la frise) : la carte se **cadre à sa taille**, pour le voir en entier entre le panneau et la légende. Une petite bataille (Diên Biên Phu) est vue de très près, une guerre sur plusieurs pays de plus loin ; un fait sans flèche montre le pays et ses voisins. Même si tu avais zoomé avant, la carte se recadre. S'il y a des mouvements, ils apparaissent en **flèches numérotées**, chacune expliquée et datée (rouge : offensive ; bleu : riposte ; jaune : flux ou aide). Boutons Précédent et Suivant, lien vers la fiche, et zoom ou bataille détaillée quand il y en a.
  - **Frise** en bas : chaque trait est un événement, glisse dessus pour voyager dans le temps. **Lecture** les fait défiler tout seuls. Les flèches gauche et droite du clavier passent au précédent ou au suivant.
- **Zooms détaillés** : détroits de Malacca, Bab el-Mandeb, Ormuz, Gibraltar, Taïwan, détroits turcs, canaux de Suez et de Panama. Relief et profondeur de la mer, routes des navires, ports (d'autres noms apparaissent quand on zoome davantage), et des flèches datées qui racontent l'histoire du lieu.
- **Noms de code** : quand un nom de code ou un surnom apparaît (points d'appui de Diên Biên Phu, plages de Normandie, opérations Castor, Uranus, Barbarossa…), un encadré **« Que veulent dire ces noms ? »** l'explique.
- Liens directs : `globe.html#axes`, `globe.html#batailles`, `globe.html#chronologie`, `globe.html#dien-bien-phu`…
- La page marche hors ligne (le globe, le monde en relief, les côtes, les frontières sont téléchargés avec le site). Le **relief très fin** vient d'internet : sans connexion, on garde le relief du monde, moins détaillé de très près.
- Les chiffres et l'actualité datent de **décembre 2026** : à mettre à jour si la situation change (surtout Ormuz et la mer Rouge).

**Modifier le contenu** :
- un événement de la chronologie = une ligne dans **`globe-evenements.txt`** (le format est expliqué en tête du fichier, avec `>année` pour la fin d'un conflit et `&fleuve` pour les fleuves qui ont compté) ;
- les époques (dates, camps, couleurs, pays de chaque camp) sont dans **`globe-epoques.json`** ;
- les axes, les batailles et la liste des noms de code (`codes`) sont dans **`globe.json`** ;
- les zooms détaillés (boîte, ports, flèches datées, textes, `reperes` pour la légende du passage, `canal` et `fleuves` à mettre en avant) sont dans **`globe-zooms.json`** ; il n'y a plus d'image à fabriquer, le relief est peint sur place (seule la cuvette de Diên Biên Phu a une image, `outils/assets/globe/dbp.png`) ;
- la Terre vue de loin est une photo de la NASA rehaussée par le relief et débarrassée de son grain, en 4096 pixels de large sur ordinateur (`terre-4k.webp`) et en plus léger sur téléphone (`terre-2k.webp`), faites par `outils/carte/generer-terre.py` ;
- le relief vu de près est calculé par la carte graphique (`FRAGMENT` dans `globe.js`) à partir des altitudes : celles du monde entier sont dans `altitudes-monde.webp` (fabriqué par `outils/carte/generer-relief-monde.py`), les plus fines arrivent d'internet par petits carreaux. Les couleurs du relief se règlent dans `globe.js` (`mer`, `terre`, `pres`), sans rien refabriquer. `relief.js` dessine par-dessus les côtes, les lacs, les fleuves, les frontières et les camps, sur des feuilles transparentes à la finesse de l'écran ;
- les côtes, fleuves, villes et noms viennent de `outils/carte/generer-detail.py` (données Natural Earth, domaine public), les frontières des époques de `outils/carte/generer-frontieres.py` (historical-basemaps, licence GPL-3.0, voir `outils/carte/LICENCE-frontieres.txt`) ; le relief vient des tuiles d'altitude AWS Open Data ; la photo de la Terre est celle de la NASA (Blue Marble).

Règle : **toute nouvelle information du site (date, lieu, chiffre d'un passage) va aussi sur le globe**. La construction avertit quand une date de Placer n'y est pas.

## Frises chronologiques
Page **Frises chronologiques** (Outils de révision) :
- **Frises du cours** : une frise par chapitre (ou tout le programme), construite à partir des fiches et de Placer. Les périodes sont en barres, les événements en repères. Molette ou boutons − / + pour zoomer, glisser pour se déplacer, clic sur un élément pour ouvrir sa carte, 🖨 pour imprimer.
- **Mes frises** : crée tes frises, ajoute des événements (« 1956 », « 10/1956 » ou « 29/10/1956 ») et des périodes (avec une date de fin), choisis la couleur, ou importe un élément du cours par la recherche.

## Navigation dans les frises et les cartes
Partout (frises, cartes mentales, frise et carte de Placer), la navigation est celle d'un PDF sur Mac : sur le pavé tactile, glisser à deux doigts pour se déplacer et pincer pour zoomer ; à la souris, glisser et ctrl + molette ; au téléphone, glisser et pincer. Sur une frise, un geste vertical fait défiler la page normalement.
Les **frises du cours** se font chapitre par chapitre, avec un **niveau de détail** : L'essentiel, puis + Repères importants, puis + Compléments (bouton « + Ajouter … éléments moins essentiels »).

## Titres des pages
Les pages d'outils ont un titre compact ; le petit « ? » à côté explique à quoi sert la page.

## Mode exercice
Dès qu'un exercice commence (flashcards, page blanche, défi du jour, Placer après la première réponse, khôlle), la barre du haut, le fil d'Ariane, le titre, les onglets et les réglages disparaissent : l'exercice remonte dans le haut de l'écran, au centre, là où le regard se pose. Le petit bouton **✕ Quitter** en haut à gauche fait tout réapparaître. Tout revient aussi automatiquement à la fin de l'exercice.

## Tableau de bord (ex-« Ma progression »)

Page **Tableau de bord** (`progression.html`), dans l'ordre :

1. **La chose à faire maintenant**, dans un grand bloc (bleu nuit ou selon l'ambiance) où un avion de chasse traverse une fois : la prochaine tâche du jour avec un seul bouton **Commencer**, le compte à rebours **J-…** jusqu'à la prochaine échéance, la liste des tâches du jour (cochées toutes seules), la barre du jour et « n sur m faits ». La première tâche est toujours le **quiz** (le quiz à finir, ou le prochain chapitre pas encore réussi), puis les flashcards, Mes erreurs, le défi du jour et un exercice tournant. Sans plan : « Choisis ta prochaine échéance » et **Créer mon plan**.
2. Deux colonnes : **Classement** et **Échéances** : la date en grand, puis les échéances suivantes (« Viser celle-ci »). La **roue crantée** de ce bloc ouvre les réglages : date et chapitres du plan, agendas, rappel.
3. **Mes statistiques**, affichées directement (lien `progression.html#stats`) : flashcards, calendrier des révisions, progression dans le programme. Seule la **Maîtrise par chapitre** est repliée.

Les chiffres tournent comme des roulettes quand ils arrivent à l'écran, les barres se remplissent et le titre du grand bloc s'écrit (`outils/assets/compteur.js` : attributs `data-roule`, `data-monte`, `data-ecrit`). Rien ne s'anime si l'appareil demande de réduire les animations.

La progression compte chaque article des fiches comme **lu** (resté au moins 3 secondes à l'écran), **travaillé** (vu en flashcard, page blanche, question ou Placer) ou **maîtrisé** (flashcard espacée d'au moins 21 jours, au moins 14/20 à l'écrit, ou réussite répétée dans Placer). Les couleurs des graphiques sont un seul camaïeu de bleus.

## Mode concentration
Dans le menu ⚙ (ou Maj + F) : l'interface disparaît (barres, menus, boutons), la page passe en plein écran et un minuteur Pomodoro démarre (25 min de travail, 5 min de pause, avec un bip). Le mode suit d'une page à l'autre ; « Quitter » sur la pastille en bas à droite pour en sortir.

## Globe : chronologie, légendes des mouvements

- Le panneau **Chronologie** se replie et se déplie en douceur (lent au début et à la fin). En haut de la liste, **Comment ça marche** explique l'usage en trois étapes.
- Quand un événement est ouvert, son récit est mis en avant dans un encadré.
- Sous chaque flèche : le moyen de déplacement et, quand il est connu, l'effectif (ordres de grandeur). Ces précisions s'écrivent dans `globe-mouvements.txt` (`année|libellé de la flèche|précision`) ; la construction signale une flèche militaire sans précision.

## Textes courts (demande du 24/12)

Pas de phrases d'explication inutiles : les pages n'ont plus de texte sous leur titre, et chaque outil a au plus une courte ligne. À garder pour les prochains ajouts.
Sur la page **Outils de révision**, le bloc du quiz montre l'image du chapitre en cours (ou du thème, ou un globe pour le grand quiz), et le bouton des flashcards affiche le nombre de cartes à revoir.

## Couleur d'ambiance

Avec une ambiance autre que Bleu nuit, sa couleur se voit sur les icônes des outils, les traits des blocs, le bandeau Tableau de bord, les chiffres et l'escalier des grades. Les titres restent de la couleur foncée. Les deux boutons de l'accueil restent de la même couleur sombre.

## Choisir son quiz et avion

Sur la page Quiz : 1. on touche un chapitre (la page descend aux niveaux), 2. « Faire ce quiz ». L'avion du Tableau de bord reste posé et ne part qu'au clic.

## Barre du haut et outils de révision
En haut à gauche : ☰ menu, accueil, lexique, et la toque **Outils de révision**, qui ouvre la page où l'on choisit son exercice (voir « Organisation des outils de révision »).

**Barre en verre** (« liquid glass », sur toutes les pages sauf l'accueil) : posée à quelques pixels des bords, **angles à peine arrondis**, un verre qui floute ce qui passe derrière, un fin reflet en haut et une ombre douce. La **flèche retour** est dedans, tout à gauche ; restent ☰, accueil, lexique, outils de révision, le fil d'Ariane et la roue des réglages. Sur téléphone, un titre trop long se termine par « … ». Dans les fiches, la barre d'avancement court **dans le bas de la barre en verre** ; sur un petit écran, les deux bouts de la barre ne deviennent pleins que quand des liens défilent dessous. Sur le globe, la carte continue derrière la barre. Code : `outils/assets/nav.js` (classe `hgg-verre`).

## Calendrier de la prépa (accueil)
Du début de la prépa (1re année) jusqu'au concours (2e année), une grille par année : une case par jour sur ordinateur, une case par semaine sur téléphone. Semaines faites en vert foncé, semaine en cours en vert clair, aujourd'hui en rouge, concours en jaune. Il avance tout seul. Les dates sont dans **`programme.json`** : `"debutPrepa": "2026-09-01"` et `"concours": "2028-04-12"` (année-mois-jour). Change la date du concours quand la date officielle est connue. Si la case du calendrier est étroite (petite fenêtre, zoom du navigateur, téléphone), il passe automatiquement à une case par semaine au lieu d'une case par jour.

## Accueil sur téléphone
Sur téléphone, l'accueil est le même que sur ordinateur, en une ou deux colonnes : la recherche et le bouton, le programme (4 modules en 2 par 2), « Aujourd'hui », puis « Ta prépa ».

## L'accueil (nouveau design, pour tout le monde)

- **Clair et sobre** : blanc, bleu du ciel, une seule encre bleu nuit. En haut, un vrai ciel et une mer de **nuages réalistes** (calculés en 3D), **HGG** en grandes lettres blanches **à plat, sans relief**, « en un peu plus de 2 min », la recherche (même largeur que le logo) et un seul bouton. Les nuages glissent un peu avec la souris et le défilement. En mode sombre, le même ciel **la nuit**, avec les étoiles. **Pas de petits textes d'explication.**
- En descendant, la phrase « Histoire, géographie et géopolitique du monde contemporain » **s'éclaire mot après mot**. Puis viennent « Le programme », « Aujourd'hui » et « Ta prépa ».
- **Pas de barre en haut** : trois petits points discrets en haut à gauche ouvrent le menu (un panneau droit, sur toute la hauteur).
- **Un seul bouton** : tant que le défi du jour n'est pas fait, il s'appelle **S'entraîner** ; il lance le défi tout de suite puis ouvre la page des outils de révision. Une fois le défi fait, il devient **Outils de révision**. Les raccourcis de « Aujourd'hui » suivent la même règle. Lire une fiche reste libre, et le menu donne toujours accès à tout.
- « Le programme » s'ouvre en trois temps : les **4 modules en carrés** sur toute la largeur (2 par 2 sur téléphone ; chacun porte une photo en noir et blanc de l'événement qui le résume : 1989 mur de Berlin, 2021 canal de Suez, 1993 Rabin-Arafat, 1972 Nixon-Mao), les thèmes sur une frise du temps, puis les chapitres en voyage autour d'un globe. Le **cours d'économie** est présenté à part, **en parallèle de tous les thèmes**.
- **Où tu es** : la ligne « ← Programme / Module 1 / Thème 2 » reste en haut de l'écran ; **Programme**, en gras avec sa longue flèche, ramène d'un clic au choix des quatre modules. Style voulu : **pas de bulles** (ni capsule, ni pastille) dans cette partie, seulement du texte et des filets fins ; les deux boutons d'un chapitre, « Lire la fiche » (plein) et « L'essentiel », sont des rectangles presque droits, sans chiffre à côté.
- **Choisir un chapitre** : le globe, sa **légende** et le texte du chapitre tiennent dans l'écran dès l'arrivée. Le texte défile normalement avec la page et se pose **à la hauteur du centre du globe**. Le globe garde toujours la taille de l'écran : le réglage « Taille du texte » agrandit le texte et la légende, jamais le globe (à vérifier à chaque changement, avec le texte normal **et** très grand). La légende change en même temps que le globe : l'ancienne s'efface en montant, la nouvelle arrive en fondu, une couleur après l'autre. La légende des couleurs est aussi donnée sous le globe de chaque thème, sur la frise.
- **Un globe qui ne scintille pas** : il ne bouge que quand on fait défiler vers un autre chapitre ou quand on le tourne à deux doigts. Au repos, rien n'est redessiné, donc rien ne peut scintiller. L'image est exactement la même en mouvement et à l'arrêt. Le relief garde tous ses détails. Et le globe est calé pile sur les points de l'écran (`caler`) : posé entre deux points, il serait net par endroits et flou à d'autres. Chaque point de l'écran est la moyenne de plusieurs mesures (8 sur ordinateur, 4 sur téléphone : `MESURES`), placées pour qu'une ligne qui glisse garde la même lumière. Les frontières et les pointillés sont comme peints sur la sphère : ils tournent avec elle. Le détail est choisi pour la taille du globe à l'écran : les petites rides du relief, les fjords trop étroits et les îlots de moins de 1 200 km² ne sont pas dessinés (réglages `RIDES`, `COTES` et `ILOT` en tête de `outils/parcours/terre.py`).
- **Le globe d'un thème** : souris sur le disque, deux doigts (ou la molette, ou en le tirant) le font tourner ; il reste où tu l'as mis jusqu'au chapitre suivant. Dès que la souris est à côté, au-dessus ou en dessous, la page défile normalement. Un geste commencé à côté continue de faire défiler la page même si le globe arrive sous la souris.
- **Des globes nets** : la Terre n'est pas une photo étirée. Trois images servent pour toute la planète (`terre-relief.webp` : montagnes et fonds marins ; `terre-pays.png` : un numéro par groupe de pays ; `terre-bords.webp` : la distance aux frontières) et chaque carte n'est qu'une liste de couleurs : pays, côtes et frontières sont tracés au trait, nets sur tous les écrans, et on passe d'un chapitre à l'autre sans rien recharger. Changer ou ajouter une carte : `outils/parcours/cartes.json` (couleur et pays, routes, traits), puis `outils/parcours/terre.py` (marche à suivre en haut du fichier), une construction du site, et `outils/parcours/generer.mjs` pour les vignettes.
- « Aujourd'hui » : **Reprendre** (la dernière page ouverte), **3 exercices recommandés** et ton **classement**. « Ta prépa » : le calendrier et l'avancement. Ces blocs ne sont pas des cartes : un filet bleu nuit au-dessus, et les exercices séparés par des traits.
- **Pied de page** : le logo en noir et blanc, l'auteur, l'encyclopédie et « Crédits photos » (à déplier ; les auteurs doivent être cités).
- Réglages : `parcours.json` (`evenement`, `annee`, `photo`). Code : `outils/gabarits/accueil.html`, `outils/assets/parcours.js` et `parcours.css`. Ciel : `outils/assets/entree/…-ciel….webp` (ordinateur et téléphone, jour et nuit) et `…-devant.webp` (contour des nuages de devant), à refaire avec `outils/entree/LISEZMOI.md`. Logo : un simple tracé dans `accueil.html` (police Noto Serif Display, très grasse) ; le changer ne demande aucun calcul (`outils/entree/scripts/logo.py`).
- L'ancienne adresse `apercu.html` renvoie à l'accueil.

## Écran d'entrée
À la première visite (une fois par session) : un **gros bouton rouge « LANCER »** en 3D, posé sur son pupitre devant la fusée dans son silo. Quand la souris bouge, la caméra bouge un peu avec elle : le pupitre et le fond glissent **dans le même sens**, le pupitre, tout près, un peu plus que le fond. Le bouton s'enfonce vraiment sous le clic ou sous le doigt (Espace ou Entrée marchent aussi), puis le **film du lancement** part (12 secondes) :

1. Les projecteurs s'éteignent, l'alarme orange se met à tourner.
2. Dehors, à l'aube : un **gyrophare** en gros plan, la vapeur sort, les portes du **silo** se soulèvent.
3. Vue depuis le fond du puits : les portes s'ouvrent au-dessus de la fusée.
4. **Décollage** filmé au ras du sol ; puis la caméra **fonce sur la fusée** et s'y accroche.
5. **Caméra accrochée à la fusée**, tournée vers le sol (la vraie côte de Cap Canaveral, vue par satellite).
6. La fusée **largue la caméra**, qui bascule et la regarde disparaître dans le bleu.
7. **La page prend la suite, sans coupure** : le film s'arrête sur un ciel tout vide, et l'accueil a exactement le même. La caméra redescend : HGG et les nuages de l'accueil montent, de plus en plus doucement, et se posent. Puis « en un peu plus de » arrive en courant de la gauche et « 2 min » de la droite, ils se tamponnent ; la recherche et le bouton font pareil. Ce sont les vrais éléments de la page, pas une vidéo : tout est net.

**Le son** : le clac du bouton, une alarme douce et lointaine (une corne grave dont la note monte puis retombe), les portes, la vapeur, un court silence juste avant l'allumage, le décollage (très grave, avec des claquements et un écho, sans être plus fort que le reste), le vent, puis un accord grave et clair quand HGG arrive, et un petit « pop » pour chaque élément qui arrive.

**La musique** : un morceau d'orchestre composé pour le film (cordes, cuivres, chœur, tambours), dont les temps forts tombent exactement sur les images. La tension monte dans le silo, tout se tait, l'orchestre éclate à l'allumage, les cors lancent le thème pendant le décollage, un moment suspendu accompagne la caméra accrochée à la fusée, les trompettes s'envolent au largage, et un grand accord majeur salue l'arrivée de HGG avant de s'éteindre sous les « pop ». Pour la régler : `outils/entree/scripts/musique.py` (la partition) et `GAIN_MUSIQUE` dans `son.py` (son volume par rapport aux bruitages).

Le haut-parleur, en haut à droite, le coupe ou le remet ; le choix est gardé sur l'appareil. Sur iPhone, l'interrupteur « silencieux » le coupe aussi.

Un clic (ou Échap) pendant le film passe directement à l'accueil. Si le film n'est pas encore arrivé (connexion lente), la lumière d'un gyrophare balaie le pupitre en attendant ; au bout de 10 secondes, on entre sans lui. Avec le réglage « réduire les animations » de l'appareil ou en mode « économie de données », le bouton mène tout de suite à l'accueil.

Technique : rien n'est dessiné en direct, donc pas de ralentissement. Tout est calculé à l'avance et rangé dans `outils/assets/entree/` : une version pour ordinateur (`ordinateur-…`) et une pour téléphone tenu droit (`telephone-…`), avec chacune le fond (`silo`), le pupitre détouré (`pupitre`), les 11 positions du bouton (`bouton`), le `film` et le ciel de l'accueil (`ciel`, `ciel-nuit`, `devant`) ; `son.mp3` contient tous les sons à la suite. La page les assemble avec `outils/assets/entree.js` : le moment d'arrivée de chaque élément et son bruit sont dans le tableau `ARRIVEES`. La descente vers l'accueil est l'animation `sp-descend`, dans `accueil.html` ; tout en haut du ciel de la page (`.vue::before`, dans `parcours.css`) se trouvent les couleurs de la dernière image du film : si on change la fin du film, il faut les reprendre. Le film n'est pas compris dans le téléchargement « hors ligne » du site : chaque appareil garde le sien la première fois qu'il le lit (sans lui, le bouton mène directement à l'accueil). À la publication, `build.mjs` ajoute au nom de chaque fichier de l'entrée et des globes l'empreinte de son contenu (`ordinateur-film.b7cac5f8.mp4`) : quand un film, une image ou un son change, son adresse change aussi, et aucun appareil ne peut rejouer l'ancien ; `sw.js` efface alors l'ancien film. Pour refaire le film, une image ou le son : `outils/entree/LISEZMOI.md`.

## Placer : frise et carte
Page **Placer** (dans Outils de révision), séries de 10 notées sur 20, filtrables par chapitre. Cinq onglets : **Frise**, **Carte**, **Géographie**, **Ordres de grandeur** (10 chiffres clés à estimer sur une règle, une série peut être reprise ; record gardé) et **Classement**. Le panneau de lancement ne montre que le bouton **Commencer** et une ligne qui résume les réglages ; **Réglages +** les déplie.

- **Frise chronologique** : un événement s'affiche, clique ou glisse sur la frise pour choisir la date (− / + ou les flèches du clavier pour ajuster). **Zoome** (🔍 +, molette ou touche +) pour passer de l'année au mois, puis au jour. Barème : 10 points pour la bonne année (2 de moins par année d'écart), **+0,5 pour le bon mois**, **+0,5 pour le bon jour** (quand le mois et le jour sont connus).
- **Carte, conflits et lieux** : clique à l'endroit de l'événement. Tous les points si tu es dans la zone verte, puis de moins en moins selon la distance.
- **Carte, organisations** : clique sur les pays membres pour les colorier. Un État de l'époque formé de plusieurs pays actuels (URSS, Tchécoslovaquie, Autriche-Hongrie…) se sélectionne d'un coup. Correction : trouvés en vert, manquants en rouge, en trop en orange.
- Zoom avec + / −, la molette ou deux doigts ; déplace la carte en la faisant glisser. Les frontières sont simplifiées (sans trous entre pays).
- **Répétition espacée (comme Anki)** : quand tu joues seul, chaque élément est reprogrammé. **Raté** (frise : mauvaise année ; carte : moins de 8/10) → il revient **le lendemain**. **Année trouvée sans le mois** (carte : 8 ou 9/10) → **dans 2 jours**. **Année et mois trouvés** (ou année seule quand le mois n'est pas demandé ; carte : 10/10) → **dans 4 jours**. À chaque nouvelle réussite, l'écart s'allonge. Les éléments à revoir passent en premier dans la série, avec « 🔁 révision programmée » ; leur nombre s'affiche au-dessus de l'exercice (synchronisé si tu es connecté).
- **Série sauvegardée** : ta série en cours (frise et carte, chacune de son côté) est enregistrée après chaque réponse. Si tu vas voir le classement, lis un article ou fermes la page, tu reprends à la question suivante en revenant. Changer de chapitre, de type ou de nombre de joueurs lance une autre série ; « Nouvelle série » repart de zéro.
- **Pour retenir** : après chaque réponse, la carte du cours liée à l'événement s'ouvre au milieu de l'écran (avec un lien vers la fiche). « Compris » ou un clic à côté la ferme. L'article est choisi automatiquement ; on peut l'imposer dans `placer.json` avec `"a": "M1-T1-C5#chocs-petroliers"` (ou `"-"` pour aucun).
- **À plusieurs (2 à 4 joueurs, même écran)** : choisis le nombre de joueurs et leurs noms au-dessus de l'exercice. Chacun répond à son tour (la réponse précédente est cachée), puis la correction montre les réponses de tous, en couleur. Podium à la fin.
- **Classement** (onglet) : les joueurs connectés avec Google qui ont fait au moins 3 séries seuls sont classés par moyenne de réussite, avec leur écart moyen (en années pour la frise, en km pour la carte). Tu peux changer ton pseudo. Pour qu'il fonctionne, il faut publier une fois les nouvelles règles : copie le contenu de **`firestore.rules`** dans la console Firebase (Firestore Database → Règles → Publier).
Les événements (avec mois et jour quand ils sont connus), lieux et organisations sont dans **`placer.json`** (un par ligne, rattachés à un chapitre). Le fond de carte (frontières actuelles, Natural Earth) est dans `outils/carte/monde.json`.

## Placer : jeux de géographie (onglet « Géographie »)
Quatre jeux, seul, choisis en gros boutons dans le panneau de lancement :
- **Pays** : le nom d'un pays s'affiche, clique dessus sur la carte.
- **Capitales** : une capitale s'affiche, clique sur son pays (son point et son nom apparaissent ensuite sur la carte). Variante « 4 propositions » : le pays est colorié sur la carte, choisis sa capitale.
- **Fleuves** : clique sur le fleuve demandé (trait bleu ; un clic à côté du trait suffit). Zones : **France** (carte détaillée avec les grandes villes : Seine, Loire, Rhône, Rhin, Garonne, Dordogne, Meuse, Moselle, Saône, Marne, Allier, Durance, Lot, Tarn, Vienne, Charente, Somme, Escaut, Vilaine, Adour), **Europe** (Danube, Volga, Elbe, Oder, Vistule, Dniepr, Don, Pô, Tage, Èbre, Douro, Tamise…) et **Monde** (Nil, Amazone, Mississippi, Yangzi Jiang, Mékong, Gange, Niger, Congo, Ob, Ienisseï…). Le nom de chaque fleuve trouvé reste écrit sur la carte.
- **Drapeaux** : un drapeau s'affiche, choisis le pays parmi 4 propositions (de la même région), ou, variante « Cliquer sur la carte », clique sur le pays.
- **Zones** (pays, capitales, drapeaux) : Monde (195 États), Europe, Union européenne, Afrique, Moyen-Orient, Asie, Amériques, Océanie. La carte démarre centrée sur la zone ; les pays hors zone sont grisés. Les petits États (Luxembourg, Malte, îles…) ont un rond cliquable.
- **Sans frontières** (case à cocher, jeux sur la carte) : le fond ne montre plus que les côtes, plus aucune frontière. Seuls les pays trouvés se colorient.
- **Longueur** : 10 questions, 20 questions ou toute la zone.
- **Barème sur la carte** : 3 essais. 1 point du premier coup, 0,5 au deuxième, 0,25 au troisième. Un mauvais clic flashe en rouge avec le nom de ce que tu as touché. Au 3e raté, la bonne réponse clignote en rouge (la carte s'y recentre) : clique dessus pour continuer (0 point). Les pays trouvés se colorient : vert (1er coup), jaune (2e), orange (3e), rouge (raté). Avec 4 propositions : 1 point si c'est juste, sinon la bonne réponse s'affiche et la carte se rapproche du pays (« Suivant → » ou Entrée ; touches 1 à 4 pour répondre).
- **Fin de partie** : note sur 20, nombre de réponses du premier coup, chrono, **record** pour ces réglages (meilleure note, puis meilleur temps), liste des erreurs avec ce que tu avais cliqué. « Rejouer mes erreurs » relance une partie avec seulement celles-ci. Les records sont dans l'onglet Classement (« Géographie : tes records », sur cet appareil).
- Ce qui a été raté la dernière fois passe **en premier** à la partie suivante (puis ce qui n'a jamais été vu). Les capitales ratées vont aussi dans **Mes erreurs**.
- Une partie commencée se reprend si tu reviens aux réglages sans les changer (« Reprendre la partie »).
- Données : `outils/carte/geo.json` (carte du monde plus fine, zones, capitales, fleuves, carte de France), produit par `outils/carte/generer-geo.py` à partir de Natural Earth (domaine public), world-atlas (ISC) et des drapeaux de flag-icons (MIT, copiés dans `outils/assets/drapeaux/`, avec leur licence). Les capitales retenues sont les capitales officielles (ex. Dodoma, Yamoussoukro, Pretoria, Sucre, Astana). Israël et la Palestine n'ont pas de question « capitale » (statut de Jérusalem contesté) ; le Vatican et Tuvalu n'existent pas sur ce fond de carte. Pour ajouter un fleuve : une ligne dans la liste `FLEUVES` du script, puis relancer le script (les fichiers Natural Earth sont à télécharger, voir l'en-tête du script).

## Tableau de bord des flashcards

Onglet « Statistiques » des flashcards : tout tient sur un seul écran, sans défiler.
- Chiffres clés : cartes du jour, révisions prévues demain, série de jours, réussite sur 30 jours, cartes matures, total.
- Répartition des cartes (Inédites, À repasser, Réapprentissage, Récentes, Matures).
- Calendrier de l'année, qu'on change avec ◀ ▶.
- Les 30 derniers jours, les prévisions sur 14 jours et la progression par chapitre.

## Personnes en ligne (réservé à l'administrateur)

Chaque navigateur ouvert sur le site envoie un signal anonyme toutes les minutes. Ce signal ne contient que l'heure, aucune donnée personnelle.
Seuls les comptes déclarés administrateurs voient, dans le menu ☰ (section Compte), le nombre de personnes en ligne et le nombre de visiteurs du jour.

**Pays et région des comptes.** Sous chaque nom (liste « en ligne » et « 👥 Comptes et exclusions »), l'administrateur voit le pays et la région **approximatifs** de la personne, par exemple « Île-de-France, France ». Ils sont estimés par le service ipwho.is d'après sa connexion ; l'adresse IP n'est ni gardée ni enregistrée. Chacun peut le lire : sur l'écran de connexion et dans la section Compte, une petite ligne « Confidentialité » ouvre l'explication.
- ⚠ **À faire une fois** : publier les nouvelles règles (copier tout le fichier **`firestore.rules`** dans la console Firebase → Firestore Database → Règles → Publier). Tant que ce n'est pas fait, rien ne change dans la liste.
- Le lieu d'une personne n'apparaît qu'à **sa prochaine visite** (avant : « lieu pas encore connu »).
- C'est une estimation : en 4G, on voit souvent la région parisienne ; avec un VPN, on voit le lieu du VPN.

Mise en place (une seule fois, dans la console Firebase, projet hgg-cb0c6) :
1. **Firestore → Règles** : coller le contenu du fichier `firestore.rules` puis « Publier ».
2. **Authentication → Users** : copier l'« UID » de ton compte Google.
3. **Firestore → Données** :
   - « Commencer une collection » nommée `admins` ;
   - ID du document = cet UID ;
   - ajouter un champ quelconque, par exemple `ok` = `true`.
4. Recharger le site : le compteur apparaît dans le menu ☰.

L'identifiant n'est jamais écrit dans le code du site : pour retirer l'accès, il suffit de supprimer ce document.

## Frises thématiques

Premier onglet de la page Frises. Chaque frise est un bandeau en forme de flèche :
- les phases sont colorées ou hachurées (la légende est sous la frise) ;
- les événements sont dans des cases reliées à leur date par une flèche.

Il y a trois modes :
- **Apprendre** : tout est affiché.
- **Placer les événements** : les dates sont données, il faut glisser les cartes (événements et phases) dans les cases.
- **Placer les dates** : les événements sont donnés, il faut y glisser les dates.

On peut glisser les cartes à la souris ou au doigt, ou cliquer sur une carte puis sur une case. Le bac de cartes reste collé en bas de l'écran. « Vérifier » colore les cartes en vert ou en rouge, et le meilleur score est gardé.

**L'article de chaque case** : en mode Apprendre, touche une case ou une phase (texte bleu ↗) : un panneau s'ouvre par-dessus la frise (en bas de l'écran sur téléphone) avec la date, un court texte qui raconte l'événement, puis **l'article du cours** correspondant (chapitre, points clés en couleurs, « Contexte et explication » dépliable) et le bouton **Lire l'article dans la fiche →**. Échap, × ou un clic à côté ferment le panneau. Les 259 cases des 21 frises et tous les éléments des frises du cours ont leur article.

**Chercher par date** (en haut de la page Frises) : tape
- une année : `1956` ;
- une période : `1947-1950`, `de 1947 à 1950`, `1960-62` ;
- un mois ou un jour : `octobre 1973`, `12 mars 1947` (s'il n'y a rien ce mois-là, toute l'année s'affiche) ;
- une décennie : `années 60`, `années 1930` ;
- un siècle : `XIXe siècle`, `XXe` ;
- un mot, seul ou avec une date : `Suez`, `1956 Hongrie`.

Pendant la recherche, les frises s'effacent (**← Revenir aux frises** ou vider la barre pour les retrouver). Les résultats viennent des 21 frises et des frises du cours, sans doublon : à gauche, une **frise verticale** groupée par année (l'année en gros, puis les événements datés au jour ou au mois) ; à droite (en dessous sur téléphone), **Périodes en cours** montre les phases qui couvrent la date en barres, avec la date cherchée surlignée (ex. « Guerre d'Algérie 1954-1962 » pour 1956). Touche une ligne pour ouvrir son article, puis **Voir la frise « … »** pour aller sur sa frise. Une adresse comme `frises.html?d=1956` lance directement la recherche.

**Flèches** : chaque flèche va de sa case à la date exacte, à angle droit, sans jamais traverser une case, une année ni une étiquette (▲ / ▼). Une case de la 2ᵉ ligne garde un couloir libre dans la 1ʳᵉ ligne pour que sa flèche passe ; s'il n'y en a pas, la flèche fait un petit détour par l'espace entre les deux lignes. Les étiquettes des deux camps (▲ FRANCE, ▼ ALGÉRIE…) sont au bord extérieur de leur moitié.

**Pendant les jeux** (« Placer les événements », « Placer les dates »), les années de l'axe et les dates des loupes sont cachées : seules les cases, les phases et les flèches restent, pour ne pas souffler la réponse.

Les frises sont définies dans `frises-themes.json`, qu'on peut compléter. Pour chaque frise :
- `phases` : début `a` et fin `b` en [année, mois, jour], `k` = type de phase, `l` = ligne 0 ou 1 si deux phases se chevauchent ;
- `events` : `y`, `m`, `d` et le texte `t` ;
- pour les deux, facultatif : `art` = l'article du cours à ouvrir, sous la forme `"C5#truman"` (numéro du chapitre, puis ce qui suit le `#` dans l'adresse de la fiche), et `x` = le court texte affiché dans le panneau. Sans `art`, le site choisit tout seul l'article le plus proche (même titre, même date). Dans `placer.json`, le champ `a` d'une date (`"M1-T1-C5#marshall"`) joue le même rôle.

Navigation : sur PC, les frises et le jeu Placer utilisent toute la largeur de l'écran. Les frises du cours glissent par la carte graphique : le dessin n'est pas recalculé pendant le déplacement, il est seulement redessiné net après un zoom.

## Organisation des outils de révision

La page « Outils de révision » suit la règle **« une seule chose à faire en premier »** :

1. **En tête** : un grand bloc bleu nuit avec **le quiz à faire maintenant** (le quiz en cours, sinon le premier chapitre pas encore réussi, niveau 1 partout, puis 2, puis 3) et un seul bouton. À côté (au-dessous sur téléphone) : **Flashcards** (nombre de cartes du jour) et **Séance de cours**. Sous le bloc, « Choisir un autre quiz ou un autre chapitre ».
2. **Tableau de bord** : un bandeau avec l'avion, l'échéance (J-…), les points et les points du jour.
3. **Jouer et se repérer** : Placer (frise, carte, géographie, ordres de grandeur), Le globe, Frises, Mode 2 minutes.
4. **Rédiger et passer l'oral**, en trois boutons qui s'ouvrent : **La méthode** (les étapes, les phrases types), **Dissertation et colle** (vrais sujets avec le plan à construire, khôlle chronométrée), **Le cours par écrit** (questions de cours, page blanche).
5. **Relire et s'organiser** : Cartes mentales, L'essentiel, Mes erreurs.

Le **défi du jour** n'est plus sur cette page : il reste dans la liste du jour du tableau de bord et dans le menu.
Les liens des boutons vont droit à l'exercice : `quiz.html#go=<fiche>,<niveau>`, `quiz.html#reprendre`, `quiz.html#tout`, `revision.html#go`.

## Roulettes de sélection

Tous les menus déroulants du site (chapitre, thème de khôlle, durée, frise, etc.) sont remplacés par une roulette qui tourne à la molette, au pavé tactile, au doigt ou avec les flèches du clavier.
- Le choix au centre est pris dès que la roulette s'arrête.
- Un clic sur une ligne la choisit, et Entrée ou OK ferme la roulette.
- Le code est dans `outils/assets/roulette.js`. Pour garder un menu classique, il suffit d'ajouter `data-natif` à la balise `<select>`.

## Liste des personnes connectées (administrateur)

Dans le menu ☰, un clic sur « N en ligne maintenant » déplie la liste des comptes connectés aujourd'hui (point vert = en ligne, sinon l'heure de la dernière visite), plus le nombre de visiteurs sans compte.
Les utilisateurs en sont informés dans la section Compte.
Il faut republier `firestore.rules` dans la console Firebase pour que les noms soient enregistrés.

## Direction artistique (depuis le 24/12/2026)

Le style de l'accueil et de l'intro, étendu à tout le site :

- **Une seule chose à faire d'abord** sur chaque page (comme Uber : commander ; Duolingo : sa leçon), puis le reste, rangé et accessible.
- **Trois couleurs** : blanc (le fond), encre bleu nuit (le texte, les grands blocs, le bouton principal) et bleu (les liens, les repères). En mode sombre, les mêmes, inversées. Le vert et le rouge ne servent qu'à dire juste ou faux.
- **Le code couleur du cours ne change pas** : notion surlignée en turquoise, date en rouge, acteur en vert, lieu en violet-rose, chiffre en or.
- **Titres** en Source Serif 4, sans majuscules partout ; texte en Inter. La police pochoir n'est plus utilisée.
- **Aplats** et filets fins, un seul bouton plein par écran. **Pas de bulles** (24/12, demande : « ça fait trop IA ») : angles droits, boutons presque droits (2 px), ni pastilles, ni capsules, ni cartes encadrées les unes dans les autres.
- **Ce qu'on évite**, pour que le site ne fasse pas « fait par une IA » : dégradés, halos, bandes de couleur sur le côté des cartes, emojis à la place des icônes, petits titres en MAJUSCULES, couleurs arc-en-ciel, animations en boucle.
- **Les plans** (bandeaux de partie des fiches, cartes mentales, frise de progression) : une seule famille de bleus. Les grandes parties des fiches sont des aplats bleu nuit avec un titre en serif.
- Les couleurs sont des variables dans `outils/assets/site.css` (et les ambiances dans `theme.js`) ; les fiches ont leur feuille dans `outils/modele/fiche.css` (la fiche Guerre froide, faite à la main, en garde une copie).
- **Après un changement de `outils/modele/fiche.css`**, refaire toutes les fiches (`for f in sources/*.txt; do node outils/fiche.mjs "$f"; done`) et reporter le même changement dans la fiche Guerre froide.

### Le style plat « sans bulles »

- Ce qui remplace les bulles : des **lignes séparées par des filets fins**, un **filet épais bleu nuit** en tête d'un bloc, des **onglets soulignés** à la place des boutons en capsule, des **chiffres en serif** à la place des pastilles numérotées, et de simples liens soulignés. Les boîtes teintées ne restent que pour dire juste ou faux.
- Restent ronds, exprès : la recherche et le bouton « S'entraîner » de l'accueil (leur forme d'origine), les vrais points (en ligne, légendes de couleur) et les boutons à choix unique.
- Tout est dans `outils/assets/plat.css`, ajouté **après** les styles de chaque page (toutes les pages d'outils et les fiches en ligne, pas l'accueil, qui a les siens à la fin de `parcours.css`). Pour viser une seule page : `[data-page=quiz] …` (le nom du gabarit, ou `fiche`).
- Ce qui est dessiné par du JavaScript (menu `nav.js`, roulettes, taille du texte, reprise des erreurs) arrive après : le changer à la source, ou écrire une règle plus précise dans `plat.css` (par exemple `body .rp .rp-card`).

### La barre d'avancement d'une fiche

- Elle reprend **les couleurs du plan** : une seule famille de bleus, une nuance par grande partie (I bleu nuit, II bleu, III bleu pétrole…), avec une petite coupure entre deux parties ; le lexique, l'introduction, les acteurs, les chiffres et les échelles sont en gris. La partie en cours est en gras, soulignée de sa couleur. Sur un écran étroit, le titre perd « — sommaire ». Code : `PART` et `GRIS` dans `outils/assets/lecture.js`, habillage dans `lecture.css`.

## Style des pages d'outils

- Icônes communes au trait (casque, char, avion, colombe, mur, chaîne brisée, boussole…) dans `outils/assets/icones.js`. Chaque frise thématique choisit la sienne avec le champ `ic` de `frises-themes.json`.
- Frises thématiques (21) : icône au trait, titres en serif, couleurs adoucies. L'onglet « Frises du cours » a été supprimé.
- Page Outils de révision : voir « Organisation des outils de révision » (le quiz en grand, le reste en filets fins).

## Lancement des exercices (partout pareil)

Page blanche, défi du jour, khôlles et Placer commencent par un panneau de réglages au milieu de l'écran (roulettes + gros bouton « Commencer »).
- Au clic, un tampon « C'est parti ! » (ou « Tirage ! ») s'affiche, le panneau s'efface et le sujet tombe comme un coup de tampon.
- Khôlles et « 🎲 Un autre sujet » de la page blanche : les titres défilent façon machine à sous avant que le vrai sujet s’arrête.
- Flashcards et entraînement des frises : même tampon au démarrage.
- « ✕ Quitter » ou « ← Réglages » ramène au panneau. Dans Placer, une série commencée se reprend (« Reprendre la série »).

## Reprendre un exercice interrompu (tous les exercices)

Page fermée par erreur, téléphone qui coupe l'onglet en arrière-plan, batterie à plat, rechargement, ou « ✕ Quitter » trop vite : l'exercice en cours est **gardé sur l'appareil**, et tu le reprends là où tu en étais.

- **Même onglet** (rechargement, onglet que le téléphone rouvre) : l'exercice revient **tout seul**, à la même question.
- **Plus tard** (appli rouverte, autre onglet, après « ✕ Quitter ») : un bandeau **« ⏸️ … en cours · Reprendre / Abandonner »** s'affiche en haut du panneau de l'exercice. « Reprendre » te ramène à ta question ; « Abandonner » efface l'exercice gardé (une confirmation est demandée si tu perdrais un texte écrit). Lancer un nouvel exercice remplace l'ancien.

Ce qui est gardé, exercice par exercice :

| Exercice | Ce qui est gardé | Combien de temps |
|---|---|---|
| Page blanche | le sujet, ton texte, le temps restant du chrono | 3 jours |
| Défi du jour | la question où tu en es, ton score | le jour même (le défi change chaque jour) |
| Mode 2 minutes | les cartes, les points, les erreurs, **le temps restant** (le chrono se met aussi en pause quand tu quittes l'appli ou verrouilles le téléphone) | 1 jour |
| Plan de dissertation | le sujet, les parties déjà ordonnées, les exemples rangés | 3 jours |
| Ordre de grandeur (Placer) | les 10 chiffres tirés, la question en cours, les points | 3 jours |
| Questions de cours | la série, **ta réponse en train d'être écrite**, les corrections déjà faites | 3 jours |
| Séance d'apprentissage | tout (voir plus bas) | 20 h |
| Quiz | la question en cours, le score, les erreurs (bandeau noir « Quiz en cours ») | jusqu'à la fin du quiz |
| Flashcards | le paquet en cours et les cartes « À revoir » (« Faire le point ») ; le planning de chaque carte est de toute façon enregistré à chaque réponse | 1 jour (6 h pour « Faire le point ») |
| Frises (s'entraîner) | la frise, le mode, les cartes déjà posées ; revenir sur « S'entraîner » pour la même frise retrouve aussi les cartes | 3 jours |
| Khôlles | le sujet, ton plan, la méthode cochée, l'étape et le chrono (arrêté pendant l'interruption), le bilan pas encore enregistré | 2 jours |
| Placer | la série (« Reprendre la série ») ; géographie : la partie, tant que la page reste ouverte | jusqu'à la fin de la série |

Fermer exprès un paquet de flashcards (« ← Paquets », « ✕ Quitter ») ne laisse pas de bandeau : il n'y a rien à reprendre, les cartes déjà vues sont enregistrées.

Rien de tout cela ne part dans ton compte : c'est gardé sur l'appareil où tu fais l'exercice. Code commun : `HGG_RUN` dans `outils/assets/nav.js` (clés `hgg-run-…` du navigateur), bandeau `.hgg-resume` dans `site.css`.
- Code commun : `HGG_LAUNCH`, `HGG_GO`, `HGG_REVEAL`, `HGG_SHUFFLE` dans `outils/assets/nav.js`, styles `.hgg-launch` / `.hgg-work` dans `site.css`.

## Chercher un mot incompris

Sélectionne un mot ou une expression (double-clic, ou glisser au doigt/à la souris) : une petite fenêtre propose Google, Wikipédia ou Définition, dans un nouvel onglet. Code : `outils/assets/recherche.js`.

## Placer : carte de correction

Après chaque réponse, la fiche de l'événement s'affiche en grand, en haut de l'écran, avec une image tirée de Wikipédia (et son crédit) quand il y en a une.

## Frises thématiques : drapeaux et camps

- Chaque case et chaque phase peut porter un drapeau (`f` dans `frises-themes.json` : fr, us, urss, cn, vn, dz, il, arab…), dessiné par `HGG_DRAPEAU` dans `icones.js`.
- Couleurs par camp : France bleu roi, États-Unis bleu marine, communistes rouge, monde arabe vert, Japon pourpre, Allemagne noir, Italie vert.
- `split: ["Nord", "Sud"]` coupe la frise en deux autour de l'axe : les événements `s: "n"` au-dessus, `s: "s"` en dessous (11 frises en ont un).

## Frises thématiques : couleurs du cours, liens, loupe

- Plus de traits obliques : les flèches vont à angle droit de la case à la date exacte, et les phases « hachurées » sont en trame de points. Les phases s'arrêtent à la pointe de la flèche.
- Couleurs plus vives (saturation relevée automatiquement à partir de `frises-themes.json`).
- Cases au code couleur du cours : date en rouge ; texte en bleu (notion), vert (acteur, auteur), violet-rose (lieu, échelle) ou jaune (chiffre). La catégorie vient de l'article du cours relié ; on peut la forcer avec `k` (`notion`, `auteur`, `echelle`, `chiffre`) sur un événement.
- Liens : à la construction du site, chaque case et chaque phase est reliée à l'article du cours le plus proche (mots rares en commun, même époque). Sans article sûr, le lien ouvre le lexique sur le mot clé. Les liens sont désactivés pendant l'entraînement.
- Loupe : jamais plus de 3 lignes de cases de chaque côté. Si une période est trop chargée, ses cases partent dans une « loupe » agrandie sous la grande frise. La zone est encadrée en pointillés jaunes sur la grande frise, avec un bouton « 🔍 loupe ↓ ».
- Les panneaux de lancement des exercices reprennent le même papier quadrillé, avec bord encre et ombre franche.

## Frises thématiques : la giga roulette, 2 lignes, loupe géante

- Choix de la frise : une grande roulette verticale. Chaque frise y apparaît en miniature, floue et assombrie, sous son nom en lettres pochoir. On tourne (molette, doigt, glisser) et on lâche : après un court délai (barre jaune), la miniature grossit et la vraie frise s'ouvre avec ses liens. Un clic sur la frise du milieu ou Entrée l'ouvre tout de suite. « ← Toutes les frises » ramène à la roulette.
- Barre des chapitres à gauche (en haut sur téléphone), cliquable. Clavier : Espace, ↓ ou S = chapitre suivant ; Maj+Espace, ↑ ou Z = chapitre précédent ; ← → = frise voisine.
- Au plus 2 lignes de cases de chaque côté de l'axe ; au-delà, la période part dans une loupe.
- Le nom d'une phase trop étroite passe sur 2 ou 3 lignes, ou à la verticale. Seule la ligne de phases concernée grandit pour qu'il tienne en entier.
- Code couleur strict, calculé à partir des mots surlignés dans le cours : vert si un acteur est le sujet de la case (« Keynes publie… », « Mort de Staline »), violet-rose si la case est un lieu (« Pearl Harbor »), jaune si c'est un chiffre, bleu sinon. On peut forcer la couleur avec `k` dans `frises-themes.json`.
- Loupe géante : à la souris, le survol d'une zone chargée (cadre jaune) fait apparaître une grande loupe qui montre la zone agrandie. Un clic descend jusqu'à la frise zoomée.

## Choix des frises et panneaux sobres

- Les frises se choisissent dans un carrousel vertical sobre : miniatures floues avec le nom par-dessus, et les voisines un peu plus petites et estompées. On fait défiler et on lâche : la frise du milieu s'ouvre. Un clic sur la frise du milieu, ou Entrée, l'ouvre tout de suite. La machine à sous a été retirée.
- Sur écran tactile, les raccourcis clavier ne sont pas affichés (frises, flashcards).
- Panneaux de lancement (page blanche, défi, khôlles, Placer) : style sobre, sans quadrillage. Titre en serif et bouton Commencer bleu nuit, sans icône en fond.

## Carrousels de choix et cadre « verre liquide »

- Dans les panneaux de lancement (Placer, Page blanche, Khôlles), chaque liste de choix est un carrousel horizontal : on fait défiler (doigt, molette ou flèches ‹ ›) et le choix au centre est pris dès qu'on lâche. Pas besoin de cliquer pour ouvrir. Réglage : `outils/assets/roulette.js`, fonction `inline` (les autres listes du site gardent la roulette classique).
- Le cadre autour de la frise sélectionnée dans le carrousel des frises est en « verre liquide » (bord dépoli translucide avec reflet) : `.gr-mark` et `.gr-main::after` dans `outils/gabarits/frises.html`.

## Zoom sur place, pile de frises au téléphone, swipe des flashcards

- Frises : quand une zone est trop chargée, on clique dessus (ou sur « … cases · zoom ») et elle s'agrandit dans une fenêtre par-dessus la frise. On change de zone avec ‹ ›, on ferme avec × ou Échap. En entraînement, le bac de cartes reste visible sous le zoom pour y déposer les cartes. Code : `zoomOpen` / `zoomClose` dans `outils/gabarits/frises.html`.
- Choix des frises sur téléphone : pile de cartes. Swipe à gauche pour la frise suivante, à droite pour la précédente, on touche la carte pour l'ouvrir (`stackPaint`).
- Flashcards sur téléphone : les boutons de note et la consigne sont masqués ; toucher la carte la retourne, puis swipe → facile, ↑ correct, ↓ difficile, ← à revoir. La légende (texte coloré discret) apparaît dès qu'on commence à glisser. Les flèches du clavier suivent les mêmes sens (↑ Z correct, → D facile).

## Aplats (plus de dégradés)

- Depuis le 24/12/2026, les cartes, les boutons « Commencer », le choix actif des carrousels et les phases des frises sont en aplats.
- `--hgg-grad` et `--hgg-grad-ink` (dans `outils/assets/site.css`) valent désormais simplement la couleur de l'élément.

## Ambiances, taille du texte, couleur d'outil
- Roue crantée (ou menu ☰ → Réglages) : 7 ambiances de couleur, chacune en clair et en sombre, et 4 tailles de texte. **Bleu nuit** (par défaut), Noir et orange, Gris et bordeaux, Or et bleu ciel, Or et bleu glacé, Émeraude, Cerise. Elles remplacent les anciennes (papier, océan, forêt, crépuscule, sable).
- La couleur qui contraste ne sert qu'à la chose à faire (bouton Commencer, J-…, barre du jour, onglet, avancement de la fiche). Les boutons en bas des fiches restent clairs, le code couleur du cours ne change pas, le ciel de l'accueil non plus. L'or reflète la lumière là où passe la souris.
- Technique : `outils/teintes.json` (les palettes) et `outils/teintes.mjs` (après la construction, les bleus des feuilles de style deviennent des variables ; résultat dans `assets/teintes.css`). Les sources s'écrivent en bleu comme avant.
- Plus de couleur différente par outil (24/12/2026) : toutes les pages partagent les mêmes trois couleurs.

## Mes erreurs, Reprendre, Mon plan
- **Mes erreurs** (Flashcards → « ⚠ Mes erreurs ») : un paquet commun qui reçoit automatiquement ce que tu rates partout (flashcards « à revoir », défi, mode 2 minutes, page blanche sous 14, Placer, Plan de dissertation, Ordre de grandeur, « Me tester » dans les fiches). Une erreur revient le lendemain ; réussie, elle disparaît.
- **Questions venues de « Mes copies »** (l'appli de correction de copies, hors du site) : après la correction d'une copie d'HGG, le bouton « Envoyer dans mon site HGG » ouvre le site avec un lien `…?import=…`. Les questions qu'il porte (ce que la copie n'a pas su, avec l'article du cours le plus proche) entrent dans « Mes erreurs » avec l'étiquette « Correction de copie », **à revoir tout de suite** (pas le lendemain), puis elles suivent la règle du carnet : « Encore » → demain, « Je savais » → retirée. Un bandeau en bas de l'écran dit combien de questions sont arrivées.
  - Technique (`nav.js`) : le paramètre est lu puis retiré de l'adresse, gardé dans `sessionStorage` (`hgg-import`) et rangé seulement **après la première synchronisation du compte** (événement `hgg-synced`, posé par `sync.js`), pour ne pas écraser un carnet venu d'un autre appareil. Sans module de synchronisation (hors ligne), il est rangé tout de suite. Au plus 40 questions par lien ; identifiants `copie:<id>` (une même question renvoyée deux fois ne fait pas de doublon) ; le lien vers le cours n'est gardé que s'il pointe vers un article du site (`cours/<fiche>.html#<id>`).
- **Arriver dans l'appli, pas dans le navigateur** (depuis le 17/12/2026) :
  - **Sur le Mac**, My Prépa ouvert dans Claude (avec l'autorisation) cherche l'appli L'HGG installée dans `~/Applications` (Safari « Ajouter au Dock » ou Chrome « Installer ») et y ouvre l'envoi (`open -a`) ; le lien est aussi copié dans le presse-papiers, au cas où. Sans appli installée, le lien s'ouvre dans le navigateur.
  - **Chrome** : le manifeste déclare `launch_handler` (`navigate-existing`) ; un lien vers le site ouvert depuis une autre appli arrive dans la fenêtre de l'appli L'HGG déjà ouverte (réglage « Ouvrir les liens compatibles » de l'appli, activé par défaut).
  - **Ailleurs (iPhone, navigateur pas connecté)** : l'appli de l'écran d'accueil a sa propre mémoire, aucun lien ne peut l'ouvrir. La page affiche alors un encadré « N questions pour Mes erreurs » : **Copier les questions**, puis dans l'appli **Flashcards ▸ Coller depuis My Prépa** (le bouton est toujours là, sous la carte « Mes erreurs », et sur l'écran « Carnet d'erreurs à jour »). Si l'appareil refuse de lire le presse-papiers, un cadre apparaît pour coller à la main. « Non, me connecter ici » garde les questions et les range après la connexion Google.
  - Technique : `HGG_IMPORT.paste(texte?)` (nav.js) accepte le lien complet ou la seule valeur `import`.
- **Reprendre où j'en étais** (accueil) : erreurs à revoir, J-n du plan, et les 3 dernières pages ouvertes (à l'article près dans les fiches).
- **Mon plan** (Tableau de bord) : une échéance + des chapitres → une liste de tâches chaque jour, qui se cochent toutes seules.

## Nouveaux exercices
- **Mode 2 minutes** : sprint de rappel chronométré, combo et record.
- **Plan de dissertation** : remettre dans l'ordre les parties d'un sujet, puis ranger des exemples dans la bonne partie.
- **Ordre de grandeur** : estimer un chiffre clé du cours sur une règle (10 points si pile dessus). Il est désormais dans **Placer → Ordres de grandeur** (l'ancienne adresse `exercices.html#ordres-de-grandeur` y renvoie).
- **Page blanche** : la correction surligne ta réponse : en vert ce qui rapporte des points, en jaune ce qui est à moitié juste, en orange les dates à vérifier, en bleu le contexte « bien vu en plus ».

## Dans les fiches (téléphone)
- **Me tester** (en bas) : dates, noms, lieux, chiffres et notions sont masqués ; touche pour révéler, puis « Je savais / À revoir ».
- Glisser à gauche / à droite pour passer à l'article suivant / précédent. Petite vibration aux validations (Android).

## Appli, hors ligne, rappels
- **Installer sur un Mac** : menu ☰ → Réglages → « 💻 Installer sur ce Mac ». Avec Chrome ou Edge, la fenêtre d'installation s'ouvre directement. Avec Safari (macOS Sonoma ou plus récent), une fiche explique : **Fichier ▸ Ajouter au Dock…**. Pour l'avoir **sur le bureau** : Finder ▸ Aller ▸ Départ ▸ Applications (▸ Chrome Apps pour Chrome), puis faire glisser « L'HGG » sur le bureau en maintenant ⌥ Option + ⌘ Commande (raccourci). L'appli s'ouvre alors dans sa propre fenêtre. Ailleurs : « 📲 Installer l'appli » quand le navigateur le permet, ou « Sur l'écran d'accueil » sur iPhone. Le bouton disparaît une fois l'appli installée.
- **Hors ligne, tout le site** : à la première ouverture avec internet, l'appli télécharge **tout** (toutes les pages, les 6 fiches, l'encyclopédie, les données des jeux, les drapeaux, les PDF et les polices, environ 15 Mo), pas seulement les pages déjà vues. Le menu ☰ → Réglages indique « ⏳ Préparation du hors ligne… » puis « ✓ Tout le site est disponible hors ligne ». Les pages sont téléchargées en premier (quelques secondes suffisent pour pouvoir ouvrir l'appli hors ligne), puis les données, les drapeaux et les PDF. Si le téléchargement est interrompu (fenêtre fermée, navigateur qui met l'appli en pause), il reprend là où il en était à la prochaine ouverture avec internet. À chaque mise à jour du site, seuls les fichiers modifiés sont retéléchargés (les PDF ne le sont que si leur contenu change).
- **Safari « Ajouter au Dock »** : l'appli du Dock a sa propre mémoire, séparée de Safari. Il faut donc l'ouvrir une première fois **avec internet**, s'y connecter et attendre « ✓ Tout le site est disponible hors ligne » dans le menu ☰ → Réglages. (Avec Chrome, l'appli installée partage la mémoire du navigateur.)
- **Sans connexion** : un badge orange **« Hors ligne »** s'affiche en bas à gauche (le toucher explique ce qui reste possible). Fiches, encyclopédie, flashcards, quiz, exercices, jeux, méthode et tableau de bord marchent normalement ; les points continuent de compter et la progression est gardée sur l'appareil, puis synchronisée au retour en ligne.
- **Bloqué hors ligne** (grisé ; un clic affiche « Il faut une connexion internet pour ça ») : se connecter, se déconnecter, la gestion des comptes, le classement (« le classement se mettra à jour dès ton retour en ligne »), la connexion à Google Agenda (l'import d'un fichier .ics, lui, marche), la recherche Google et Wikipédia, et tous les liens vers d'autres sites. La correction par l'IA des questions de cours passe automatiquement à la correction intégrée. Les images Wikipédia du jeu Placer ne s'affichent simplement pas.
- **Connexion obligatoire et hors ligne** : un compte déjà connecté sur l'appareil garde l'accès sans internet. Sur un appareil jamais connecté, l'écran de connexion explique que la première connexion demande internet (bouton grisé jusqu'au retour de la connexion).
- Rappel quotidien (Tableau de bord → Mon plan → « 🔔 Rappel chaque jour à… ») : notification à l'heure choisie si tu n'as pas encore révisé. Site fermé : seulement avec l'appli installée sur Android/Chrome ; sinon, quand le site est ouvert.
- Transitions douces entre les pages, impression propre (sans barres ni boutons) sur toutes les pages.

## Accès réservé aux comptes et exclusion
- Le site s'ouvre sur un écran « Connecte-toi pour réviser » : il faut se connecter avec Google pour y accéder (une seule fois par appareil).
- **Exclure quelqu'un** (compte administrateur) : menu ☰ → Compte → « 👥 Comptes et exclusions » → bouton **Exclure** à côté du nom. La personne est déconnectée tout de suite et voit « Accès retiré ». **Réintégrer** annule.
- ⚠ **À faire une fois** pour que l'exclusion fonctionne : copier le contenu du fichier **`firestore.rules`** dans la console Firebase (Firestore Database → Règles → Publier). Tant que ce n'est pas fait, la liste des comptes affiche une erreur et personne n'est bloqué.
- Limite : le site est hébergé gratuitement sur GitHub Pages, donc ses pages restent techniquement publiques pour quelqu'un qui sait lire le code (et le dépôt GitHub est public). L'écran de connexion et l'exclusion bloquent l'usage normal du site et l'accès aux données (progression, classement), pas une personne déterminée à lire le code source.

## Cartes mentales interactives
- Une carte par chapitre, construite d'après le plan du cours : chapitre au centre, parties, sous-parties, puis articles (★ = essentiel, point vert = déjà lu).
- Touche une branche pour la déplier ; glisse pour te déplacer, pince ou molette pour zoomer ; touche un article pour voir son résumé et l'ouvrir.
- **Me tester** : les articles sont masqués (« ? ») ; touche-les pour vérifier, puis « Je savais » / « À revoir » (→ Mes erreurs).
- La création libre de cartes mentales et l'onglet « Mes frises » ont été retirés.

## Séance d'apprentissage

Outils de révision → **Séance d'apprentissage** (ou `exercices.html#seance`).

1. Choisis une durée entre **15 min et 3 h** (15 min, 30 min, 45 min, 1 h, 1 h 30, 2 h, 2 h 30 ou 3 h). Choisis ensuite **un ou plusieurs chapitres** en les touchant (par ex. 5 et 6, ou 4, 5 et 6) : tous les exercices, les cartes à revoir et les questions de cours des contrôles viennent alors de ces chapitres seulement. Touche à nouveau un chapitre pour le retirer ; « Tous les chapitres » (ou rien de coché) révise tout le programme. Ton choix est gardé pour la séance suivante. Le programme s'affiche avant de commencer.
2. La séance est découpée en **blocs d'une demi-heure** (un bloc de 15 min pour les durées en « et demie »). Chaque bloc enchaîne des exercices variés : flashcards, vrai ou faux, QCM, **quiz**, ordres de grandeur, chronologie à remettre dans l'ordre et **placer sur la frise**. Par bloc d'une demi-heure : 12 flashcards, 6 vrai ou faux, 8 QCM, 6 questions de quiz, 3 chiffres, 1 chronologie, 3 dates à placer (moitié pour un bloc de 15 min).
   - **Quiz** : les questions rédigées du mode Quiz (pas de vrai/faux à noms échangés). Le sujet de la question est écrit en gros au-dessus (« Sur … », sans jamais donner la réponse). Après ta réponse, chaque proposition affiche pourquoi elle est juste ou fausse, avec un lien « relire l'article ». Une question ratée va dans la correction de fin de séance et dans « Mes erreurs ».
   - **Placer sur la frise** : un événement des chapitres choisis, à placer sur une glissière d'années (fenêtre de 24 à 53 ans tirée au hasard pour ne pas deviner au milieu). Après « Valider », un trait vert montre la vraie date : 🎯 Pile ! (+10), à un an près (+8), proche (jusqu'à 3 ans), pas loin, trop loin (0 au-delà de 5 ans). Plus de 3 ans d'écart : l'événement va dans la correction et dans « Mes erreurs ». Les plans de dissertation qui reprennent les plans du cours sont exclus de la séance : ni en exercice, ni dans « Mes erreurs » (dans une séance déjà commencée, ceux qui restaient sont sautés). Ils restent disponibles dans l'exercice « Plan de dissertation ». (Le rappel libre et ses mots-clés ont été retirés : ils sont remplacés par les questions de cours du contrôle.)
   - Le premier bloc commence par tes erreurs à revoir.
   - À partir du bloc 2, un **rattrapage** reprend tout de suite ce que tu as raté depuis le début de la séance.
   - À partir d'une heure, une **pause de 5 min** sépare les blocs. Tu peux la passer.
   - **Les 4 boutons d'Anki** : une fois la carte retournée, tu réponds comme dans la page Flashcards, avec **À revoir / Difficile / Correct / Facile** ; au-dessus de chaque bouton, le délai avant que la carte revienne (« 1 min », « 10 min », « 4 j », « 2 mois »…). Clavier : 1 2 3 4 (ou ← ↓ ↑ →, Q S Z D) ; au téléphone, 2 boutons par ligne. La séance et la page Flashcards partagent **le même planning** (`hgg-srs`, calculé par `outils/assets/srs.js`) : une carte notée « Facile » en séance n'est plus « à faire aujourd'hui » dans Flashcards, et une nouvelle carte vue en séance compte dans les 20 nouvelles du jour. Les points restent ceux de la séance (+5 pour Difficile, Correct ou Facile), sans doublon avec ceux de la page Flashcards. Les cartes de « Mes erreurs » qui ne sont pas des flashcards du cours gardent les 2 boutons « À revoir / Je savais ».
   - **Flashcards jusqu'à maîtrise** : une carte mise en « À revoir » repasse 3 cartes plus loin (ou en fin d'étape), avec la mention « 🔁 2e passage », « 3e passage »…, jusqu'à ce que tu répondes autre chose qu'« À revoir ». Elle reste quand même dans « Mes erreurs » pour revenir le lendemain, et seul le premier passage compte dans le bilan.
   - **Vrai ou faux et QCM : le temps de lire** : après ta réponse, la correction reste affichée le temps de la lire (3 à 7 s si c'est juste, 5 à 11 s si c'est faux, selon la longueur du texte). Une barre se remplit sous « Suivant → », puis la question suivante arrive toute seule. « Suivant » (ou Entrée) passe tout de suite ; « Rester sur cette question » arrête le compte, et tu passes à la suite quand tu veux.
3. **Chaque bloc se termine par un contrôle de questions de cours**, notées sur 20 (voir « Questions de cours » plus bas) : 2 questions par bloc d'une demi-heure, 1 pour un bloc de 15 min, 3 au contrôle final à partir de 1 h 30. Les questions portent en priorité sur les articles du cours que tu viens de rater (une carte ratée sur Bandung → une question sur le Tiers-monde), puis sur les questions jamais faites ou mal réussies. Les parties de plan ratées ne deviennent plus ni des questions ni des flashcards.
4. Si tu quittes ou si la page se recharge, ta séance est gardée pendant 20 h : le bouton **Reprendre** te ramène où tu en étais. Si la page se recharge toute seule (ou si le téléphone rouvre l'onglet), la séance reprend directement, sans passer par le bouton.
   - **Séances commencées avant la fin du rappel libre** : leurs rappels libres restent, avec une correction plus juste. Ce que le titre donne déjà (les dates de « Détente (1962-1975) ») ne compte ni comme trouvé ni comme oublié ; le correcteur est celui de la page blanche (synonymes, mots de la même famille, fautes de frappe, « de 1962 à 1975 », une seule des deux années d'une période suffit) ; et dans « Pas retrouvés », **touche un élément que tu avais dit autrement** : il passe dans les éléments retrouvés, avec ses 4 points. Un rappel déjà corrigé avec l'ancien correcteur est recorrigé tout seul quand tu le rouvres, et les points manquants sont ajoutés.
5. **À la fin, la correction complète**, comme après un quiz : chaque erreur de la séance (flashcards, vrai ou faux, QCM, quiz, chiffres, chronologie, dates à placer, plan, ce qui manquait à tes questions de cours) est remise en contexte, avec ta réponse, la bonne, « pourquoi c'est faux » et le texte à déplier (contexte et fonctionnement). Si tu pars lire un article ou le lexique, elle se rouvre au même endroit en revenant ; l'écran de départ propose aussi « Reprendre la correction de ta dernière séance » jusqu'à ce que tu lances une nouvelle séance.

### Points et grades

Chaque bonne réponse rapporte des points :

| Réussite | Points |
|---|---|
| Flashcard sue, vrai ou faux juste | +5 |
| QCM juste, question de quiz juste | +10 |
| Chiffre bien estimé | jusqu'à +10 |
| Date placée sur la frise | jusqu'à +10 (−2 par année d'écart) |
| Événement bien classé | +5 |
| Partie de plan bien placée | +8 |
| Question de cours | 2 pts par point de la note sur 20 (jusqu'à +40) |
| Bloc terminé | +25 |
| Séance terminée | +50 |
| Contrôle parfait (moyenne de 16/20 ou plus) | +30 |

🔥 Une série de bonnes réponses multiplie les points : ×1,5 dès 3 d'affilée, ×2 dès 8.

Les points de la séance comptent avec ceux de tous les autres exercices du site pour les 13 grades et le classement : voir « Points, grades et classement (assets/rang.js) » plus bas.

Le bilan de fin de séance montre :
- les points gagnés et ton grade ;
- les étoiles de chaque contrôle ;
- ton score par exercice ;
- toutes tes réponses écrites.

Les points sont synchronisés avec ton compte.

## Dissertation (annales)
L'exercice **Dissertation** (exercices.html#plan-dissertation) propose de vrais sujets, rangés dans **`dissertations.json`** :
- des annales de concours (ESSEC, Ecricome, oraux HEC) ;
- les colles de la prépa ;
- les plans des fiches.

Au lancement :
1. Coche les chapitres que le sujet peut mobiliser, ou « Tous les chapitres ». Seuls les sujets qui ne sortent pas de ta sélection sont proposés.
2. Filtre par origine si tu veux : annales, colles ou plans des fiches.
3. Choisis un sujet dans la liste, ou prends-en un au hasard.

La plupart des sujets croisent plusieurs chapitres. La correction montre :
- la problématique ;
- un plan proposé, avec les articles du cours à mobiliser dans chaque partie ;
- des liens pour relire chaque chapitre.

Ce plan n'est pas un corrigé officiel. Pour ajouter un sujet, suis le modèle de `dissertations.json` : `"ex": ["3:munich"]` désigne l'article `munich` du chapitre 3.

## Placer : la frise par thèmes
Dans **Placer → Frise**, une série de 10 dates est toujours tirée dans **un seul thème**, pour que les événements s'éclairent entre eux. Par exemple : la guerre d'Algérie, la construction européenne, Berlin, la Shoah, le conflit israélo-arabe.
- Le menu « Thème de la série » propose « 🎲 Thème au hasard » ou un thème précis. La liste suit le chapitre choisi.
- La frise se resserre sur les années du thème.
- La banque compte 412 dates en 24 thèmes. Elle se trouve dans `placer.json`, rubrique `"themes"`.
  - Chaque thème s'écrit `{"id", "c": "M1-T1-C5", "t": "titre", "ev": [[année, mois, jour, "événement"], …]}`.
  - Mets 0 pour un mois ou un jour inconnu.
- L'article du cours lié à chaque date est trouvé automatiquement.


## Flashcards : accueil et retour depuis la fiche
- L'accueil des flashcards reprend le style des grandes cartes en dégradé :
  - en haut, une grande carte « Toutes les fiches » avec le nombre de cartes à faire aujourd'hui ;
  - en dessous, une carte par chapitre avec ses compteurs et sa barre de cartes maîtrisées.
- Si tu ouvres « voir la carte » pour lire l'article puis reviens, tu retombes sur **la même flashcard**, retournée si elle l'était. Cela marche aussi après un rechargement, pendant 6 heures dans le même onglet.
- Sur l'accueil du site, « Reprendre où j'en étais » n'affiche plus que la dernière page ouverte, avec les erreurs et le plan s'il y en a.

## Tableau de bord : cockpit et agenda

- **Disposition** : voir « Tableau de bord (ex-« Ma progression ») » plus haut.
- **L'avion de chasse** traverse le grand bloc à l'arrivée en dessinant sa traînée, qui s'efface ensuite ; il reste ensuite posé en haut à droite, et il repart quand on clique sur **Commencer** (ou sur la bande « Tableau de bord » des Outils), et la page s'ouvre après son passage (rien ne s'anime si l'appareil demande de réduire les animations). Code : `outils/assets/avion.js` (`HGG_AVION`).
- **Mon agenda** (dans les échéances) : le site repère tes **DS et colles de géopolitique** et en fait ton échéance.
  - Il retient un événement dont le titre ou la description contient « DS », « devoir surveillé », « colle », « khôlle », « interro » ou « concours blanc », **et** « géopo », « HGG », « GG », « histoire » ou « géographie ».
  - Les autres matières (maths, anglais…) sont ignorées.
  - Google Agenda : roue crantée du bloc Échéances puis « Connecter Google Agenda ». Google demande l'autorisation de lire ton agenda, sans rien modifier. L'accès dure une heure et n'est pas enregistré : clique sur « Actualiser » quand ton agenda change.
  - Apple Calendrier : il n'existe pas d'accès direct depuis un site. Exporte ton calendrier en fichier .ics (sur Mac : app Calendrier → Fichier → Exporter) puis « Ajouter un .ics ». Les fichiers .ics de Google ou de l'ENT marchent aussi.
  - La prochaine échéance devient ton plan automatiquement.
  - Un plan que tu as réglé toi-même n'est jamais remplacé avant sa date.
  - « Viser celle-ci » choisit une autre échéance.
- **Réglage à faire une fois** (console Google Cloud du projet Firebase `hgg-cb0c6`) :
  1. API et services → Bibliothèque → activer **Google Calendar API**.
  2. Écran de consentement OAuth → ajouter la portée `.../auth/calendar.readonly`.
  3. Tant que l'application n'est pas validée par Google, ajouter les comptes qui s'en servent comme « utilisateurs de test ». Google affiche alors un avertissement « application non validée » : clique sur « Continuer ».

## Aides « ? » (textes d'explication repliés)
Les explications, légendes et raccourcis clavier ne sont plus affichés en entier : un petit « ? » les ouvre dans une petite fenêtre.
Dans un gabarit, il suffit d'ajouter `data-bulb=""` (ou `data-bulb="Libellé"`) à un élément ; `data-bulb-at="prev"` place le « ? » dans le titre juste au-dessus.

## Quiz : pièges « jumeaux »
Les mauvaises réponses sont d'abord choisies parmi des éléments qui apparaissent dans un contexte proche (mêmes mots-clés : Bandung / Belgrade, Yalta / Potsdam). Pour les dates, on mélange les dates d'événements voisins et des dates décalées. Niveau 1 : un piège jumeau, niveaux 2 et 3 : jusqu'à trois.
Les liens vers le cours s'ouvrent dans le même onglet ; au retour, le quiz (ou la séance) reprend tout seul.

## Tableau de bord : classement et grades

Dans la colonne de droite, sous les échéances (les statistiques sont à gauche, puis prennent toute la largeur une fois cette colonne finie) : ton **titre** (selon tes points), **une seule jauge** « Prochain titre : … encore N pts » avec ses bornes, tes points **aujourd'hui / cette semaine** et la part du programme maîtrisée, puis le **classement** des comptes avec deux onglets : **Depuis le début** et **Cette semaine** (depuis lundi, 4 h du matin). Un petit **escalier des titres** montre ton palier parmi les 13. En dessous, un seul volet **Points et grades**, qui contient les trois : **D'où viennent tes points**, **Barème** (lien direct : `progression.html#points`) et **Les 13 grades**.

## Points, grades et classement (assets/rang.js)
**Tous les exercices du site rapportent des points**, qui comptent pour les grades et le classement.

### Score en direct
- Pendant un exercice, un compteur **★ +N pts** s'affiche en haut à droite : les points gagnés depuis le début de l'exercice ; la fine barre dessous avance vers le grade suivant. Chaque gain fait s'envoler un « +n » depuis la réponse.
- Les exercices qui ont déjà leur propre compteur (séance, quiz, mode 2 minutes, ordre de grandeur, jeux de géographie) gardent le leur ; le « +n » s'envole de ce compteur.
- **Bonus du jour** : au premier point de la journée, +20, et +5 par jour d'affilée avec des points (jusqu'à +50). Un bandeau l'annonce en bas de l'écran.
- **Promotion** : quand le grade monte, un bandeau avec la médaille s'affiche (une fois par grade et par appareil, clé `hgg-grade-vu`).

### Barème
| Exercice | Points |
|---|---|
| Séance d'apprentissage | flashcard sue ou vrai/faux +5 · QCM, quiz +10 · question de cours 2 par point de la note · bloc +25 · séance +50 · contrôle parfait +30 · série ×1,5 dès 3, ×2 dès 8 |
| Quiz | +10 par bonne réponse (niveau 2 ×1,5, niveau 3 ×2), série ×1,5 dès 3, ×2 dès 8, moitié avec l'indice ; compté à chaque réponse (même si on quitte avant la fin) |
| Flashcards | +3 par carte révisée · +10 quand une carte devient mûre (21 jours ou plus) |
| Mes erreurs | +8 par erreur corrigée · +2 par erreur revue |
| Défi du jour | +15 par bonne réponse (+3 en le rejouant) · +30 pour un 10/10 |
| Mode 2 minutes | +10 par bonne réponse, jusqu'à +20 en série (les points de la partie) |
| Questions de cours | 2 points par point de la note sur 20 (jusqu'à +40) ; une idée rectifiée ensuite ajoute la différence |
| Page blanche | 20 × ta meilleure note sur le sujet + 40 par tentative corrigée (5 au plus par sujet) |
| Plan de dissertation | +10 par partie à sa place et par exemple bien rangé |
| Ordre de grandeur | +10 pile · +7 très proche · +4 bon ordre de grandeur |
| Placer : frise et carte (seul) | jusqu'à +10 par réponse · jusqu'à +10 par série terminée |
| Jeux de géographie | +10 du premier coup · +5 au 2e essai · +3 au 3e (choix parmi 4 : +10 si juste) ; pastille ★ dans la barre de jeu, total sur l'écran de fin |
| Frises | +5 par case juste (une fois par case) · +20 si tout est juste du premier coup ; « Voir la correction » ne rapporte rien |
| Cartes mentales | +5 par élément retrouvé · +1 par élément revu (une fois par élément) |
| Me tester (fiches) | +4 par article su · +1 par article à revoir (une fois par article tant que la page est ouverte) |
| Méthode | +3 par phrase type révisée · +8 par bonne formulation · +5 par bloc d'introduction à sa place · +5 par étape de la fiche lue (une fois) |
| Khôlle | +150 par khôlle enregistrée |
| Bonus du jour | +20, +5 par jour d'affilée (jusqu'à +50) |

Pour changer un barème : les points calculés (flashcards, page blanche, khôlles) sont dans l'objet `B` de `assets/rang.js` ; les autres sont écrits à l'endroit où l'exercice corrige la réponse (chercher `HGG_PTS.add` dans les gabarits). Penser à mettre à jour le tableau `BAREME` de `gabarits/progression.html`.

### Comment c'est compté
- **Registre des points** (`hgg-pts`, synchronisé) : chaque exercice y inscrit ses points avec `HGG_PTS.add(source, n)`. Une ligne par appareil (`hgg-dev`, non synchronisé), avec le total par exercice et par jour ; à la synchronisation, on garde la version la plus récente de chaque appareil, donc les points du téléphone et de l'ordinateur s'additionnent sans se perdre.
- **Points calculés** à partir de ce qui est déjà enregistré (ils suivent l'historique, `HGG_PTS.show` ne fait que les afficher) : flashcards (`hgg-srs-log`, `hgg-srs`), page blanche (`hgg-pb`), khôlles (`hgg-kholles`), séries Placer terminées (`hgg-placer`).
- `hgg-xp` : les points des séances et des quiz d'avant le registre, toujours comptés (« Séances et quiz (avant le barème actuel) »).
- Classement : chaque compte publie dans `classement` son total (`xp`), son grade (`g`), ses points de la semaine (`w`) et la semaine concernée (`wk`, le lundi) — à la connexion, 20 s après un gain, et à l'ouverture du tableau de bord.

### Grades
Un grade ne dépend **que des points** (depuis le 24/12/2026 : avant, il demandait aussi une part du programme maîtrisée, calculée seulement quand on ouvrait le tableau de bord, et les titres semblaient faux). La part du programme maîtrisée (`hgg-maitrise`) reste affichée comme information.

| Grade | Points |
|---|---|
| Apprenti géopolitologue | 0 |
| Lecteur de cartes | 1 000 |
| Stagiaire au Quai d'Orsay | 3 000 |
| Analyste | 6 000 |
| Attaché d'ambassade | 12 000 |
| Conseiller diplomatique | 20 000 |
| Consul | 32 000 |
| Premier conseiller | 50 000 |
| Ambassadeur | 75 000 |
| Négociateur de traités | 110 000 |
| Commissaire européen | 160 000 |
| Ministre des Affaires étrangères | 230 000 |
| Secrétaire général de l'ONU | 320 000 |

## Agenda : plusieurs .ics
On peut importer plusieurs fichiers .ics (Pronote, colloscope, Apple…) ; chacun est gardé à part (✕ pour le retirer) et les échéances sont fusionnées.

## Taille du texte, défilement, flèche retour
- Le zoom de la taille du texte ne s'applique qu'une fois par branche (il se multipliait sur les blocs imbriqués).
- Plus de défilement horizontal (html en overflow-x:clip).
- Les défilements commandés par le site (retour à une position, haut de page) sont immédiats : la page ne « rebondit » plus.
- La flèche retour se range devant le titre de la page ; sur les fiches, elle reste sous la barre sans sautiller. Avec la barre en verre, elle est dans la barre.

## Accueil : cours, grade, raccourcis, logo
- **Flèche ⌄** en bas du haut de page : invite à descendre (elle disparaît dès qu'on fait défiler). Le panneau « Mes cours » a été retiré (jugé inutile).
- **Espace révision** (bouton « Choisir un exercice ») placé AU-DESSUS des 3 raccourcis.
- **Carte de grade** : médaille, points, rang au classement → ouvre la progression.
- **⚡ Tes exercices** : seulement les 3 exercices les plus utilisés (compteur `hgg-usage`) ; « Mes erreurs » remplace le 3e s'il y a des erreurs à revoir. Tout le reste est dans l'espace révision (exprès, pour ne pas surcharger).
- **Texte de présentation** visible partout, téléphone compris (les chiffres restent masqués sur téléphone).
- **Logo** : `outils/assets/logo.svg` (coins arrondis) et `icone.svg` (plein cadre, pour les icônes d'app) : 3 couleurs maximum (fond #1B1B19, or #F2C94C, blanc), sans dégradé : globe en 3 traits épais + missile, lisible même en 16 px. Après modification, régénérer `icone-180/192/512.png`.
- **Crédit** : « Site conçu par Matéo » dans le pied de l'accueil et la petite ligne de crédit de toutes les pages (nav.js).

## Accueil « bento » (remplace les 3 colonnes)
- **Ordinateur** : en-tête centré (logo, titre, texte, grande recherche arrondie, chiffres) → « Aujourd'hui » en tuiles de tailles différentes (Défi du jour | Espace révision ; Reprendre | 3 exercices ; bandeau du grade) → Avancement du programme | Calendrier côte à côte → flèche « Le programme ↓ ».
- **Téléphone** : pas de présentation. Ordre : Défi du jour → Dictionnaire de poche → Espace révision → Reprendre → 3 exercices → grade → calendrier → avancement.
- **Logo** (remplace la version au missile) : globe centré sur l'Europe et l'Afrique, continents en or + trajectoire de missile blanche ; 3 couleurs (#1B1B19, #F2C94C, blanc).

### Mise à jour de l'accueil (ordinateur)
- En-tête : **gros logo à gauche**, gros titre, courte explication et recherche en dessous (les chiffres clés sont retirés).
- Puis **Espace révision (grand) + Défi du jour (plus petit)** ; puis **calendrier (jours avant le concours) + avancement des chapitres** ; puis Reprendre, 3 exercices et grade.
- Le téléphone ne change pas.
- Logo : version globe affinée (graticule discret, Europe, Grande-Bretagne, Madagascar, Arabie). Variante « chrono + fusée » prête dans `outils/assets/logo-chrono.svg` (pour l'utiliser : la copier sur `logo.svg`, refaire `icone.svg` sans `rx` et les PNG).

### Choix final (accueil)
- **Logo retenu (sobre) : « 2′ »** — le 2 en Source Serif (police des titres du site) + le signe prime des minutes, or sur fond sombre. Variantes prêtes : `logo-cercle.svg` (2′ dans un cercle fin) et `logo-inverse.svg` (sombre sur or).
- **Calendrier** : vue « une case par semaine » partout (`const WEEKS = () => true` dans accueil.html ; mettre false pour revenir à la vue jour par jour sur grand écran).
- **Largeur** : l'accueil occupe toute la largeur de l'écran (jusqu'à 1880 px), pensé pour un écran de Mac.
- **Ordinateur** : bandeau fin Espace révision + Défi du jour, puis **3 colonnes** : calendrier (semaines) | avancement du programme | Reprendre + 3 exercices + grade. Sous 1100 px : 2 colonnes, la 3e passe dessous.
- **Mode jour / mode nuit** : en mode jour le logo passe en version or (`logo-inverse.svg`, classe `.lg-l`), en mode nuit version sombre (`logo.svg`, classe `.lg-d`) — barre du haut, accueil et pied de page.

## Planning des DS de la classe (1ECG 2026-2027)
- Fichier `outils/assets/ds.js` (inclus dans toutes les pages) : `HGG_DS.hgg` = DS d'HGG-ESH (3 oct., 5 déc., 16 janv., 27 mars) + concours blanc (18-21 mai) ; `HGG_DS.autres` = les autres DS (pour information).
- **Plan / Centre de contrôle** : « Calendrier DS 1ECG » est ajouté d'office comme source d'agenda ; le prochain DS d'HGG devient automatiquement l'échéance du plan (sauf plan réglé à la main). Retirable avec ✕ (mémorisé dans `hgg-ds-off`).
- **Accueil** : bandeau « 📝 Prochain DS d'HGG : … · demain / dans N jours » et semaines de DS cerclées d'or dans le calendrier.
- Le **colloscope** reste personnel : chacun importe son .ics.
- Pour l'année suivante : remplacer les dates dans `ds.js`.

## Barre de recherche intelligente
- `HGG_FUZZY` (dans `assets/recherche.js`) : recherche tolérante aux fautes de frappe (distance d'édition : 1 faute tolérée pour 4-5 lettres, 2 au-delà, inversions de lettres, mot en cours de frappe).
- **Accueil** : suggestions pendant la frappe (termes du lexique → lien direct vers le passage du cours), « Tu voulais dire… » si seulement des termes approchés, dernière ligne « Chercher sur Google ». Flèches ↑↓ + Entrée pour choisir. Entrée sans aucun résultat → Google s'ouvre directement dans un nouvel onglet.
- **Encyclopédie** : aucune entrée exacte → « Tu voulais dire… » avec les termes proches ; vraiment rien → lien Google, et Entrée lance Google.
- Les termes sont injectés à la compilation (`{{TERMES}}` dans accueil.html).
- **Haut de page plein écran (ordinateur)** : le bloc du haut fait au moins la hauteur de l'écran ; le Module 1 n'apparaît qu'en descendant (flèche « Le programme » collée en bas).

## Programme du jour : coché seulement quand l'exercice est fini
- Avant : frise / page blanche / Placer / 2 minutes se cochaient dès qu'on ouvrait la page.
- Maintenant : `HGG_PLAN_DONE(k)` (dans `assets/rang.js`) est appelé à la FIN de l'exercice : frise → bouton Vérifier (frises.html), page blanche → correction (exercices.html), Placer → fin de série (placer.html), 2 minutes → fin du sprint (exercices.html). Flashcards et défi du jour : inchangés (déjà automatiques).
- La page Progression se remet à jour quand on y revient avec « Précédent ».

## Icônes (Safari, écran d'accueil) et affichage téléphone
- Boutons qui mènent aux réglages (••• de l'accueil, roue dentée, « Réglages » du menu) : ronds, en « liquid glass ».
- Appli de l'écran d'accueil (iPhone) : la page monte derrière l'heure et l'encoche (`apple-mobile-web-app-status-bar-style: black-translucent`) , sans bande de couleur par-dessus. L'iPhone écrit alors l'heure en blanc : elle se voit peu sur les zones claires.
- Icônes déclarées avec `?v=ICON_V` (empreinte de `icone-180.png` + `logo.svg`, calculée par build.mjs) : quand le logo change, Safari, l'écran d'accueil et le manifeste reprennent la nouvelle image au lieu de l'ancienne en cache. Favicons PNG 32 et 64 px (`icone-32.png`, `icone-64.png`, faits depuis `logo.svg`) en plus du SVG.
- Outils de révision sur téléphone : le quiz d'abord, puis « Choisir un autre quiz », les flashcards et la séance, l'un sous l'autre.
- Crédit « site conçu par Matéo… » : sur téléphone, en bas de page au lieu d'être collé par-dessus le contenu.

## Questions plus exigeantes (citations pièges, chiffres datés)
- `essentiel.json`, citations : champ facultatif **`pieges`** = 3 fausses réponses très proches (citation légèrement modifiée : mots inversés ou remplacés ; ou auteurs plausibles de la même époque). Utilisé par le quiz et le défi/les exercices à la place des réponses d'autres cartes (qui étaient trop faciles à éliminer car attribuées à quelqu'un d'autre). Les 15 citations actuelles en ont.
- Dans les propositions, une citation est affichée sans son commentaire entre parenthèses ou après un tiret (ex. « (1919) – théorie de 1904 ») pour ne pas trahir la bonne réponse.
- Chiffres : chaque question doit dire QUAND (année ou période) ; 5 questions complétées (or mondial de l'Europe en 1913, etc.). Dans le quiz, les questions de chiffres et de dates affichent toujours le chapitre et l'article, à tous les niveaux.

## Questions de cours (notées sur 20)

Outils de révision → **Questions de cours** (ou `exercices.html#questions-de-cours`), et dans chaque contrôle de la séance d'apprentissage.

- **De vraies questions de synthèse**, comme en khôlle : « Pourquoi la Seconde Guerre mondiale accélère-t-elle la décolonisation ? », « Le monde de la Guerre froide est-il vraiment bipolaire ? », « Qu'est-ce que la vision rostovienne du développement, et quelles critiques lui oppose-t-on ? »… 63 questions sur les 6 chapitres, écrites dans `questions-de-cours.txt` avec leur **barème** : 3 à 5 éléments attendus par question, et les articles du cours qui y répondent.
- **80 questions** : les 6 chapitres du thème 1, le chapitre 1 du thème 2 (années 1990) et les 3 cours d'éco. Dans `questions-de-cours.txt`, `== 6` ouvre le chapitre 6 du thème 1 et `== M1-T3-C1` n'importe quelle autre fiche.
- Choisis tes chapitres et 3, 5 ou 10 questions. Réponds en quelques phrases (Ctrl+Entrée pour corriger), ou « Je sèche » pour voir directement ce qu'il fallait dire.
- **La correction** : une note sur 20 et une mention, puis chaque élément du barème marqué ✓ (acquis), ≈ (en partie) ou ✗ (manquant), ta réponse, et les liens « Relire dans le cours ». Si tu pars relire un article, la série reprend où tu en étais.
- **Correction par l'IA** (quand elle est branchée) : Gemini lit ta réponse comme un prof, d'après le barème et les articles du cours. Il comprend une idée formulée autrement, commente chaque élément, relève les erreurs (« Bandung, c'est 1955, pas 1956 »), signale ce qui est bien vu en plus, et donne un conseil. Ta réponse et la question sont alors envoyées à Gemini (Google), par le projet Firebase du site.
- **Sans IA** (pas encore branchée, hors ligne, ou quota du jour épuisé) : le site corrige seul d'après les mots-clés du barème, avec le correcteur commun à la page blanche (`CORR` dans `outils/gabarits/exercices.html`) :
  - il comprend les **synonymes et les pays avec leurs adjectifs** (USA = États-Unis = Américains, Pologne = polonais, URSS = Union soviétique…), une faute de frappe dans les mots longs ;
  - les mots déjà dans la question ne rapportent rien (recopier la question = 0) ; un élément dont tout est dans la question ne compte pas (rond gris « ? ») ;
  - une **année à un an près** compte à moitié et s'affiche dans « À corriger » (« Tu as écrit 1898 : le cours dit 1899 ») ; une année loin de toutes celles du sujet s'affiche dans « Dates à vérifier », sans retirer de points ;
  - dans chaque élément attendu, **en vert** les mots-clés que tu as dits, **en jaune** à moitié, **soulignés en rouge** ceux qui manquaient ; ta réponse s'affiche **corrigée et surlignée** ; un ou deux **conseils** (dates à retenir, développer, relier les idées) ;
  - touche le rond d'un élément pour le rectifier (✗ → ✓ → ≈ → ✗) : la note se recalcule.
- **Les questions reviennent (répétition espacée)** : la dernière note de chaque question est gardée (et synchronisée avec ton compte), avec le nombre de réussites d'affilée (12/20 et plus). Une question ratée revient dès le lendemain ; une question réussie revient au bout de 3 jours, puis 7, 15 et 30 jours à chaque nouvelle réussite. Les jamais faites passent en premier.
- **Refaire les questions ratées** : en fin de série, un bouton relance tout de suite les questions notées sous 12/20, après avoir lu leur correction.

### Brancher l'IA (une fois, dans la console Firebase du projet hgg-cb0c6)

Firebase exige App Check pour l'IA : sans lui, les requêtes sont refusées.

1. **AI Logic** (menu de gauche, rubrique IA) → « Commencer » → choisir **API Gemini Developer** (gratuite, sans carte bancaire) → activer.
2. **App Check** → onglet Applications → l'application web → **reCAPTCHA Enterprise** : créer la clé (Google Cloud → Sécurité → reCAPTCHA → Créer une clé : type « Site Web », domaine `hgg2min.github.io`, sans case à cocher), coller son identifiant, enregistrer. Puis App Check → API → Firebase AI Logic → **Appliquer**.
3. Mettre l'identifiant de la clé (une valeur publique) dans `RECAPTCHA`, en bas de `outils/assets/sync.js`, puis republier. L'exercice affiche alors « ✨ Correction par l'IA ».

Le site essaie les modèles Gemini « flash » dans l'ordre (`AI_MODELS`, même fichier) et garde le premier qui répond ; si le quota gratuit du jour est atteint, il passe au suivant, puis à la correction par barème.
