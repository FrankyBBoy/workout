// Générateur de programme : compose une semaine à partir des règles de data/generator.json.
//
// Un programme est { s, d } :
//   s = réglages { days, level, goal, dur },
//   d = { cléDuJour: [éléments] }, un élément = { n, k, sl, t } :
//     n = identifiant de l'exercice, k = section (prep, main, acc, etr),
//     sl = place (« P:squat », « ech », « mob », « sht », « etr »), t = cible haut/bas.
// Ce format est celui du programme sauvegardé (clé muscu_programme) : ne pas le changer.
import { data, byName } from "./data.js";
import { preferMine } from "./progress.js";

const cfg = () => data.generator;
const ROLE = { P: "principal", S: "secondaire", A: "accessoire" };
const FALLBACK = { P: ["P", "S"], S: ["S", "P", "A"], A: ["A", "S"] };

const rand = (list) => list[Math.floor(Math.random() * list.length)];

/** Exercices d'une famille (« squat ») ou d'une catégorie (« @Biceps ») pour un rôle. */
function matches(e, key) {
  return key[0] === "@" ? e.category === key.slice(1) : e.pattern === key;
}

function isHeavyHinge(id) {
  return cfg().heavyHinge.indexOf(id) >= 0;
}

/** Candidats d'une place, du rôle demandé ou, à défaut, d'un rôle voisin. */
function candidates(slot, maxLevel, dayIds) {
  const [r, keys] = slot.split(":");
  const alts = keys.split("|");
  const heavyInDay = dayIds.some(isHeavyHinge);
  for (const role of FALLBACK[r]) {
    const list = data.exercises.filter((e) =>
      e.role === ROLE[role] && e.level <= maxLevel && alts.some((k) => matches(e, k)) &&
      dayIds.indexOf(e.id) < 0 &&
      // Au plus un mouvement de charnière lourd par séance, et jamais en secondaire.
      !(isHeavyHinge(e.id) && (heavyInDay || r !== "P")));
    if (list.length) return list;
  }
  return [];
}

/** La variante retenue (« ma variante ») remplace l'exercice tiré si elle convient à la place. */
function withMine(id, slot, dayIds) {
  const alts = slot.split(":")[1].split("|");
  const heavyInDay = dayIds.some(isHeavyHinge);
  return preferMine(id, (m) => {
    const e = byName(m);
    return alts.some((k) => matches(e, k)) && dayIds.indexOf(m) < 0 && !(isHeavyHinge(m) && heavyInDay);
  });
}

/** Choisit l'exercice d'une place de travail. */
function pickSlot(slot, s, used, dayIds, exclude) {
  const lv = cfg().levels[s.level];
  const [r, keys] = slot.split(":");
  // Débutant : les mouvements de base à la barre en premier (squat, développé, soulevé de terre…).
  if (r === "P" && lv.canonical && !exclude) {
    const id = cfg().canonical[keys.split("|")[0]];
    const e = id && byName(id);
    if (e && e.level <= lv.maxLevel && dayIds.indexOf(id) < 0) return withMine(id, slot, dayIds);
  }
  const all = candidates(slot, lv.maxLevel, dayIds).filter((e) => !exclude || e.id !== exclude);
  if (!all.length) return null;
  // Évite de répéter un exercice déjà présent ailleurs dans la semaine.
  const fresh = all.filter((e) => !used.has(e.id));
  const id = rand(fresh.length ? fresh : all).id;
  return withMine(id, slot, dayIds);
}

/** Choisit un exercice de préparation ou d'étirement dans une liste, sans doublon dans la séance. */
function pickFrom(list, dayIds) {
  const ok = list.filter((id) => byName(id) && dayIds.indexOf(id) < 0);
  return ok.length ? rand(ok) : null;
}

/** Places de travail d'un type de jour, ajustées à la durée choisie. */
export function slotsFor(type, dur) {
  const c = cfg();
  const dt = c.dayTypes[type];
  let slots = dt.slots.slice();
  const delta = c.durations[dur] || 0;
  for (let k = 0; k < -delta; k++) {
    // Retire la dernière place d'accessoire.
    const i = slots.map((x) => x[0]).lastIndexOf("A");
    if (i >= 0) slots.splice(i, 1);
  }
  for (let k = 0; k < delta; k++) slots.push(c.extraSlots[dt.target[0]]);
  return slots;
}

function generateDay(type, s, used) {
  const c = cfg();
  const dt = c.dayTypes[type];
  const items = [];
  const ids = () => items.map((x) => x.n);
  const add = (n, k, sl, t) => { if (n) items.push({ n, k, sl, t: t || null }); };

  add(pickFrom(c.ech, ids()), "prep", "ech");
  for (let i = 0; i < c.warmup.mob; i++) {
    const t = dt.target[i % dt.target.length];
    add(pickFrom(c.targets[t].mob, ids()), "prep", "mob", t);
  }
  if (dt.target.indexOf("haut") >= 0) add(pickFrom(c.targets.haut.sht, ids()), "prep", "sht", "haut");

  slotsFor(type, s.dur).forEach((sl) => {
    const n = pickSlot(sl, s, used, ids());
    if (!n) return;
    used.add(n);
    add(n, sl[0] === "P" ? "main" : "acc", sl);
  });

  fitTime({ s, d: { [type]: items } }, type);

  for (let i = 0; i < c.cooldown; i++) {
    const t = dt.target[i % dt.target.length];
    add(pickFrom(c.targets[t].etr, ids()), "etr", "etr", t);
  }
  return items;
}

