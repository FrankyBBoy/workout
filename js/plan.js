// Onglet « Mon programme » : réglages, semaine générée, séance du jour, minuteur, séries d'approche.
import { esc, copyText } from "./util.js";
import { data, LEVELS, byName, displayName, nameHTML } from "./data.js";
import { ficheBodyHTML } from "./card.js";
import { ladderHTML, placesOf, neighbor, setMine } from "./progress.js";
import { generateProgram, replaceAt, doseOf, minutesOf, weeklySets, dayKeys } from "./generator.js";
import { loadProfile, saveProfile, loadProgram, saveProgram, loadDone, saveDone, loadLoads, saveLoad } from "./storage.js";
import { timerHTML, handleTimerClick } from "./timer.js";
import { unit, setup, convert, fmt, warmupSets, platesText } from "./units.js";
import { logHTML, readLog, logSets, suggestNext } from "./journal.js";

const el = document.getElementById("plan");
let prog = null;
let day = null; // clé du jour affiché
let done = {};  // { cléDuJour: [index] }

const DEFAULTS = { days: "3", level: "1", goal: "mixte", dur: "60" };

function settings() {
  const p = loadProfile();
  return { days: p.days || DEFAULTS.days, level: p.level || DEFAULTS.level, goal: p.goal || DEFAULTS.goal, dur: p.dur || DEFAULTS.dur };
}

function persist() { saveProgram(prog); saveDone(done); }

function restore() {
  const p = loadProgram();
  if (!p || !p.s || !p.d || !data.generator.splits[p.s.days]) return false;
  // Retire les exercices disparus des données.
  Object.keys(p.d).forEach((k) => { p.d[k] = p.d[k].filter((x) => byName(x.n)); });
  prog = p;
  done = loadDone();
  if (!day || !prog.d[day]) day = dayKeys(prog.s)[0];
  return true;
}

export function hasProgram() { return !!prog || restore(); }

export function newProgram() {
  prog = generateProgram(settings());
  done = {};
  day = dayKeys(prog.s)[0];
  persist();
}

/* ---------- Rendu ---------- */

function optionsHTML(id, label, values, current) {
  return '<label>' + label + ' <select id="' + id + '">' +
    values.map(([v, t]) => '<option value="' + v + '"' + (String(v) === String(current) ? " selected" : "") + ">" + t + "</option>").join("") +
    "</select></label>";
}

function formHTML() {
  const s = settings();
  const g = data.generator;
  return '<div class="form">' +
    optionsHTML("f-days", "Séances / semaine", [["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"]], s.days) +
    optionsHTML("f-level", "Niveau", [["1", LEVELS[1]], ["2", LEVELS[2]], ["3", LEVELS[3]]], s.level) +
    optionsHTML("f-goal", "Objectif", Object.keys(g.goals).map((k) => [k, g.goals[k]]), s.goal) +
    optionsHTML("f-dur", "Durée", [["45", "Courte (≈ 50 min)"], ["60", "1 h"], ["75", "1 h 15"]], s.dur) +
    '<button class="btn" id="f-go">' + (prog ? "Nouveau programme" : "Créer mon programme") + "</button></div>";
}

function infoHTML() {
  return '<details class="info"><summary><span>Comment le programme est composé</span></summary><div class="body">' +
    "<p>Chaque grand muscle est travaillé au moins deux fois par semaine. La semaine garde autant de tirage que de poussée, au plus un soulevé de terre lourd par séance, et les mouvements lourds en début de séance.</p>" +
    "<p><b>Niveau Débutant :</b> les mouvements de base à la barre (squat, développé couché, soulevé de terre, développé militaire, rowing) reviennent chaque semaine, en 3 séries de 5 qui montent à chaque séance réussie.</p>" +
    "<p><b>Remplacer</b> tire un autre exercice de la même famille. <b>Facile</b> et <b>Difficile</b> changent de variante dans la progression et la retiennent comme « ma variante ».</p>" +
    "<p>Entre la charge de travail d'un mouvement principal pour voir tes séries d'approche et les disques à mettre sur la barre. Le programme, les cases et les charges restent dans ce navigateur.</p>" +
    "</div></details>";
}

