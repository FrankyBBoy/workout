// Point d'entrée : charge les données puis branche les onglets.
import { loadData } from "./data.js";
import { renderGuide } from "./guide.js";
import { initPlan, renderPlan, hasProgram } from "./plan.js";
import { initTools, renderTools } from "./tools.js";
import { initLadderUI } from "./progress.js";
import { initTree, renderTree } from "./tree.js";

// Onglets dans l'ordre d'affichage, avec leur panneau.
const TABS = ["t1", "t2", "t3", "t4"];
const PANELS = ["arbre", "plan", "outils", "guide"];
// Adresse de chaque onglet : le bouton Retour fonctionne.
const HASHES = ["exercices", "programme", "progression", "guide"];
const scrollPos = [0, 0, 0, 0];
let current = 1;

function tabFromHash() {
  const i = HASHES.indexOf(location.hash.replace("#", ""));
  return i >= 0 ? i + 1 : 1;
}

/** Change d'onglet en passant par l'adresse, pour créer une entrée d'historique. */
function go(n) {
  const h = "#" + HASHES[n - 1];
  if (location.hash === h || (n === 1 && !location.hash)) tab(n);
  else location.hash = h;
}

function tab(n) {
  if (n !== current) scrollPos[current - 1] = window.scrollY;
  TABS.forEach((id, i) => {
    const el = document.getElementById(id);
    const on = n === i + 1;
    el.className = "tab" + (on ? " on" : "");
    el.setAttribute("aria-selected", String(on));
    el.tabIndex = on ? 0 : -1;
  });
  document.getElementById("bar").hidden = n !== 1;
  PANELS.forEach((id, i) => { document.getElementById(id).hidden = n !== i + 1; });
  const name = HASHES[n - 1];
  if (name === "exercices") renderTree();
  if (name === "programme") { hasProgram(); renderPlan(); }
  if (name === "progression") renderTools();
  if (name === "guide") renderGuide();
  // Retrouve la position de défilement de l'onglet au retour.
  if (n !== current) window.scrollTo(0, scrollPos[n - 1]);
  current = n;
}

/** Flèches gauche/droite, Début et Fin pour passer d'un onglet à l'autre (motif ARIA « tabs »). */
function onTabKey(ev) {
  const i = TABS.indexOf(ev.target.id);
  if (i < 0) return;
  let j = null;
  if (ev.key === "ArrowRight") j = (i + 1) % TABS.length;
  else if (ev.key === "ArrowLeft") j = (i - 1 + TABS.length) % TABS.length;
  else if (ev.key === "Home") j = 0;
  else if (ev.key === "End") j = TABS.length - 1;
  if (j === null) return;
  ev.preventDefault();
  go(j + 1);
  document.getElementById(TABS[j]).focus();
}

async function start() {
  try {
    await loadData();
  } catch (err) {
    document.getElementById("arbre").innerHTML = '<p class="empty">Impossible de charger les exercices. Recharge la page.</p>';
    console.error(err);
    return;
  }
  initLadderUI();
  initPlan();
  initTools();
  initTree();
  TABS.forEach((id, i) => { document.getElementById(id).onclick = () => go(i + 1); });
  window.addEventListener("hashchange", () => {
    // Ignore les autres ancres (ex. « Aller au contenu »), sauf l'adresse vide (= Exercices).
    const h = location.hash.replace("#", "");
    if (h === "" || HASHES.indexOf(h) >= 0) tab(tabFromHash());
  });
  tab(tabFromHash());
  document.querySelector(".tabs").addEventListener("keydown", onTabKey);
}

start();
