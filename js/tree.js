// Onglet « Exercices » : arbre de compétences façon jeu vidéo, recherche et fiches complètes.
// Chaque famille (data/progressions.json → families) regroupe des chaînes de progression.
// Une chaîne qui commence par une étape déjà placée devient une branche de cette étape.
// L'état des nœuds vient de « ma variante » (clé `muscu_progression`).
// Les exercices hors progression vont dans « Exercices complémentaires » (au bas de la famille
// qui a des exercices de la même catégorie, ou qui liste la catégorie dans `categories`)
// ou dans la famille « Préparation & récup ».
import { esc } from "./util.js";
import { data, byName, displayName, LEVELS } from "./data.js";
import { loadMine, saveMine } from "./storage.js";
import { ficheBodyHTML } from "./card.js";

const PREP_NAME = "Préparation & récup";
const PREP_CATS = ["Échauffement", "Santé des épaules", "Mobilité", "Étirements"];

const panel = document.getElementById("arbre");
const chipsEl = document.getElementById("chips");
const qEl = document.getElementById("q");
const countEl = document.getElementById("count");
let family = 0;
const opened = new Set(); // branches dépliées (id de chaîne), pour la durée de la visite
let model = null;         // familles construites (voir buildModel)
let sheet = null;         // <dialog> de la fiche
let sheetKey = null;      // { chain, pos, id } affiché dans la fiche (chain = null hors progression)
let depth = 0;            // entrées d'historique ajoutées par la fiche (bouton Retour)

const ICONS = {
  done: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
  mine: '<svg viewBox="0 0 24 24" class="fill"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/></svg>',
  locked: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
};
const STATE_TEXT = { done: "franchi", mine: "ma variante", next: "prochain objectif", locked: "à venir" };

/** Chaînes de la famille, normalisées, avec leur point d'attache. */
function buildFamily(f) {
  const placed = new Map(); // id d'exercice -> { chain, pos } où le nœud est dessiné
  const chains = [];
  f.chains.forEach((cid) => {
    const raw = data.progressions.find((c) => c.id === cid);
    if (!raw) return;
    const steps = raw.steps
      .map((s) => (typeof s === "string" ? { main: s, alts: [] } : { main: s.main, alts: s.alts || [] }))
      .filter((s) => byName(s.main));
    // Dernière étape déjà dessinée : la chaîne en part comme une branche.
    let k = -1;
    steps.forEach((s, i) => { if (placed.has(s.main)) k = i; });
    if (k === steps.length - 1) return; // rien de nouveau à montrer
    const c = { id: raw.id, name: raw.name, steps, start: k + 1, parent: k >= 0 ? placed.get(steps[k].main) : null, branches: new Map() };
    if (c.parent) {
      const at = c.parent.chain.branches;
      if (!at.has(c.parent.pos)) at.set(c.parent.pos, []);
      at.get(c.parent.pos).push(c);
    }
    for (let i = c.start; i < steps.length; i++) if (!placed.has(steps[i].main)) placed.set(steps[i].main, { chain: c, pos: i });
    chains.push(c);
  });
  // Position atteinte dans chaque chaîne, d'après « ma variante ».
  // Une étape franchie dans n'importe quelle chaîne (même d'une autre famille) compte partout :
  // plus loin dans une branche = point d'attache franchi, et inversement.
  const mine = loadMine();
  const reached = new Set();
  data.progressions.forEach((raw) => {
    const m = mine[raw.id];
    if (!m) return;
    for (const s of raw.steps) {
      const main = typeof s === "string" ? s : s.main;
      reached.add(main);
      if (main === m || (s.alts || []).indexOf(m) >= 0) break;
    }
  });
  chains.forEach((c) => {
    const m = mine[c.id];
    c.own = m ? c.steps.findIndex((s) => s.main === m || s.alts.indexOf(m) >= 0) : -1;
    c.mineId = c.own >= 0 ? m : null;
    c.eff = c.own;
    c.steps.forEach((s, i) => { if (reached.has(s.main)) c.eff = Math.max(c.eff, i); });
  });
  return chains;
}

