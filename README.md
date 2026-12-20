# Musculation – Exercices et guide

Site statique d'entraînement en musculation (force et hypertrophie) avec barre olympique, haltères, cage à squat, banc réglable, barre de traction, support à dips, élastiques et roue abdominale. Bibliothèque d'exercices (noms en français et en anglais), échelles de progression et guide d'entraînement appuyé sur des sources (ACSM, méta-analyses, programmes reconnus).

Même architecture que [calithenics-workout](https://github.com/FrankyBBoy/calithenics-workout) : publié avec GitHub Pages depuis la branche `main`, sans étape de build, utilisable hors ligne.

## État

1. **Base, bibliothèque et guide** : fait (onglets Exercices et Guide).
2. **Programme et progression** : générateur de semaine (2 à 5 séances, environ 1 h), onglet Mon programme avec minuteur, onglet Progression (repères de force, calculatrice de 1RM, disques à mettre sur la barre).
3. **Journal des charges** : saisie des séries, prochaine charge proposée, historique, export et import.

## Structure

```
index.html            page unique (en-tête, onglets, conteneurs)
manifest.webmanifest  installation sur l'écran d'accueil
sw.js                 service worker : fonctionne hors ligne
icons/                icônes de l'app
css/styles.css        styles et thèmes clair / sombre
data/
  exercises.json      catégories + tous les exercices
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

## Données du navigateur

La variante retenue pour chaque progression (« ma variante ») est dans `localStorage`, clé `muscu_progression`, sous la forme `{ idDeChaîne: idExercice }`.

## Mode hors ligne

`sw.js` garde une copie des fichiers du site. En ligne, la version la plus récente est toujours chargée ; hors ligne, la dernière copie est utilisée. Si tu ajoutes un fichier JS ou JSON, ajoute-le à la liste `CORE` de `sw.js`.
