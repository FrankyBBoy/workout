// Tableau « par objectif » affiché dans les fiches d'exercices.
// Les valeurs dépendent du rôle de l'exercice (principal, secondaire, accessoire) : voir le Guide.

// [objectif, séries × reps, reps en réserve (RIR), repos]
const PROFILES = {
  principal: [["Mixte", "3–5 × 3–6", "1–3", "2–4 min"], ["Force", "3–5 × 1–5", "2–3", "3–5 min"], ["Hypertrophie", "3–4 × 6–10", "1–2", "2–3 min"]],
  secondaire: [["Mixte", "3–4 × 6–10", "1–2", "2 min"], ["Force", "3–4 × 4–6", "2", "2–3 min"], ["Hypertrophie", "3–4 × 8–12", "1–2", "90 s–2 min"]],
  accessoire: [["Mixte", "2–3 × 8–15", "0–2", "60–90 s"], ["Force", "2–3 × 6–10", "1–2", "90 s"], ["Hypertrophie", "2–4 × 10–20", "0–2", "60–90 s"]],
};

export const ROLES = { principal: "Principal", secondaire: "Secondaire", accessoire: "Accessoire" };

/** HTML du tableau par objectif, ou "" (échauffement, gainage en secondes, etc.). */
export function profileHTML(e) {
  const rows = PROFILES[e.role];
  if (!rows || e.pattern === "gainage") return "";
  let unit = ((e.prescription || "").match(/par (jambe|côté|bras)/) || [""])[0];
  unit = unit ? " " + unit : "";
  const body = rows
    .map((x) => "<tr><td>" + x[0] + "</td><td>" + x[1] + unit + "</td><td>" + x[2] + "</td><td>" + x[3] + "</td></tr>")
    .join("");
  return '<div class="tw"><table class="prof"><tr><th scope="col">Objectif</th><th scope="col">Séries × reps</th><th scope="col">RIR</th><th scope="col">Repos</th></tr>' +
    body + '</table></div><p class="muted">RIR = reps en réserve. Quand tu fais le haut de la fourchette sur toutes les séries, monte la charge du plus petit pas possible.</p>';
}