/**
 * Toutes les familles, avec :
 *  chains : chaînes dessinées, extras : exercices complémentaires (hors progression),
 *  et pour « Préparation & récup » : groups = [[catégorie, exercices]].
 * loc : id -> { chain, pos } où l'exercice apparaît dans l'arbre.
 */
function buildModel() {
  const fams = data.families.map((f) => ({ name: f.name, chains: buildFamily(f), extras: [], own: f.categories || [] }));
  const chains = new Map();
  const loc = new Map();
  fams.forEach((f, fi) => {
    f.cats = new Set(f.own);
    f.chains.forEach((c) => {
      chains.set(c.id, c);
      c.fam = fi;
      for (let i = c.start; i < c.steps.length; i++) {
        [c.steps[i].main].concat(c.steps[i].alts).forEach((id) => {
          if (!byName(id)) return;
          if (!loc.has(id)) loc.set(id, { chain: c.id, pos: i });
          f.cats.add(byName(id).category);
        });
      }
    });
  });
  const groups = new Map();
  const extra = new Map(); // id -> index de famille
  data.exercises.forEach((e) => {
    if (loc.has(e.id)) return;
    const fi = PREP_CATS.indexOf(e.category) >= 0 ? -1 : fams.findIndex((f) => f.cats.has(e.category));
    if (fi >= 0) { fams[fi].extras.push(e); extra.set(e.id, fi); return; }
    if (!groups.has(e.category)) groups.set(e.category, []);
    groups.get(e.category).push(e);
  });
  fams.push({ name: PREP_NAME, prep: true, groups: [...groups] });
  return { fams, chains, loc, extra };
}

function stateOf(c, i) {
  if (i === c.own) return "mine";
  if (i <= c.eff) return "done";
  if (i === c.eff + 1) return "next";
  return "locked";
}

function nodeHTML(c, i) {
  const st = c.steps[i];
  const e = byName(st.main);
  const s = stateOf(c, i);
  let tag = "";
  if (s === "mine") tag = "★ Ma variante" + (c.mineId !== st.main ? " : " + esc(byName(c.mineId).name) : "");
  else if (s === "next") tag = "Prochain objectif";
  const dot = ICONS[s] || '<span class="tn-target"></span>';
  return '<li class="tn s-' + s + '"><button type="button" class="tn-btn" data-node="' + esc(c.id) + '" data-pos="' + i + '">' +
    '<span class="tn-dot" aria-hidden="true">' + dot + "</span>" +
    '<span class="tn-txt"><span class="tn-name">' + esc(e.name) + "</span>" +
    '<span class="tn-meta"><span class="lvl l' + e.level + '">' + LEVELS[e.level] + "</span>" +
    (tag ? '<span class="tn-tag">' + tag + "</span>" : '<span class="sr-only">' + STATE_TEXT[s] + "</span>") +
    "</span></span></button></li>" + (c.branches.get(i) || []).map(branchHTML).join("");
}

function nodesHTML(c) {
  let h = "";
  for (let i = c.start; i < c.steps.length; i++) h += nodeHTML(c, i);
  return h;
}

/** Résumé d'une branche repliée : où tu en es. */
function branchHint(c) {
  if (c.own >= c.start) return "★ " + byName(c.mineId).name;
  if (c.eff >= c.steps.length - 1) return "Terminée";
  if (c.eff + 1 >= c.start) return "Prochain : " + byName(c.steps[c.eff + 1].main).name;
  return "Part de : " + byName(c.steps[c.start - 1].main).name;
}

function branchHTML(c) {
  const open = opened.has(c.id);
  const n = c.steps.length - c.start;
  const reached = c.eff >= c.start - 1;
  return '<li class="tb' + (reached ? " reached" : "") + '"><button type="button" class="tb-head" data-branch="' + esc(c.id) + '" aria-expanded="' + open + '">' +
    '<span class="tb-title">Branche · ' + esc(c.name) + '<small>' + n + (n > 1 ? " étapes" : " étape") + "</small></span>" +
    '<span class="tb-hint">' + esc(branchHint(c)) + "</span>" +
    '<span class="tb-chev" aria-hidden="true"></span></button>' +
    '<ol class="tree"' + (open ? "" : " hidden") + ">" + nodesHTML(c) + "</ol></li>";
}

