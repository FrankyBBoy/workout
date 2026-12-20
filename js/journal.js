// Journal des charges : séries notées, prochaine charge proposée, historique, export et import.
//
// Format (clé muscu_journal) : { idExercice: [ { d: "AAAA-MM-JJ", u: "kg" | "lb", s: [ { w, r } ] } ] },
// entrées triées de la plus ancienne à la plus récente, une seule par jour et par exercice.
import { esc } from "./util.js";
import { byName } from "./data.js";
import { unit, setup, convert, fmt, oneRepMax, roundTo } from "./units.js";

const KEY = "muscu_journal";
const LOWER = ["squat", "charniere", "unilateral"];

export function loadJournal() {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (x) { return {}; }
}

function saveJournal(j) {
  try { localStorage.setItem(KEY, JSON.stringify(j)); return true; } catch (x) { return false; }
}

export function today() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

/** Date courte : « 20 déc. ». */
export function shortDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-CA", { day: "numeric", month: "short" });
}

/** Enregistre (ou remplace) la séance du jour d'un exercice. Les séries sans reps sont ignorées. */
export function logSets(id, sets, u = unit()) {
  const clean = sets.filter((s) => s.r > 0).map((s) => ({ w: s.w > 0 ? s.w : 0, r: Math.round(s.r) }));
  const j = loadJournal();
  const list = (j[id] || []).filter((e) => e.d !== today());
  if (clean.length) list.push({ d: today(), u, s: clean });
  list.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (list.length) j[id] = list; else delete j[id];
  return saveJournal(j) && clean.length > 0;
}

/** Entrées d'un exercice, charges converties dans l'unité affichée. */
export function entriesOf(id, u = unit()) {
  return (loadJournal()[id] || []).map((e) => ({
    d: e.d,
    s: e.s.map((s) => ({ w: Math.round(convert(s.w, e.u || "kg", u) * 100) / 100, r: s.r })),
  }));
}

/** Bornes d'une plage de reps : « 4–6 » → [4, 6], « 5 » → [5, 5]. */
export function repRange(text) {
  const m = String(text || "").match(/(\d+)\s*[–-]\s*(\d+)/);
  if (m) return [+m[1], +m[2]];
  const one = String(text || "").match(/\d+/);
  return one ? [+one[0], +one[0]] : null;
}

/** Pas de charge : le plus petit pas, ou le double pour un mouvement principal du bas du corps. */
function stepFor(e, principal, u) {
  const st = setup(u).step;
  return principal && LOWER.indexOf(e.pattern) >= 0 ? st * 2 : st;
}

/**
 * Prochaine charge proposée, d'après la dernière séance notée.
 * @param plan { reps: "4–6", sets: 3, principal: bool, linear: bool }
 * @returns null si rien n'est noté, sinon { w, text }
 */
export function suggestNext(id, plan, u = unit()) {
  const e = byName(id);
  const list = entriesOf(id, u);
  const range = repRange(plan.reps);
  if (!e || !list.length || !range) return null;
  const last = list[list.length - 1];
  const max = Math.max(...last.s.map((s) => s.w));
  const top = last.s.filter((s) => s.w === max);
  // Arrondi au demi-pas : utile si la séance a été notée dans l'autre unité.
  const w = roundTo(max, setup(u).step / 2);
  const step = stepFor(e, plan.principal, u);
  const enough = top.length >= Math.min(plan.sets, last.s.length) && top.every((s) => s.r >= range[1]);
  if (!w) {
    // Sans charge ajoutée (tractions, pompes) : on vise plus de reps, puis on ajoute du lest.
    return enough
      ? { w: 0, text: "Haut de la fourchette atteint : ajoute un peu de charge (lest, haltère) ou passe à la variante plus difficile." }
      : { w: 0, text: "Vise une rep de plus sur au moins une série." };
  }
  if (enough) return { w: w + step, text: "Toutes les séries au haut de la fourchette : monte à " + fmt(w + step) + " " + u + "." };
  if (plan.linear) {
    // Trois séances de suite à la même charge sans réussir : on recule de 10 % pour repartir.
    const recent = list.slice(-3);
    const stuck = recent.length === 3 && recent.every((x) => Math.max(...x.s.map((s) => s.w)) === max &&
      x.s.filter((s) => s.w === max).some((s) => s.r < range[1]));
    if (stuck) {
      const back = Math.max(setup(u).bars[0], roundTo(w * 0.9, setup(u).step));
      return { w: back, text: "Trois séances sans réussir " + fmt(w) + " " + u + " : recule à " + fmt(back) + " " + u + " et remonte." };
    }
  }
  return { w, text: "Garde " + fmt(w) + " " + u + " et vise une rep de plus." };
}

