// Fiche d'exercice : contenu affiché dans le panneau de l'onglet Exercices.
import { esc, videoUrl } from "./util.js";
import { LEVELS, nameHTML } from "./data.js";
import { profileHTML, ROLES } from "./profiles.js";
import { ladderHTML } from "./progress.js";

export const EQUIPMENT = {
  barre: "barre olympique", halteres: "haltères", banc: "banc", cage: "cage", traction: "barre de traction",
  dips: "support à dips", elastique: "élastique", roue: "roue abdominale",
};

/** Lignes d'information : rôle, muscles, matériel. */
function infoHTML(e) {
  const rows = [];
  if (ROLES[e.role]) rows.push(["Rôle", ROLES[e.role]]);
  if (e.muscles && e.muscles.length) rows.push(["Muscles", e.muscles.join(", ")]);
  if (e.equipment) rows.push(["Matériel", e.equipment.length ? e.equipment.map((x) => EQUIPMENT[x] || x).join(", ") : "aucun"]);
  if (!rows.length) return "";
  return '<dl class="ex-info">' + rows.map((r) => "<div><dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd></div>").join("") + "</dl>";
}

/**
 * Corps de la fiche : exécution, sécurité, séries suggérées, tableau par objectif, vidéo.
 * @param middle HTML inséré avant le bouton vidéo (ex. échelle de progression).
 */
export function ficheBodyHTML(e, middle = "") {
  const safety = e.safety ? '<p class="safety"><b>Sécurité :</b> ' + esc(e.safety) + "</p>" : "";
  const rx = e.prescription ? '<p class="rx"><b>Suggestion :</b> ' + esc(e.prescription) + "</p>" : "";
  return infoHTML(e) + "<p>" + esc(e.description) + "</p>" + safety + rx + profileHTML(e) + middle +
    '<a class="vid" href="' + videoUrl(e.video) + '" target="_blank" rel="noopener"><span aria-hidden="true">▶ </span>Voir une vidéo<span class="sr-only"> (YouTube, nouvel onglet)</span></a>';
}

/** Fiche repliable (pour la future page de programme). */
export function exerciseCard(e, extra = "") {
  return '<details data-ex="' + esc(e.id) + '"><summary><span>' + nameHTML(e.id) + '</span><span class="lvl l' + e.level + '">' + LEVELS[e.level] +
    '</span></summary><div class="body">' + ficheBodyHTML(e, ladderHTML(e, false)) + extra + "</div></details>";
}