function headerHTML() {
  const g = data.generator;
  const sp = g.splits[prog.s.days];
  const lv = g.levels[prog.s.level];
  return '<p class="prog-sum"><b>' + esc(sp.name) + "</b> · " + esc(lv.name) + " · " + esc(g.goals[prog.s.goal]) + "<br><span class=\"muted\">" + esc(sp.week) + "</span></p>";
}

function dayChipsHTML() {
  return '<div class="chips day-chips" role="group" aria-label="Séance">' + dayKeys(prog.s).map((k) => {
    const on = k === day;
    return '<button type="button" class="chip' + (on ? " on" : "") + '" aria-pressed="' + on + '" data-day="' + esc(k) + '">' +
      esc(data.generator.dayTypes[k].name) + "</button>";
  }).join("") + "</div>";
}

/** Bloc des séries d'approche, pour le premier mouvement principal de la séance. */
function warmupHTML(e, plan) {
  const u = unit();
  const saved = loadLoads()[e.id];
  // Sans charge entrée ici, on part de la prochaine charge proposée par le journal.
  const sug = saved ? null : suggestNext(e.id, plan, u);
  const v = saved ? Math.round(convert(saved.v, saved.u, u) * 100) / 100 : (sug && sug.w ? sug.w : "");
  let h = '<div class="wu"><label class="wu-label">Charge de travail (' + u + ')' +
    ' <input type="number" inputmode="decimal" min="0" step="' + setup(u).step / 2 + '" class="wu-in" data-load="' + esc(e.id) + '" value="' + v + '"></label>';
  h += '<div class="wu-out" data-wu="' + esc(e.id) + '">' + warmupListHTML(v) + "</div></div>";
  return h;
}

function warmupListHTML(work) {
  const u = unit();
  const bar = setup(u).bars[0];
  if (!(work > 0)) return '<p class="muted">Entre ta charge de travail pour voir tes séries d’approche (barre vide, puis environ 50, 70 et 85 %).</p>';
  const rows = warmupSets(work, u).map((s) => "<tr><td>" + fmt(s.load) + " " + u + "</td><td>× " + s.reps + "</td><td>" + esc(platesText(s.load, bar, u)) + "</td></tr>").join("");
  return '<div class="tw"><table class="guide-table"><tr><th scope="col">Approche</th><th scope="col">Reps</th><th scope="col">Disques</th></tr>' + rows +
    "<tr><td><b>" + fmt(work) + " " + u + "</b></td><td>travail</td><td>" + esc(platesText(work, bar, u)) + "</td></tr></table></div>";
}

/** Boutons « Facile / Remplacer / Difficile ». */
function swapHTML(e, i) {
  const place = placesOf(e.id)[0];
  const replace = '<button class="btn" data-i="' + i + '" aria-label="Remplacer ' + esc(e.name) + '">↻ Remplacer</button>';
  if (!place) return '<div class="swap">' + replace + "</div>";
  const btn = (dir, label, short, arrow) => {
    const id = neighbor(place, dir);
    const t = id ? byName(id) : null;
    const text = dir < 0 ? '<span aria-hidden="true">' + arrow + " </span>" + short : short + '<span aria-hidden="true"> ' + arrow + "</span>";
    return t
      ? '<button class="btn" data-sw="' + i + '" data-to="' + esc(id) + '" data-chain="' + esc(place.chain.id) + '" aria-label="' + label + " : remplacer par " + esc(t.name) + '">' + text + "</button>"
      : '<button class="btn" disabled aria-label="' + label + ' : aucune">' + text + "</button>";
  };
  return '<div class="swap">' + btn(-1, "Plus facile", "Facile", "▼") + replace + btn(1, "Plus difficile", "Difficile", "▲") + "</div>";
}

/** Ce que le journal doit savoir d'un élément : plage de reps, séries, principal, progression linéaire. */
function planOf(it, d) {
  const principal = it.k === "main";
  return { reps: d.reps, sets: d.sets, principal, linear: principal && prog.s.level === "1" };
}

