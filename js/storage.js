// Données gardées dans le navigateur (localStorage).

// Variante où tu es rendu dans chaque progression : { idDeChaîne: idExercice }.
const MINE_KEY = "muscu_progression";

export function loadMine() {
  try { return JSON.parse(localStorage.getItem(MINE_KEY) || "{}") || {}; } catch (x) { return {}; }
}

/** Retient (ou oublie, si id est vide) la variante d'une chaîne. */
export function saveMine(chainId, id) {
  const m = loadMine();
  if (id) m[chainId] = id; else delete m[chainId];
  try { localStorage.setItem(MINE_KEY, JSON.stringify(m)); } catch (x) { /* navigation privée */ }
}

// Réglages : unité, poids de corps, sexe (repères de force), réglages du programme.
const PROFILE_KEY = "muscu_profil";

export function loadProfile() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}") || {}; } catch (x) { return {}; }
}

export function saveProfile(patch) {
  const p = Object.assign(loadProfile(), patch);
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (x) { /* navigation privée */ }
  return p;
}

// Programme de la semaine (voir generator.js pour le format).
const PROGRAM_KEY = "muscu_programme";

export function loadProgram() {
  try { return JSON.parse(localStorage.getItem(PROGRAM_KEY) || "null"); } catch (x) { return null; }
}

export function saveProgram(p) {
  try { localStorage.setItem(PROGRAM_KEY, JSON.stringify(p)); return true; } catch (x) { return false; }
}

// Cases cochées par jour du programme : { cléDuJour: [index] }.
const DONE_KEY = "muscu_fait";

export function loadDone() {
  try { return JSON.parse(localStorage.getItem(DONE_KEY) || "{}") || {}; } catch (x) { return {}; }
}

export function saveDone(d) {
  try { localStorage.setItem(DONE_KEY, JSON.stringify(d)); } catch (x) { /* navigation privée */ }
}

// Charge de travail des mouvements principaux : { idExercice: { v: valeur, u: "kg" | "lb" } }.
const LOADS_KEY = "muscu_charges";

export function loadLoads() {
  try { return JSON.parse(localStorage.getItem(LOADS_KEY) || "{}") || {}; } catch (x) { return {}; }
}

export function saveLoad(id, v, u) {
  const l = loadLoads();
  if (v > 0) l[id] = { v, u }; else delete l[id];
  try { localStorage.setItem(LOADS_KEY, JSON.stringify(l)); } catch (x) { /* navigation privée */ }
}
