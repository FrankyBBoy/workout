// Chaînes de progression : variantes d'un exercice, de la plus facile à la plus difficile.
// Les chaînes sont dans data/progressions.json et ne font que pointer vers les `id` d'exercices.
// Une étape est soit un id, soit { main, alts } : `alts` = variantes de même niveau.
import { esc } from "./util.js";
import { data, byName, LEVELS } from "./data.js";
import { loadMine, saveMine } from "./storage.js";

let index = null; // id -> [{ chain, pos, alt }]

/** Étapes normalisées d'une chaîne : [{ main, alts }]. */
function stepsOf(chain) {
  return chain.steps.map((s) => (typeof s === "string" ? { main: s, alts: [] } : { main: s.main, alts: s.alts || [] }));
}

function build() {
  index = new Map();
  (data.progressions || []).forEach((chain) => {
    const steps = stepsOf(chain);
    // Une chaîne d'une seule étape n'a rien à montrer.
    if (steps.length < 2) return;
    const c = { id: chain.id, name: chain.name, steps };
    steps.forEach((st, pos) => {
      [st.main].concat(st.alts).forEach((id, k) => {
        if (!byName(id)) { console.warn("Progression « " + chain.name + " » : exercice inconnu « " + id + " »"); return; }
        if (!index.has(id)) index.set(id, []);
        index.get(id).push({ chain: c, pos, alt: k > 0 });
      });
    });
  });
}

/** Chaînes auxquelles appartient l'exercice. */
export function placesOf(id) {
  if (!index) build();
  return index.get(id) || [];
}

/** Toutes les chaînes affichables (au moins 2 étapes). */
export function allChains() {
  if (!index) build();
  const seen = new Map();
  index.forEach((places) => places.forEach((p) => seen.set(p.chain.id, p.chain)));
  return (data.progressions || []).map((c) => seen.get(c.id)).filter(Boolean);
}

/** Variante voisine dans une chaîne : dir = -1 (plus facile) ou +1 (plus difficile). */
export function neighbor(place, dir) {
  const st = place.chain.steps[place.pos + dir];
  return st ? st.main : null;
}

function stepLabel(id, current, linkable) {
  const e = byName(id);
  if (!e) return "";
  const name = esc(e.name);
  if (current || !linkable) return '<span class="pg-name">' + name + "</span>";
  return '<button type="button" class="pg-link" data-go="' + esc(id) + '">' + name + "</button>";
}

function stepHTML(st, pos, place, cur, linkable, mine) {
  const here = pos === place.pos;
  const shown = here ? cur : st.main; // pour une variante, la marche affiche l'exercice ouvert
  const e = byName(shown);
  // « Ma variante » : marque la marche qui contient la variante retenue (principale ou de même niveau).
  const isMine = !!mine && (shown === mine || (!here && st.alts.indexOf(mine) >= 0));
  let h = '<li class="pg-step' + (here ? " cur" : "") + '" value="' + (pos + 1) + '"' + (here ? ' aria-current="step"' : "") + ">" +
    '<span class="pg-row">' + stepLabel(shown, here, linkable) +
    (isMine ? '<span class="pg-mine">★ Ma variante</span>' : "") +
    (e ? '<span class="lvl l' + e.level + '">' + LEVELS[e.level] + "</span>" : "") + "</span>";
  if (here) {
    const others = [st.main].concat(st.alts).filter((id) => id !== cur && byName(id));
    if (others.length) {
      h += '<span class="pg-alts">' + (place.alt ? "Même niveau que : " : "Autres variantes : ") +
        others.map((id) => stepLabel(id, false, linkable)).join(", ") + "</span>";
    }
  }
  return h + "</li>";
}

function panelHTML(place, cur, linkable, hidden) {
  const steps = place.chain.steps;
  const mine = mineOf(place.chain.id);
  const n = steps.length;
  const from = Math.max(0, place.pos - 1);
  const to = Math.min(n - 1, place.pos + 1);
  const near = steps.slice(from, to + 1).map((st, k) => stepHTML(st, from + k, place, cur, linkable, mine)).join("");
  let h = '<div class="pg" data-pg="' + esc(place.chain.id) + '"' + (hidden ? " hidden" : "") + ">" +
    '<p class="pg-head"><b>Progression : ' + esc(place.chain.name) + "</b> · étape " + (place.pos + 1) + " sur " + n + "</p>" +
    '<ol class="pg-steps">' + near + "</ol>";
  if (linkable) {
    const easier = neighbor(place, -1);
    const harder = neighbor(place, 1);
    const btn = (id, label, arrow, before) => id
      ? '<button type="button" class="btn pg-nav" data-go="' + esc(id) + '" aria-label="Variante ' + label.toLowerCase() + " : " + esc(byName(id).name) + '">' +
        (before ? '<span aria-hidden="true">' + arrow + " </span>" + label : label + '<span aria-hidden="true"> ' + arrow + "</span>") + "</button>"
      : '<button type="button" class="btn pg-nav" disabled>' + (before ? '<span aria-hidden="true">' + arrow + " </span>" + label : label + '<span aria-hidden="true"> ' + arrow + "</span>") + "</button>";
    h += '<div class="pg-navs">' + btn(easier, "Plus facile", "▼", true) + btn(harder, "Plus difficile", "▲", false) + "</div>";
  }
  const pinned = mine === cur;
  h += '<button type="button" class="btn pg-pin" data-pin="' + esc(place.chain.id) + '" data-id="' + esc(cur) + '" aria-pressed="' + pinned + '">' +
    (pinned ? "★ C’est ma variante actuelle" : "☆ C’est ma variante actuelle") + "</button>";
  if (n > to - from + 1) {
    h += '<details class="pg-all"><summary><span>Voir les ' + n + " étapes</span></summary>" +
      '<ol class="pg-steps">' + steps.map((st, pos) => stepHTML(st, pos, place, cur, linkable, mine)).join("") + "</ol></details>";
  }
  return h + "</div>";
}