function rowHTML(e, sub) {
  return '<li><button type="button" class="ex-row" data-ex="' + esc(e.id) + '"><span class="ex-txt"><span class="ex-name">' + esc(e.name) + "</span>" +
    (sub ? "<small>" + esc(sub) + "</small>" : "") + '</span><span class="lvl l' + e.level + '">' + LEVELS[e.level] + "</span></button></li>";
}

/** Où se trouve l'exercice : « Tirage › Tractions · étape 5/6 ». */
function whereText(id) {
  const l = model.loc.get(id);
  if (l) {
    const c = model.chains.get(l.chain);
    return model.fams[c.fam].name + " › " + c.name + " · étape " + (l.pos + 1) + "/" + c.steps.length;
  }
  if (model.extra.has(id)) return model.fams[model.extra.get(id)].name + " › Exercices complémentaires";
  return PREP_NAME + " › " + byName(id).category;
}

/** Puces des familles ; aucune n'est active pendant une recherche (elle porte sur tout). */
function chipsHTML(searching) {
  return model.fams.map((f, i) => {
    const on = !searching && i === family;
    return '<button type="button" class="chip' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-fam="' + i + '">' + esc(f.name) + "</button>";
  }).join("");
}

function familyHTML(f) {
  let total = 0, done = 0;
  f.chains.forEach((c) => {
    for (let i = c.start; i < c.steps.length; i++) {
      total++;
      const s = stateOf(c, i);
      if (s === "done" || s === "mine") done++;
    }
  });
  const pct = total ? Math.round((done * 100) / total) : 0;
  if (!total) {
    return '<p class="muted tr-intro">Pas de progression ici : des exercices d’isolation, rangés par muscle. Ils progressent par la charge et les reps (voir le Guide).</p>' +
      groupsHTML(f.extras);
  }
  let h = '<div class="tr-sum"><p><b>' + esc(f.name) + " : " + done + " étape" + (done > 1 ? "s" : "") + " franchie" + (done > 1 ? "s" : "") + " sur " + total + "</b><span>" + pct + " %</span></p>" +
    '<div class="tr-bar" role="progressbar" aria-label="Étapes franchies" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + done + '"><span style="width:' + pct + '%"></span></div>' +
    '<p class="tr-legend" aria-hidden="true"><span class="lg-done">Franchi</span><span class="lg-mine">Ma variante</span><span class="lg-next">Prochain objectif</span><span class="lg-locked">À venir</span></p></div>' +
    '<p class="muted">Du plus facile (en haut) au plus difficile. Touche une étape pour voir sa fiche ou la choisir comme ta variante.</p>';
  f.chains.filter((c) => !c.parent).forEach((c) => {
    h += "<h2>" + esc(c.name) + '</h2><ol class="tree">' + nodesHTML(c) + "</ol>";
  });
  if (f.extras.length) {
    h += '<h2>Exercices complémentaires</h2><p class="muted">Hors progression.</p><ul class="ex-list">' +
      f.extras.map((e) => rowHTML(e, e.prescription)).join("") + "</ul>";
  }
  return h;
}

/** Exercices regroupés par catégorie, dans l'ordre des catégories. */
function groupsHTML(list) {
  const by = new Map();
  list.forEach((e) => { if (!by.has(e.category)) by.set(e.category, []); by.get(e.category).push(e); });
  return [...by].map(([cat, l]) => "<h2>" + esc(cat) + ' <span class="ex-count">' + l.length + "</span></h2>" +
    '<ul class="ex-list">' + l.map((e) => rowHTML(e, e.prescription)).join("") + "</ul>").join("");
}

function prepHTML(f) {
  return '<p class="muted tr-intro">Pas de progression ici : des listes simples, dans l’ordre d’une séance.</p>' +
    f.groups.map(([cat, list]) => "<h2>" + esc(cat) + ' <span class="ex-count">' + list.length + "</span></h2>" +
      '<ul class="ex-list">' + list.map((e) => rowHTML(e, e.prescription)).join("") + "</ul>").join("");
}

