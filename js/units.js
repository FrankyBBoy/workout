// Unités (kg ou lb), arrondis et calcul des disques à mettre sur la barre.
import { loadProfile } from "./storage.js";

export const KG_PER_LB = 0.45359237;

const SETUP = {
  kg: { bars: [20, 15], plates: [25, 20, 15, 10, 5, 2.5, 1.25], step: 2.5 },
  lb: { bars: [45, 35], plates: [45, 35, 25, 10, 5, 2.5], step: 5 },
};

export function unit() { return loadProfile().unit === "lb" ? "lb" : "kg"; }
export function setup(u = unit()) { return SETUP[u]; }

/** Convertit une valeur d'une unité à l'autre. */
export function convert(v, from, to) {
  if (from === to) return v;
  return from === "kg" ? v / KG_PER_LB : v * KG_PER_LB;
}

/** Arrondit à un multiple du pas (2,5 kg ou 5 lb par défaut). */
export function roundTo(v, step) {
  return Math.round(v / step) * step;
}

/** Nombre en français : 22,5 ; 100. */
export function fmt(v) {
  return (Math.round(v * 100) / 100).toLocaleString("fr-CA", { maximumFractionDigits: 2 });
}

/**
 * Disques par côté pour une charge totale.
 * @returns { plates: [nombres], rest: reste non chargeable (par côté), under: charge < barre }
 */
export function platesPerSide(total, bar, plates) {
  if (total < bar) return { plates: [], rest: 0, under: true };
  let side = (total - bar) / 2;
  const out = [];
  plates.forEach((p) => {
    while (side + 1e-9 >= p) { out.push(p); side -= p; }
  });
  return { plates: out, rest: Math.round(side * 100) / 100, under: false };
}

/** Texte court des disques : « 20 + 10 + 2,5 par côté ». */
export function platesText(total, bar, u = unit()) {
  const r = platesPerSide(total, bar, setup(u).plates);
  if (r.under) return "moins que la barre seule (" + fmt(bar) + " " + u + ")";
  if (!r.plates.length) return "barre seule";
  return r.plates.map(fmt).join(" + ") + " " + u + " par côté" + (r.rest ? " (reste " + fmt(r.rest) + " " + u + " par côté)" : "");
}

/**
 * Séries d'approche vers une charge de travail : barre vide, puis environ 50, 70 et 85 %.
 * @returns [{ load, reps }]
 */
export function warmupSets(work, u = unit()) {
  const st = setup(u);
  const bar = st.bars[0];
  const out = [{ load: bar, reps: "8–10" }];
  [[0.5, "5"], [0.7, "3"], [0.85, "1–2"]].forEach(([pct, reps]) => {
    const load = roundTo(work * pct, st.step);
    if (load > out[out.length - 1].load && load < work) out.push({ load, reps });
  });
  return out;
}

/** 1RM estimé (formule d'Epley), fiable jusqu'à environ 10 reps. */
export function oneRepMax(load, reps) {
  return reps <= 1 ? load : load * (1 + reps / 30);
}
