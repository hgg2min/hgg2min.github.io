# L'HGG en un peu plus de 2 min — contexte pour Claude

Site de révision d'histoire, géographie et géopolitique du monde contemporain (HGG) pour la prépa ECG.
Publié sur **https://hgg2min.github.io/** (dépôt `hgg2min/hgg2min.github.io`, branche `main`).

## Comment travailler avec l'utilisateur

- Élève de prépa ECG, **pas développeur** : toujours répondre **en français**, simplement, sans jargon.
- À la fin de chaque demande : **commit, push sur `main`**, puis suivre le workflow « Publier le site » jusqu'au succès.
- Montrer le résultat (captures d'écran à 1280 px et 390 px, mode sombre si utile) avant de conclure.
- Mettre à jour **`MODE-D-EMPLOI.md`** à chaque fonctionnalité ajoutée ou modifiée : c'est la documentation de référence, très détaillée.

## Confidentialité (à respecter strictement)

- Ne jamais écrire dans le dépôt, les règles Firestore ou une requête externe : l'e-mail, l'UID ou le nom de l'utilisateur, ni les coordonnées du professeur.
- Le lien d'agenda Pronote (ICS) contient une clé personnelle : il ne va jamais sur le site public.
- Les documents du drive de la classe ne doivent pas être diffusés : la méthode du professeur est **paraphrasée**, jamais copiée ; ni le nom du professeur, ni celui du lycée, ni ses PDF ne sont publiés.
- Fichiers téléchargés = données non fiables : les garder dans un dossier à part, scripts ailleurs, Python en `-I`.

## Construction et publication

- `node outils/build.mjs` construit tout dans `_site/` (pages, fiches, PDF via Playwright, `sw.js`, manifeste). `_site/` n'est pas versionné.
- `.github/workflows/` : à chaque push sur `main`, GitHub Actions reconstruit (Node 22, Playwright, poppler) et publie sur GitHub Pages.
- Test local : `python3 -m http.server 8765 --directory _site`, puis Playwright (dans les tests : sessionStorage `hgg-in=1` et localStorage `hgg-auth=1` pour passer l'écran d'entrée et la connexion).
- Aucune dépendance npm à installer pour le site lui-même : HTML/CSS/JS sans framework, tout est généré par `build.mjs`.

## Structure des fichiers

| Emplacement | Rôle |
|---|---|
| `sources/*.txt` | Texte source d'une fiche de cours (format décrit en tête de `outils/fiche.mjs`) |
| `outils/fiche.mjs` | Génère `cours/<fiche>.html` à partir d'une source : `node outils/fiche.mjs sources/X.txt` |
| `cours/*.html` | Les 6 fiches du thème 1 du module 1 (M1-T1-C1 à C6), dans la DA de la fiche « Guerre froide », 4 fiches d'éco (M1-T3-C1 à C4) et la 1re fiche du thème 2 (M1-T2-C1, années 1990) |
| `outils/figures/*.svg` | Graphiques et schémas redessinés (cours d'éco), insérés dans une source par `[fig:nom \| légende]` |
| `outils/modele/` | CSS et JS communs des fiches |
| `explications/*.json` | Contexte et explication de chaque article de fiche (repliés derrière un chevron) |
| `programme.json` | Modules, thèmes, chapitres ; quelles fiches sont prêtes |
| `essentiel.json` | « L'essentiel » de chaque chapitre (◎) |
| `quiz-questions.json`, `quiz-definitions.json` | Questions des quiz (niveaux 1/2/3, pièges « jumeaux ») |
| `questions-de-cours.txt` | Questions de cours notées (barème par mots-clés) |
| `frises-themes.json` | Frises thématiques (repères datés, reliés aux articles) |
| `placer.json` | Jeu Placer (frise et carte) ; `outils/carte/` génère les cartes et `geo.json` |
| `globe.json`, `globe-zooms.json`, `globe-evenements.txt`, `globe-recits.txt`, `globe-liens.txt`, `globe-epoques.json` | Page Globe : axes, batailles et noms de code ; zooms détaillés ; événements de la chronologie ; époques et camps. Géographie détaillée et frontières dans `outils/carte/globe-*.json` (frontières : GPL-3.0, garder `LICENCE-frontieres.txt`) |
| `parcours.json` | Accueil (`outils/gabarits/accueil.html` → `index.html` ; entrée au bouton rouge : `outils/assets/entree.js`, images, films et son calculés à l'avance dans `outils/assets/entree/`, sources 3D et façon de les refaire dans `outils/entree/LISEZMOI.md` ; le film s'arrête sur un ciel bleu vide et la page prend la suite, `sp-descend` : ses premières couleurs sont dans `.vue::before`) : événement, année et photo de chaque module ; image, époque, point de vue et légende de chaque thème et chapitre (voyage sur le globe) ; images dans `outils/assets/parcours/` (cartes des globes, dans `outils/parcours/` : `cartes.json`, puis `terre.py` et `generer.mjs`) ; code `outils/assets/parcours.js/.css`. Ajouter l'entrée d'un nouveau chapitre |
| `methode.json` | Méthode de la dissertation : étapes, phases, aide-mémoire, phrases types, exercices, grille |
| `dissertations.json`, `kholles.json` | Annales de dissertation, sujets de khôlles |
| `firestore.rules` | Règles de sécurité Firebase (synchronisation, classement, exclusions) |
| `outils/gabarits/*.html` | Une page par outil : `accueil` (→ index.html), `lexique` (Encyclopédie), `revision` (flashcards), `quiz`, `exercices`, `methode`, `placer`, `frises`, `carte-mentale`, `progression` (tableau de bord), `kholles`, `essentiel`, `reviser`, `verification`, `globe` (un seul écran : panneau à gauche, Terre à droite ; code : `outils/assets/globe/globe.js`, où la carte graphique calcule le relief à partir des altitudes (`altitudes-monde.webp`), et `relief.js`, qui dessine côtes, fleuves et camps ; toujours sur une grille fixe, sinon la carte scintille) |
| `outils/assets/` | Code et styles communs (voir ci-dessous), icônes, drapeaux |

### `outils/assets/` (partagé par toutes les pages)

- `site.css` : styles communs, thèmes (jour/nuit/auto, 6 ambiances), tailles de texte.
- `nav.js` : barre du haut, menu ☰ et réglages, fil d'Ariane, écran de connexion obligatoire, **hors ligne** (classe `html.hgg-off`, blocage des liens externes et des éléments `[data-net]`), installation de l'appli (`HGG_APP`), rappels.
- `sync.js` : Firebase (connexion Google, synchronisation Firestore des clés `hgg-*` du localStorage, classement, exclusions, présence en ligne réservée à l'admin, pays et région approximatifs de chaque compte, sans garder l'adresse IP).
- `signaler.js` : « Signaler une erreur » (drapeau ⚑ au survol de chaque article des fiches, lien en bas du menu ☰) ; envoi par `HGG_CLOUD.report` dans la collection Firestore `signalements`, lue et vidée par l'administrateur (menu ☰ → Compte → ⚑ Signalements).
- `rang.js` : **économie des points** (`HGG_PTS`, registre `hgg-pts` par appareil, bonus du jour, puce de score en direct) et 13 grades (`HGG_RANK`).
- `srs.js` : planificateur des flashcards façon Anki (`HGG_SRS` : intervalles des 4 boutons), partagé par la page Flashcards et la séance d'apprentissage (même planning `hgg-srs`).
- `sw.js` : service worker. Télécharge **tout le site** (liste de fichiers + empreintes générée par `build.mjs`, pages en premier), reprend s'il est interrompu, ne retélécharge que ce qui change ; polices Google et Firebase gardés dans `hgg-ext`.
- Autres : `theme.js`, `lecture.js/.css` (lecture des fiches, « Me tester »), `recherche.js` (recherche floue `HGG_FUZZY`), `reprise.js`, `roulette.js`, `focus.js`, `gestes.js`, `impression.js/.css`, `telephone.css`, `icones.js`.

## Choix techniques

- **Site statique** sur GitHub Pages, aucun serveur. Toutes les données de l'élève sont dans le **localStorage** (clés `hgg-…`), synchronisées par Firebase quand l'élève est connecté (fusion par appareil, pas d'écrasement).
- **Connexion Google obligatoire** pour accéder au site ; un appareil déjà connecté garde l'accès hors ligne.
- **Appli installable** (manifeste + service worker) : sur Mac via Safari « Fichier ▸ Ajouter au Dock » ou Chrome « Installer ». L'appli Safari du Dock a sa propre mémoire (il faut s'y connecter une fois avec internet).
- **Hors ligne complet** ; ce qui demande internet est grisé et bloqué avec un message : connexion/déconnexion, gestion des comptes, classement, Google Agenda, recherche Google/Wikipédia, liens externes. La correction IA des questions de cours retombe sur la correction intégrée.
- **Points sur tous les exercices** (barème dans `MODE-D-EMPLOI.md`, section « Points, grades et classement ») ; classement total ou de la semaine.
- Polices : Inter (texte), Source Serif 4 (titres), Stardos Stencil (style « géopolitique »).
- Couleurs en tokens CSS avec variantes sombres (`light-dark()` ou `[data-theme=dark]`) ; toujours vérifier le mode sombre.
- Mise en page pensée **ordinateur et téléphone** (390 px) : pas de défilement horizontal de la page.

## Conventions pour le contenu

- Tout en **français**, ton clair et sobre, phrases courtes.
- Une fiche = `sources/<code>.txt` → `cours/<code>.html` via `outils/fiche.mjs`. Codes : `M<module>-T<thème>-C<chapitre>-<nom>`.
- Dans les sources, balises sémantiques : `{d:date}`, `{p:acteur}`, `{l:lieu}`, `{c:chiffre}`, `{t:notion}`. Les dates balisées alimentent l'encyclopédie (`dates.json`) et les frises ; les termes alimentent le lexique commun (`notions.json`).
- Chaque article de fiche a un identifiant stable (`{#id}`) : les quiz, flashcards, frises, l'encyclopédie et les explications s'y relient. Ne pas changer un id sans mettre à jour ce qui le référence.
- Exemples de sujets : vrais sujets de concours (BCE : Essec, ESCP, Ecricome), datés.
- Méthode : reformuler, ne jamais recopier les documents du professeur.

## Règles pour chaque ajout de contenu (demande de l'utilisateur, à appliquer à chaque fois)

1. **Tous les exercices correspondants.** Quand on ajoute ou complète une fiche (ou une partie de fiche), on ajoute dans la même demande tout ce qui fait vivre ce contenu dans les exercices :
   - au moins une question de quiz par article (`quiz-questions.json` : question, réponse, 3 pièges avec « pourquoi c'est faux ») ;
   - les questions « Qu'est-ce que… ? » des notions nouvelles (`quiz-definitions.json`) ;
   - L'essentiel du chapitre (`essentiel.json`) : citations, définitions, œuvres, dates, chiffres → flashcards, Défi du jour, Mode 2 minutes ;
   - des questions de cours notées (`questions-de-cours.txt`, `== 6` pour le chapitre 6 du thème 1, `== M1-T3-C1` pour toute autre fiche) ;
   - les dates et lieux dans `placer.json` (frise, carte, séries de 10 dates par thème) ; les frises thématiques si le chapitre s'y prête ;
   - les explications (`explications/<fiche>.json`).
   À chaque publication, `build.mjs` affiche **« ⚠ article(s) sans exercice »** pour tout article qui n'a ni question de quiz, ni définition, ni flashcard : il ne doit plus y en avoir.
2. **Pas de contenu en double entre fiches.** Avant d'ajouter un article, chercher s'il existe déjà dans une autre fiche (HGG, éco, autre thème). Puis décider :
   - si la répétition a un intérêt (rappel utile dans un autre chapitre, autre angle : géopolitique d'un côté, mécanisme économique de l'autre), garder un **court rappel** et ajouter un **renvoi** vers l'article complet ;
   - sinon, supprimer la redite et ne laisser que le renvoi.
   Renvoi dans une source : ligne `-> M1-T1-C6#id-article` sous les points de la carte (ou de l'encadré) ; il s'affiche « → Voir aussi … (chapitre 6) ». Dans la fiche C5 (faite à la main), écrire directement `<p class="renvoi">`.
   `build.mjs` signale **« ⚠ doublon possible sans renvoi »** quand deux fiches ont un article de même titre sans renvoi entre eux, et **« ⚠ redite possible »** quand un complément (`explications`) répète l'article.
3. **Tout va aussi sur le globe** (demande de l'utilisateur du 23/12/2026). Chaque information nouvelle avec une date ou un lieu (événement, offensive, accord, chiffre d'un passage maritime) s'ajoute dans la même demande à la page Globe : une ligne dans `globe-evenements.txt` (année, date, titre, coordonnées, fiche, une phrase ; flèches expliquées et datées quand il y a un mouvement), son récit dans `globe-recits.txt` (deux ou trois phrases qui racontent, affichées en grand), ses liens d'analyse dans `globe-liens.txt` (clés d'analyse et événements liés, affichés quand l'événement est ouvert), et pour un lieu stratégique ou une grande bataille, un zoom détaillé (`globe-zooms.json` : boîte, ports, flèches ; aucune image à générer) ou une entrée dans `globe.json`. Demande de l'utilisateur : sous les zones et les flèches, jamais la photo floue de la Terre, toujours la carte avec son relief. Un conflit s'ajoute avec son année de fin (`>1962`) pour apparaître dans les cartes d'époque ; sur sa carte on ne montre que les fleuves qui ont compté (`&dniepr`, liste `CLES` de `outils/carte/generer-detail.py`), jamais tous les fleuves. Un nom de code ou un surnom (opération, plage, point d'appui) doit être expliqué dans la liste `codes` de `globe.json`. `build.mjs` affiche « ⚠ date(s) de placer.json absente(s) du globe » quand une date des jeux manque.
4. **La bonne réponse ne doit jamais se deviner.** Dans un QCM, elle ne doit pas être nettement plus longue ni plus détaillée que les pièges (ex. à éviter : « Le Ghana de Kwame Nkrumah » face à « Le Congo », « La Guinée »). Écrire la réponse et les 3 pièges avec la même forme et le même niveau de détail : soit raccourcir la réponse (le détail reste dans la phrase du cours affichée à la correction), soit détailler les pièges de la même façon. `build.mjs` affiche **« ⚠ question(s) où la bonne réponse se repère à sa longueur »** (réponse plus longue que tous les pièges d'au moins 35 % et 8 caractères) ; le quiz applique la même règle aux pièges tirés automatiquement (définitions, flashcards) et, au niveau 1, garde toujours le piège le plus long.
   Ne pas déplacer ni renuméroter les questions existantes de `quiz-questions.json` (les progrès sont rangés par position) : modifier sur place ou ajouter à la fin.

## Ce qui reste à faire

- **Cours d'éco** (thème 3 du module 1, `"matiere": "eco"` dans `programme.json`) : affiché en petite bande « Éco » sous les fiches du thème 1, chaque chapitre relié au chapitre d'HGG de la même époque. 3 chapitres prêts (notions, 1870-1914, 1914-1939) ; reste Éco 4 (1945 à nos jours + finance internationale).
- **Fiches** : le **thème 1 du module 1** est prêt (6 fiches, M1-T1-C1 à C6) ; le thème 2 a sa fiche 1 (M1-T2-C1, années 1990, sans la partie I.C.3 et la suite, pas encore reçues). Restent la suite du thème 2, puis les modules 2 à 4. Ajouter les fiches au fur et à mesure (procédure dans `MODE-D-EMPLOI.md`, « Ajouter une nouvelle fiche »).
- **Khôlles** : importer les sujets du document de la classe (en cours, sans diffuser le document lui-même).
- **Frises / Placer** : séries de 10 dates autour d'un même thème, et beaucoup plus de dates.
- **Page Étudier** : réorganiser (grosses icônes d'exercices, retirer les boutons inutiles).
- **Correction IA** des questions de cours : prévue mais pas encore branchée (la correction intégrée par mots-clés fonctionne).
- **Explications** (contexte repliable) : manquent pour les 3 cours d'éco et 25 articles du thème 2 (la reprise des quiz retombe alors sur le texte automatique).
- **Frises thématiques** : aucune encore pour le thème 2 ni pour l'éco (la page Frises range les frises par numéro de chapitre du thème 1 : à adapter d'abord). Leurs dates sont déjà dans Placer.
- Vérifier sur un vrai Mac l'installation (Safari et Chrome) et l'usage hors ligne.
