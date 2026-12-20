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
