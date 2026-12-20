// Chargement des fichiers de données et accès aux exercices.
import { esc } from "./util.js";

export const LEVELS = ["", "Débutant", "Intermédiaire", "Avancé"];

/** Données chargées au démarrage (voir loadData). */
export const data = {
  categories: [],   // ordre d'affichage des catégories
  exercises: [],    // liste des exercices, triée par catégorie
  generator: null,  // règles du générateur de programme
  standards: null,  // repères de force (onglet Progression)
  guide: null,      // contenu de l'onglet Guide
  progressions: [], // chaînes de progression (voir progress.js)
  families: [],     // familles de l'arbre de compétences (voir tree.js)
};

const byId = new Map();

async function getJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(path + " : " + res.status);
  return res.json();
}

export async function loadData() {
  const [ex, gen, std, guide, prog] = await Promise.all([
    getJSON("data/exercises.json"),
    getJSON("data/generator.json"),
    getJSON("data/standards.json"),
    getJSON("data/guide.json"),
    getJSON("data/progressions.json"),
  ]);
  data.categories = ex.categories;
  // Tri stable par catégorie : l'ordre du fichier est conservé dans chaque catégorie.
  data.exercises = ex.exercises
    .slice()
    .sort((a, b) => data.categories.indexOf(a.category) - data.categories.indexOf(b.category));
  data.exercises.forEach((e) => byId.set(e.id, e));
  data.generator = gen;
  data.standards = std;
  data.guide = guide;
  data.progressions = prog.chains;
  data.families = prog.families || [];
}

/** Exercice par identifiant (le nom français d'origine, gardé stable pour les données sauvegardées). */
export function byName(id) {
  return byId.get(id) || null;
}

/** Nom affiché en texte : « Nom français / English name ». */
export function displayName(id) {
  const e = byId.get(id);
  if (!e) return id;
  return e.nameEn ? e.name + " / " + e.nameEn : e.name;
}

/** Nom affiché en HTML : nom français, puis nom anglais en petit. */
export function nameHTML(id) {
  const e = byId.get(id);
  if (!e) return esc(id);
  return esc(e.name) + (e.nameEn ? '<small lang="en">' + esc(e.nameEn) + "</small>" : "");
}
