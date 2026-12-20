# Musculation – Exercices et guide

Site statique d'entraînement en musculation (force et hypertrophie) avec barre olympique, haltères, cage à squat, banc réglable, barre de traction, support à dips, élastiques et roue abdominale. Bibliothèque d'exercices (noms en français et en anglais), échelles de progression et guide d'entraînement appuyé sur des sources (ACSM, méta-analyses, programmes reconnus).

Même architecture que [calithenics-workout](https://github.com/FrankyBBoy/calithenics-workout) : publié avec GitHub Pages depuis la branche `main`, sans étape de build, utilisable hors ligne.

## État

1. **Base, bibliothèque et guide** : fait (onglets Exercices et Guide).
2. **Programme et progression** : fait. Générateur de semaine (2 à 5 séances, 45 min à 1 h 15), onglet Programme avec minuteur et séries d'approche, onglet Progression (kg ou lb, 1RM, repères de force, disques à mettre sur la barre).
3. **Journal des charges** : fait. Saisie des séries dans chaque fiche du programme, prochaine charge proposée, historique avec 1RM estimé, export et import d'un fichier.

## Structure

```
index.html            page unique (en-tête, onglets, conteneurs)
manifest.webmanifest  installation sur l'écran d'accueil
sw.js                 service worker : fonctionne hors ligne
icons/                icônes de l'app
css/styles.css        styles et thèmes clair / sombre
data/
  exercises.json      catégories + tous les exercices
  generator.json      règles du générateur de programme
  standards.json      repères de force (multiples du poids de corps)
  guide.json          contenu de l'onglet Guide
  progressions.json   familles et échelles de progression
js/
  main.js             démarrage et onglets
  data.js             chargement des données, noms affichés
  card.js             contenu d'une fiche d'exercice
  profiles.js         tableau par objectif (mixte / force / hypertrophie) selon le rôle
  tree.js             onglet Exercices : arbre, recherche, fiches
  progress.js         échelles de progression dans les fiches
  storage.js          données du navigateur (localStorage)
  guide.js            onglet Guide
  plan.js             onglet Programme : réglages, semaine, séance du jour
  generator.js        génération du programme, remplacement, durée, volume
  timer.js            minuteur de repos
  tools.js            onglet Progression : réglages, 1RM, repères, disques
  units.js            kg / lb, arrondis, disques, séries d'approche
  journal.js          journal des charges : saisie, prochaine charge, historique, export / import
```

## Ajouter ou modifier un exercice

Ajoute un objet dans `data/exercises.json` :

```json
{"id":"Squat arrière","category":"Squat","name":"Squat arrière","nameEn":"Back squat","level":2,"role":"principal","pattern":"squat","muscles":["quadriceps","fessiers"],"equipment":["barre","cage"],"prescription":"3–5 × 3–6 reps","description":"…","safety":"…","video":"back squat technique"}
```

- `id` : identifiant stable, utilisé par les progressions et les données sauvegardées. Ne le renomme pas : change plutôt `name`.
- `category` : une des valeurs de `categories`.
- `level` : 1 débutant, 2 intermédiaire, 3 avancé.
- `role` : `principal`, `secondaire` ou `accessoire`. Il choisit le tableau « par objectif » de la fiche.
- `pattern` : famille de mouvement (`squat`, `charniere`, `unilateral`, `pousseeH`, `pousseeV`, `tirageH`, `tirageV`, `isolation`, `gainage`, `mollets`), pour le futur générateur.
- `equipment` : `barre`, `halteres`, `banc`, `cage`, `traction`, `dips`, `elastique`, `roue` (liste vide = aucun matériel).
- `safety` : consigne de sécurité affichée dans la fiche (facultatif).
- `video` : requête de recherche YouTube (« tutorial » est ajouté automatiquement).

Les exercices d'échauffement, de mobilité, de santé des épaules et d'étirements n'ont ni `role` ni `pattern`.

## Progressions

`data/progressions.json` range les exercices en chaînes, de la plus facile à la plus difficile. Chaque étape est un `id` d'exercice, ou `{"main": id, "alts": [ids]}` quand plusieurs variantes ont le même niveau. Une famille peut aussi lister des `categories` : leurs exercices hors progression s'y affichent (par exemple Bras & épaules, qui n'a pas de chaîne).

## Tester en local

```sh
python3 -m http.server 8000
```

puis ouvre http://localhost:8000.

## Générateur de programme

`data/generator.json` décrit les répartitions (`splits`, par nombre de séances), les types de jour (`dayTypes`) et leurs places. Une place s'écrit `RÔLE:clé` : `P` principal, `S` secondaire, `A` accessoire ; la clé est une famille de mouvement (`squat`, `charniere`…) ou une catégorie précédée de `@` (`@Biceps`). Plusieurs choix se séparent par `|`.

Règles : au plus un mouvement de charnière lourd par séance (`heavyHinge`), pas de doublon dans une séance, on évite de répéter un exercice dans la semaine, les mouvements de base à la barre (`canonical`) en premier pour un débutant. La séance est ensuite ajustée à la durée choisie (moins d'accessoires, puis une série de moins).

## Données du navigateur

Tout reste dans `localStorage` :

- `muscu_progression` : variante retenue par progression, `{ idDeChaîne: idExercice }`.
- `muscu_profil` : unité, poids de corps, sexe pour les repères, réglages du programme, maximums saisis.
- `muscu_programme` : programme de la semaine (format décrit dans `js/generator.js`).
- `muscu_fait` : cases cochées par jour.
- `muscu_charges` : charge de travail des mouvements principaux, `{ id: { v, u } }`.
- `muscu_journal` : séries notées, `{ id: [ { d: "AAAA-MM-JJ", u: "kg", s: [ { w, r } ] } ] }`, une entrée par jour et par exercice.

## Prochaine charge proposée

Calculée dans `js/journal.js` à partir de la dernière séance notée :

- **Principal, niveau Débutant (progression linéaire)** : toutes les séries réussies → + 2,5 kg (5 lb) au haut du corps, + 5 kg (10 lb) au squat et au soulevé de terre. Trois séances de suite sans réussir la même charge → recul de 10 %.
- **Autres cas (double progression)** : toutes les séries au haut de la fourchette → + le plus petit pas ; sinon même charge et une rep de plus.

L'onglet Progression exporte et importe toutes les données `muscu_*` dans un fichier JSON (le journal importé est fusionné, le reste est remplacé).

## Mode hors ligne

`sw.js` garde une copie des fichiers du site. En ligne, la version la plus récente est toujours chargée ; hors ligne, la dernière copie est utilisée. Si tu ajoutes un fichier JS ou JSON, ajoute-le à la liste `CORE` de `sw.js`.