/** Résumé d'une entrée : « 3 × 5 à 100 kg » ou « 100 × 5, 100 × 4 ». */
export function entryText(entry, u = unit()) {
  const same = entry.s.every((s) => s.w === entry.s[0].w && s.r === entry.s[0].r);
  const load = (w) => (w ? fmt(w) + " " + u : "sans charge");
  if (same) return entry.s.length + " × " + entry.s[0].r + " à " + load(entry.s[0].w);
  return entry.s.map((s) => (s.w ? fmt(s.w) : "0") + " × " + s.r).join(", ") + " (" + u + ")";
}

/** Meilleur 1RM estimé d'une entrée (séries de 10 reps ou moins). */
export function bestE1rm(entry) {
  let best = 0;
  entry.s.forEach((s) => { if (s.w > 0 && s.r <= 10) best = Math.max(best, oneRepMax(s.w, s.r)); });
  return best;
}

/** Bloc de saisie dans une fiche du programme. */
export function logHTML(id, plan, i) {
  const u = unit();
  const list = entriesOf(id, u);
  const last = list[list.length - 1];
  const todayEntry = last && last.d === today() ? last : null;
  const prev = todayEntry ? list[list.length - 2] : last;
  const sug = suggestNext(id, plan, u);
  const range = repRange(plan.reps);
  const step = setup(u).step / 2;
  let h = '<div class="log" data-log="' + i + '"><p class="log-title"><b>Noter mes séries</b> (' + u + ")</p>";
  if (prev) h += '<p class="muted">Dernière fois (' + shortDate(prev.d) + ") : " + esc(entryText(prev, u)) + ".</p>";
  if (sug && !todayEntry) h += '<p class="rx"><b>Proposé :</b> ' + esc(sug.text) + "</p>";
  h += '<div class="log-rows">';
  for (let k = 0; k < plan.sets; k++) {
    const s = todayEntry && todayEntry.s[k];
    const w = s ? s.w : (sug && sug.w ? sug.w : "");
    const r = s ? s.r : "";
    h += '<div class="log-row"><span class="log-n">Série ' + (k + 1) + "</span>" +
      '<label><span class="sr-only">Charge série ' + (k + 1) + " (" + u + ")</span>" +
      '<input type="number" inputmode="decimal" min="0" step="' + step + '" class="log-w" value="' + w + '" placeholder="' + u + '"></label>' +
      '<span aria-hidden="true">×</span>' +
      '<label><span class="sr-only">Reps série ' + (k + 1) + "</span>" +
      '<input type="number" inputmode="numeric" min="0" step="1" class="log-r" value="' + r + '" placeholder="' + (range ? range[1] : "reps") + '"></label></div>';
  }
  h += '</div><button type="button" class="btn log-save" data-save="' + i + '">' + (todayEntry ? "Mettre à jour" : "Enregistrer") + "</button>" +
    '<p class="muted log-status" role="status">' + (todayEntry ? "Noté aujourd’hui ✓" : "") + "</p></div>";
  return h;
}

/** Lit les séries saisies dans un bloc de saisie. */
export function readLog(box) {
  return [...box.querySelectorAll(".log-row")].map((row) => ({
    w: parseFloat(String(row.querySelector(".log-w").value).replace(",", ".")) || 0,
    r: parseFloat(String(row.querySelector(".log-r").value).replace(",", ".")) || 0,
  }));
}

/* ---------- Historique ---------- */