/**
 * Bloc « Progression » d'une fiche, ou "" si l'exercice n'est dans aucune chaîne.
 * @param linkable true : les étapes et les boutons ouvrent la fiche visée (data-go).
 */
export function ladderHTML(e, linkable) {
  const places = placesOf(e.id);
  if (!places.length) return "";
  let h = '<div class="pgs" data-ex="' + esc(e.id) + '"' + (linkable ? " data-link" : "") + ">";
  if (places.length > 1) {
    h += '<div class="pg-tabs" role="group" aria-label="Choisir la progression">' +
      places.map((p, i) => '<button type="button" class="chip' + (i ? "" : " on") + '" aria-pressed="' + (i === 0) +
        '" data-pgtab="' + esc(p.chain.id) + '">' + esc(p.chain.name) + "</button>").join("") + "</div>";
  }
  h += places.map((p, i) => panelHTML(p, e.id, linkable, i > 0)).join("");
  return h + "</div>";
}

/** Variante retenue pour une chaîne, ou null. */
export function mineOf(chainId) {
  const id = loadMine()[chainId];
  return id && byName(id) ? id : null;
}

/** Retient la variante d'une chaîne (ex. après un changement dans « Ma séance »). */
export function setMine(chainId, id) { saveMine(chainId, id); }

/**
 * Variante retenue à utiliser à la place de `id` dans le générateur, ou `id` si aucune.
 * @param ok filtre : la variante retenue doit respecter les règles de la place (famille, sous-type…).
 */
export function preferMine(id, ok) {
  const places = placesOf(id);
  for (let k = 0; k < places.length; k++) {
    const m = mineOf(places[k].chain.id);
    if (m && m !== id && ok(m)) return m;
  }
  return id;
}

/** Affiche la progression `chainId` dans un bloc d'échelles (puces + panneaux). */
export function showChain(box, chainId) {
  box.querySelectorAll("[data-pgtab]").forEach((x) => {
    const on = x.dataset.pgtab === chainId;
    x.classList.toggle("on", on);
    x.setAttribute("aria-pressed", String(on));
  });
  box.querySelectorAll(".pg").forEach((p) => { p.hidden = p.dataset.pg !== chainId; });
}

/** Puces de choix de la progression et bouton « C'est ma variante actuelle ». */
export function initLadderUI() {
  document.addEventListener("click", (ev) => {
    const tabBtn = ev.target.closest("[data-pgtab]");
    if (tabBtn) { showChain(tabBtn.closest(".pgs"), tabBtn.dataset.pgtab); return; }
    const pin = ev.target.closest("[data-pin]");
    if (!pin) return;
    const chainId = pin.dataset.pin;
    saveMine(chainId, pin.getAttribute("aria-pressed") === "true" ? null : pin.dataset.id);
    // Redessine les échelles visibles pour mettre à jour la marque « Ma variante ».
    document.querySelectorAll(".pgs").forEach((box) => {
      if (!box.querySelector('[data-pg="' + CSS.escape(chainId) + '"]')) return;
      const open = (box.querySelector(".pg:not([hidden])") || {}).dataset;
      const tmp = document.createElement("div");
      tmp.innerHTML = ladderHTML(byName(box.dataset.ex), box.hasAttribute("data-link"));
      const fresh = tmp.firstElementChild;
      box.replaceWith(fresh);
      if (open) showChain(fresh, open.pg);
    });
    const again = document.querySelector('[data-pin="' + CSS.escape(chainId) + '"][data-id="' + CSS.escape(pin.dataset.id) + '"]');
    if (again) again.focus();
  });
}

/** Liste HTML de toutes les chaînes, pour le Guide. */
export function chainsListHTML() {
  return "<ul>" + allChains().map((c) =>
    "<li><b>" + esc(c.name) + " :</b> " + c.steps.map((st) => esc(byName(st.main).name)).join(" → ") + "</li>").join("") + "</ul>";
}