function itemHTML(it, i, firstMain) {
  const e = byName(it.n);
  const d = doseOf(prog, it);
  const isDone = (done[day] || []).indexOf(i) >= 0;
  const lv = data.generator.levels[prog.s.level];
  const rx = d ? d.text : e.prescription;
  let extra = "";
  const plan = d && d.reps ? planOf(it, d) : null;
  if (plan) {
    extra += '<p class="rx"><b>Progression :</b> ' + esc(it.k === "main" ? lv.progression.principal : lv.progression.other) + "</p>";
    if (firstMain) extra += warmupHTML(e, plan);
    extra += logHTML(e.id, plan, i);
  }
  return '<div class="item' + (isDone ? " fait" : "") + '">' +
    '<label class="check-zone"><input type="checkbox" class="check" data-d="' + i + '"' + (isDone ? " checked" : "") + ' aria-label="Fait : ' + esc(e.name) + '"></label>' +
    '<details data-ex="' + esc(e.id) + '"' + (firstMain ? ' data-first' : "") + '><summary><span>' + nameHTML(e.id) +
    (rx ? '<small class="sum-rx">' + esc(rx) + "</small>" : "") + '</span><span class="lvl l' + e.level + '">' + LEVELS[e.level] + "</span></summary>" +
    '<div class="body">' + extra + ficheBodyHTML(e, ladderHTML(e, false)) + swapHTML(e, i) + "</div></details></div>";
}

function dayHTML() {
  const items = prog.d[day];
  let h = '<p class="muted">Durée estimée : environ ' + minutesOf(prog, day) + " min.</p>";
  let firstMainDone = false;
  data.generator.sections.forEach((sec) => {
    const rows = items.map((it, i) => [it, i]).filter(([it]) => it.k === sec.key);
    if (!rows.length) return;
    h += "<h2>" + esc(sec.title) + "</h2>";
    if (sec.key === "main") h += '<p class="muted">Fais d’abord tes séries d’approche (ouvre le premier exercice).</p>';
    rows.forEach(([it, i]) => {
      const first = it.k === "main" && !firstMainDone;
      if (first) firstMainDone = true;
      h += itemHTML(it, i, first);
    });
  });
  return h;
}

function progressText() {
  const n = (done[day] || []).length;
  return n + "/" + prog.d[day].length + " fait" + (n > 1 ? "s" : "");
}

function volumeHTML() {
  const rows = weeklySets(prog).map(([m, n]) => "<tr><td>" + esc(m) + "</td><td>" + fmt(n) + "</td></tr>").join("");
  return '<details class="info"><summary><span>Séries par muscle et par semaine</span></summary><div class="body">' +
    '<p class="muted">Repère : environ 10 séries par muscle et par semaine (6 à 10 pour un débutant, jusqu’à 20 pour un avancé). Un muscle qui travaille en soutien compte pour une demi-série.</p>' +
    '<div class="tw"><table class="guide-table"><tr><th scope="col">Muscle</th><th scope="col">Séries</th></tr>' + rows + "</table></div></div></details>";
}

export function renderPlan(msg) {
  let h = "<h2>Mon programme</h2>" + infoHTML() + formHTML();
  if (prog) {
    h += headerHTML() + dayChipsHTML() + dayHTML() +
      '<div class="actions">' + timerHTML() + '<p class="sr-only" id="timer-status" role="status"></p>' +
      '<div class="actions-row"><span class="progress" id="prog">' + progressText() + "</span>" +
      '<button class="btn" id="p-copy">Copier</button>' +
      '<button class="btn" id="p-clear">Décocher tout</button></div></div>' +
      '<p class="muted" role="status">' + esc(msg || "") + "</p>" + volumeHTML();
  } else {
    h += '<p class="empty">Choisis tes réglages puis touche « Créer mon programme ».</p>';
  }
  el.innerHTML = h;
}

function dayText() {
  let t = data.generator.dayTypes[day].name + " (" + data.generator.splits[prog.s.days].name + ")\n";
  data.generator.sections.forEach((sec) => {
    const rows = prog.d[day].filter((it) => it.k === sec.key);
    if (!rows.length) return;
    t += "\n" + sec.title + "\n";
    rows.forEach((it) => {
      const d = doseOf(prog, it);
      const e = byName(it.n);
      t += "- " + displayName(it.n) + " : " + (d ? d.text : e.prescription) + "\n";
    });
  });
  return t;
}