/**
 * Ajuste la séance à la durée choisie : retire d'abord des accessoires (il en reste au moins un),
 * puis enlève une série aux accessoires et secondaires (jamais sous 2), puis aux principaux (jamais sous 3).
 * Un élément peut porter x = séries en moins (format sauvegardé).
 */
function fitTime(p, type) {
  const items = p.d[type];
  const limit = +p.s.dur + 5;
  const over = () => minutesOf(p, type) > limit;
  const accIdx = () => items.map((x, i) => (x.sl && x.sl[0] === "A" ? i : -1)).filter((i) => i >= 0);
  while (over() && accIdx().length > 1) items.splice(accIdx().pop(), 1);
  for (const roles of [["A", "S"], ["P"]]) {
    const min = roles[0] === "P" ? 3 : 2;
    let changed = true;
    while (over() && changed) {
      changed = false;
      for (let i = items.length - 1; i >= 0 && over(); i--) {
        const it = items[i];
        const d = it.sl && roles.indexOf(it.sl[0]) >= 0 && byName(it.n).pattern !== "gainage" ? doseOf(p, it) : null;
        if (d && d.sets > min) { it.x = (it.x || 0) - 1; changed = true; }
      }
    }
  }
}

/** Génère le programme de la semaine. */
export function generateProgram(s) {
  const used = new Set();
  const d = {};
  dayKeys(s).forEach((t) => { d[t] = generateDay(t, s, used); });
  return { s, d };
}

/** Types de jour distincts du programme, dans l'ordre de la semaine. */
export function dayKeys(s) {
  return [...new Set(cfg().splits[s.days].days)];
}

/** Remplace l'élément i d'un jour par un autre qui respecte les mêmes règles. Renvoie false si aucun. */
export function replaceAt(prog, type, i) {
  const c = cfg();
  const day = prog.d[type];
  const it = day[i];
  const others = day.filter((x, j) => j !== i).map((x) => x.n);
  let n = null;
  if (it.k === "main" || it.k === "acc") {
    const used = new Set();
    Object.values(prog.d).forEach((l) => l.forEach((x) => used.add(x.n)));
    n = pickSlot(it.sl, prog.s, used, others.concat([it.n]), it.n);
  } else {
    const list = it.sl === "ech" ? c.ech : c.targets[it.t][it.sl];
    n = pickFrom(list, others.concat([it.n]));
  }
  if (!n) return false;
  it.n = n;
  return true;
}

/** Séries, reps, reps en réserve et repos d'un élément de travail. */
export function doseOf(prog, it) {
  const c = cfg();
  const e = byName(it.n);
  if (!e || (it.k !== "main" && it.k !== "acc")) return null;
  if (e.pattern === "gainage") return { text: e.prescription, sets: 3, rest: 60, reps: null };
  const role = ROLE[it.sl[0]];
  const d = role === "principal" && prog.s.level === "1" ? c.dose.beginnerPrincipal : c.dose[role][prog.s.goal];
  let unit = ((e.prescription || "").match(/par (jambe|côté|bras)/) || [""])[0];
  unit = unit ? " " + unit : "";
  const rest = d.rest >= 120 ? (d.rest / 60).toString().replace(".", ",") + " min" : d.rest + " s";
  const sets = Math.max(1, d.sets + (it.x || 0));
  return { text: sets + " × " + d.reps + unit + " · RIR " + d.rir + " · repos " + rest, sets, rest: d.rest, reps: d.reps };
}

/** Durée estimée d'un jour, en minutes. */
export function minutesOf(prog, type) {
  const c = cfg();
  let sec = 0;
  prog.d[type].forEach((it) => {
    const d = doseOf(prog, it);
    if (d) sec += d.sets * (c.workSeconds + d.rest);
  });
  return Math.round(sec / 60 + c.fixedMinutes);
}

/** Séries par muscle et par semaine (les deux premiers muscles comptent pour 1, les autres pour 0,5). */
export function weeklySets(prog) {
  const c = cfg();
  const tally = new Map();
  c.splits[prog.s.days].days.forEach((type) => {
    (prog.d[type] || []).forEach((it) => {
      const d = doseOf(prog, it);
      const e = byName(it.n);
      if (!d || !e || !e.muscles) return;
      e.muscles.forEach((m, k) => {
        const name = m.replace(/\s*\(.*\)/, "");
        tally.set(name, (tally.get(name) || 0) + d.sets * (k < 2 ? 1 : 0.5));
      });
    });
  });
  return [...tally].sort((a, b) => b[1] - a[1]);
}