function searchHTML(q) {
  const hits = data.exercises.filter((e) => (e.id + " " + displayName(e.id) + " " + e.description).toLowerCase().indexOf(q) >= 0);
  countEl.textContent = hits.length ? hits.length + (hits.length > 1 ? " exercices trouvés" : " exercice trouvé") : "Aucun exercice trouvé";
  if (!hits.length) return '<p class="empty">Aucun exercice trouvé.</p>';
  return '<p class="muted tr-intro">' + countEl.textContent + " · efface la recherche pour revenir à l’arbre.</p>" +
    '<ul class="ex-list">' + hits.map((e) => rowHTML(e, whereText(e.id))).join("") + "</ul>";
}

export function renderTree() {
  model = buildModel();
  if (family >= model.fams.length) family = 0;
  const q = qEl.value.trim().toLowerCase();
  chipsEl.innerHTML = chipsHTML(!!q);
  if (q) { panel.innerHTML = searchHTML(q); return; }
  countEl.textContent = "";
  const f = model.fams[family];
  panel.innerHTML = f.prep ? prepHTML(f) : familyHTML(f);
}

/* ---------- Fiche (panneau en bas de l'écran) ---------- */

function chainById(id) {
  return (model && id && model.chains.get(id)) || null;
}

function linkBtn(c, pos) {
  const e = byName(c.steps[pos].main);
  return '<button type="button" class="pg-link" data-node="' + esc(c.id) + '" data-pos="' + pos + '">' + esc(e.name) + "</button>";
}

/** Partie « progression » de la fiche : état, ma variante, étapes voisines. */
function chainPartHTML(c, pos, id) {
  const st = c.steps[pos];
  const s = c.mineId === id ? "mine" : stateOf(c, pos);
  const pinned = c.mineId === id;
  const after = [];
  if (pos + 1 < c.steps.length) after.push(linkBtn(c, pos + 1));
  (c.branches.get(pos) || []).forEach((b) => after.push(linkBtn(b, b.start)));
  const same = [st.main].concat(st.alts).filter((x) => x !== id && byName(x));
  const row = (label, body) => body ? "<div><dt>" + label + "</dt><dd>" + body + "</dd></div>" : "";
  return '<p class="sh-state s-' + s + '">' + (s === "mine" ? "★ C’est ta variante actuelle" : s === "done" ? "✓ Étape franchie" : s === "next" ? "Prochain objectif" : "À venir") + "</p>" +
    '<button type="button" class="btn pg-pin sh-pin" data-mine aria-pressed="' + pinned + '">' + (pinned ? "★ C’est ma variante actuelle" : "☆ C’est ma variante actuelle") + "</button>" +
    '<dl class="sh-info">' +
    row("Vient après", pos > 0 ? linkBtn(c, pos - 1) : "") +
    row("Débloque", after.join(" · ")) +
    row("Même niveau", same.map((x) => '<button type="button" class="pg-link" data-alt="' + esc(x) + '">' + esc(byName(x).name) + "</button>").join(", ")) +
    "</dl>";
}

function sheetHTML() {
  const c = chainById(sheetKey.chain);
  const pos = sheetKey.pos;
  const e = byName(sheetKey.id);
  return '<div class="sh-head"><div class="sh-grip" aria-hidden="true"></div>' +
    '<button type="button" class="btn sh-close" data-close aria-label="Fermer la fiche"><span aria-hidden="true">✕</span></button></div>' +
    '<div class="sh-top"><div><h2 id="sh-title" tabindex="-1">' + esc(e.name) + "</h2>" +
    (e.nameEn ? '<p class="sh-en" lang="en">' + esc(e.nameEn) + "</p>" : "") +
    '<p class="sh-pos">' + esc(c ? c.name + " · étape " + (pos + 1) + " sur " + c.steps.length : whereText(e.id).replace(" › ", " · ")) + "</p></div>" +
    '<span class="lvl l' + e.level + '">' + LEVELS[e.level] + "</span></div>" +
    (c ? chainPartHTML(c, pos, e.id) : "") +
    '<div class="body sh-body"><h3>Exécution</h3>' + ficheBodyHTML(e) + "</div>";
}

function drawSheet(key) {
  if (key.chain && !chainById(key.chain)) key = { chain: null, pos: 0, id: key.id };
  if (!byName(key.id)) return;
  sheetKey = key;
  sheet.innerHTML = sheetHTML();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  sheet.querySelector("h2").focus();
}