function cardAt(i) {
  const box = el.querySelector('.check[data-d="' + i + '"]');
  return box ? box.closest(".item").querySelector("details[data-ex]") : null;
}

/** Redessine sans faire sauter l'écran : les fiches ouvertes le restent. */
function rerenderInPlace(btn, i) {
  const row = btn.closest(".swap") || btn;
  const y = row.getBoundingClientRect().top;
  const opened = [...el.querySelectorAll(".check")].filter((c) => {
    const d = c.closest(".item").querySelector("details[data-ex]");
    return d && d.open;
  }).map((c) => +c.dataset.d);
  const key = Math.max(0, [...row.children].indexOf(btn));
  renderPlan();
  opened.concat([i]).forEach((k) => { const d = cardAt(k); if (d) d.open = true; });
  const card = cardAt(i);
  const newRow = card && card.querySelector(".swap");
  if (!newRow) return;
  window.scrollBy(0, newRow.getBoundingClientRect().top - y);
  const same = newRow.children[key];
  (same && !same.disabled ? same : card.querySelector("summary")).focus({ preventScroll: true });
}

function uncheck(i) { done[day] = (done[day] || []).filter((x) => x !== i); }

export function initPlan() {
  el.addEventListener("change", (ev) => {
    const t = ev.target;
    const map = { "f-days": "days", "f-level": "level", "f-goal": "goal", "f-dur": "dur" };
    if (map[t.id]) { saveProfile({ [map[t.id]]: t.value }); return; }
    if (t.classList.contains("check")) {
      const i = +t.dataset.d;
      uncheck(i);
      if (t.checked) done[day].push(i);
      t.closest(".item").classList.toggle("fait", t.checked);
      document.getElementById("prog").textContent = progressText();
      persist();
    }
  });
  el.addEventListener("input", (ev) => {
    const t = ev.target;
    if (!t.dataset.load) return;
    const v = parseFloat(String(t.value).replace(",", "."));
    saveLoad(t.dataset.load, v > 0 ? v : 0, unit());
    const out = el.querySelector('[data-wu="' + CSS.escape(t.dataset.load) + '"]');
    if (out) out.innerHTML = warmupListHTML(v);
  });
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (handleTimerClick(b)) return;
    if (b.id === "f-go") {
      newProgram();
      renderPlan("Programme créé ✓ Il reste dans ce navigateur.");
    } else if (b.dataset.day) {
      day = b.dataset.day;
      renderPlan();
      el.querySelector('[data-day="' + CSS.escape(day) + '"]').focus();
    } else if (b.id === "p-copy") {
      copyText(dayText(), b, () => {
        const st = el.querySelector('p[role="status"]');
        if (st) st.textContent = "Séance copiée dans le presse-papier.";
      });
    } else if (b.id === "p-clear") {
      done[day] = [];
      persist();
      renderPlan();
    } else if (b.dataset.save) {
      const i = +b.dataset.save;
      const box = b.closest(".log");
      const ok = logSets(prog.d[day][i].n, readLog(box));
      if (ok) {
        uncheck(i);
        done[day].push(i);
        persist();
        rerenderInPlace(b, i);
        const st = cardAt(i) && cardAt(i).querySelector(".log-status");
        if (st) st.textContent = "Noté aujourd’hui ✓";
      } else {
        box.querySelector(".log-status").textContent = "Entre au moins les reps d’une série.";
      }
    } else if (b.dataset.sw) {
      const i = +b.dataset.sw;
      prog.d[day][i].n = b.dataset.to;
      if (prog.d[day][i].sl !== "sht") setMine(b.dataset.chain, b.dataset.to);
      uncheck(i);
      persist();
      rerenderInPlace(b, i);
    } else if (b.dataset.i) {
      const i = +b.dataset.i;
      if (replaceAt(prog, day, i)) {
        uncheck(i);
        persist();
        rerenderInPlace(b, i);
      } else b.textContent = "Aucune alternative";
    }
  });
}
