// Onglet « Guide » : rendu du contenu de data/guide.json.
import { data } from "./data.js";
import { chainsListHTML } from "./progress.js";

export function renderGuide() {
  const g = data.guide;
  let h = '<h2>Choisir selon l’objectif</h2><p class="muted">Touche un objectif pour voir les paramètres et pourquoi.</p>';
  g.objectives.forEach((o) => {
    h += "<details><summary><span>" + o.title + '</span></summary><div class="body">' +
      "<p><b>Séries :</b> " + o.sets + "</p><p><b>Reps / durée :</b> " + o.reps + "</p><p><b>Tempo :</b> " + o.tempo +
      "</p><p><b>Repos :</b> " + o.rest + '</p><p class="rx"><b>Pourquoi :</b> ' + o.why +
      "</p><p><b>Choisis-le si :</b> " + o.when + "</p></div></details>";
  });
  g.sections.forEach((s) => {
    h += "<h2>" + s.title + "</h2>" + s.items.map((d) =>
      "<details><summary><span>" + d.title + '</span></summary><div class="body">' + d.html + (d.chains ? chainsListHTML() : "") + "</div></details>").join("");
  });
  document.getElementById("guide").innerHTML = h;
}