/** Petit graphique du 1RM estimé dans le temps. */
function sparkHTML(points) {
  if (points.length < 2) return "";
  const W = 240, H = 48, P = 4;
  const vals = points.map((p) => p.v);
  const min = Math.min(...vals), max = Math.max(...vals);
  const x = (i) => P + (i * (W - 2 * P)) / (points.length - 1);
  const y = (v) => (max === min ? H / 2 : H - P - ((v - min) * (H - 2 * P)) / (max - min));
  const d = points.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ");
  return '<svg class="spark" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="1RM estimé de ' + fmt(Math.round(min)) + " à " + fmt(Math.round(max)) + '"><path d="' + d + '"/>' +
    '<circle cx="' + x(points.length - 1).toFixed(1) + '" cy="' + y(vals[vals.length - 1]).toFixed(1) + '" r="3"/></svg>';
}

export function historyHTML() {
  const u = unit();
  const j = loadJournal();
  const ids = Object.keys(j).filter((id) => byName(id) && j[id].length);
  if (!ids.length) return '<p class="empty">Rien de noté pour l’instant. Note tes séries dans l’onglet Programme, en ouvrant un exercice.</p>';
  // Exercices les plus récemment notés en premier.
  ids.sort((a, b) => (j[b][j[b].length - 1].d > j[a][j[a].length - 1].d ? 1 : -1));
  return ids.map((id) => {
    const list = entriesOf(id, u);
    const last = list[list.length - 1];
    const pts = list.map((e) => ({ v: bestE1rm(e) })).filter((p) => p.v > 0);
    const best = pts.length ? Math.max(...pts.map((p) => p.v)) : 0;
    const rows = list.slice(-6).reverse().map((e) => "<li>" + shortDate(e.d) + " : " + esc(entryText(e, u)) + "</li>").join("");
    return '<details class="hist"><summary><span>' + esc(byName(id).name) + "<small>" + list.length + " séance" + (list.length > 1 ? "s" : "") +
      " · dernière le " + shortDate(last.d) + (best ? " · 1RM estimé " + fmt(Math.round(best * 10) / 10) + " " + u : "") + "</small></span></summary>" +
      '<div class="body">' + sparkHTML(pts) + '<ul class="hist-list">' + rows + "</ul>" +
      '<button type="button" class="btn" data-forget="' + esc(id) + '">Effacer l’historique de cet exercice</button></div></details>';
  }).join("");
}

export function forget(id) {
  const j = loadJournal();
  delete j[id];
  saveJournal(j);
}

/* ---------- Export et import ---------- */

const EXPORT_KEYS = ["muscu_journal", "muscu_profil", "muscu_programme", "muscu_charges", "muscu_progression", "muscu_fait"];

export function exportData() {
  const out = { app: "musculation", version: 1, date: today(), data: {} };
  EXPORT_KEYS.forEach((k) => {
    const v = localStorage.getItem(k);
    if (v) { try { out.data[k] = JSON.parse(v); } catch (x) { /* ignoré */ } }
  });
  return JSON.stringify(out, null, 1);
}

/**
 * Importe un fichier d'export. Le journal est fusionné (une entrée importée remplace celle du même jour) ;
 * les autres données remplacent celles du navigateur.
 * @returns nombre d'exercices du journal importé, ou -1 si le fichier n'est pas reconnu
 */
export function importData(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (x) { return -1; }
  if (!obj || obj.app !== "musculation" || typeof obj.data !== "object") return -1;
  const d = obj.data;
  let n = 0;
  if (d.muscu_journal && typeof d.muscu_journal === "object") {
    const j = loadJournal();
    Object.keys(d.muscu_journal).forEach((id) => {
      const inc = Array.isArray(d.muscu_journal[id]) ? d.muscu_journal[id].filter((e) => e && /^\d{4}-\d\d-\d\d$/.test(e.d) && Array.isArray(e.s)) : [];
      if (!inc.length) return;
      const days = new Set(inc.map((e) => e.d));
      j[id] = (j[id] || []).filter((e) => !days.has(e.d)).concat(inc).sort((a, b) => (a.d < b.d ? -1 : 1));
      n++;
    });
    saveJournal(j);
  }
  EXPORT_KEYS.filter((k) => k !== "muscu_journal" && d[k] !== undefined).forEach((k) => {
    try { localStorage.setItem(k, JSON.stringify(d[k])); } catch (x) { /* navigation privée */ }
  });
  return n;
}