/** Ouvre une fiche et ajoute une entrée d'historique : Retour revient à la fiche d'avant ou ferme. */
function showSheet(chain, pos, id) {
  depth++;
  history.pushState({ sheet: { chain, pos, id }, d: depth }, "");
  drawSheet({ chain, pos, id });
}

/** Ferme la fiche en retirant ses entrées d'historique. */
function closeSheet() {
  if (depth > 0) history.go(-depth);
  else if (sheet.open) sheet.close();
}

/** Fiche d'un exercice par son id (résultat de recherche, liste simple). */
function openById(id) {
  const l = model.loc.get(id);
  if (l) showSheet(l.chain, l.pos, id);
  else showSheet(null, 0, id);
}

function focusKey(key) {
  const b = key.chain
    ? panel.querySelector('[data-node="' + CSS.escape(key.chain) + '"][data-pos="' + key.pos + '"]')
    : panel.querySelector('[data-ex="' + CSS.escape(key.id) + '"]');
  if (b) b.focus();
}

export function initTree() {
  sheet = document.createElement("dialog");
  sheet.className = "sheet";
  sheet.setAttribute("aria-labelledby", "sh-title");
  document.body.appendChild(sheet);

  chipsEl.addEventListener("click", (ev) => {
    const fam = ev.target.closest("[data-fam]");
    if (!fam) return;
    family = +fam.dataset.fam;
    qEl.value = "";
    renderTree();
    chipsEl.querySelector('[data-fam="' + family + '"]').focus();
  });
  qEl.addEventListener("input", renderTree);

  panel.addEventListener("click", (ev) => {
    const br = ev.target.closest("[data-branch]");
    if (br) {
      const open = br.getAttribute("aria-expanded") !== "true";
      if (open) opened.add(br.dataset.branch); else opened.delete(br.dataset.branch);
      br.setAttribute("aria-expanded", String(open));
      br.nextElementSibling.hidden = !open;
      return;
    }
    const node = ev.target.closest("[data-node]");
    if (node) {
      const c = chainById(node.dataset.node);
      const pos = +node.dataset.pos;
      showSheet(c.id, pos, c.mineId && c.own === pos ? c.mineId : c.steps[pos].main);
      return;
    }
    const row = ev.target.closest("[data-ex]");
    if (row) openById(row.dataset.ex);
  });

  sheet.addEventListener("click", (ev) => {
    if (ev.target === sheet) { closeSheet(); return; } // toucher le fond assombri
    if (ev.target.closest("[data-close]")) { closeSheet(); return; }
    const node = ev.target.closest("[data-node]");
    if (node) {
      const c = chainById(node.dataset.node);
      // Ouvre la branche qui contient ce nœud pour le retrouver à la fermeture.
      if (c.parent) opened.add(c.id);
      showSheet(c.id, +node.dataset.pos, c.steps[+node.dataset.pos].main);
      return;
    }
    const alt = ev.target.closest("[data-alt]");
    if (alt) { showSheet(sheetKey.chain, sheetKey.pos, alt.dataset.alt); return; }
    if (ev.target.closest("[data-mine]")) {
      const c = chainById(sheetKey.chain);
      saveMine(c.id, c.mineId === sheetKey.id ? null : sheetKey.id);
      renderTree();
      const top = sheet.scrollTop;
      sheet.innerHTML = sheetHTML();
      sheet.scrollTop = top;
      sheet.querySelector("[data-mine]").focus();
    }
  });
  // Échap : même chemin que le bouton ✕, pour garder l'historique propre.
  sheet.addEventListener("cancel", (ev) => { ev.preventDefault(); closeSheet(); });

  // Bouton Retour du téléphone : fiche précédente, puis fermeture.
  window.addEventListener("popstate", (ev) => {
    const st = ev.state;
    if (st && st.sheet && model && !panel.hidden) {
      depth = st.d || 1;
      drawSheet(st.sheet);
    } else {
      depth = 0;
      if (sheet.open) sheet.close();
    }
  });

  sheet.addEventListener("close", () => {
    depth = 0;
    if (panel.hidden || !sheetKey) return;
    renderTree();
    focusKey(sheetKey);
  });
}
