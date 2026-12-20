// Onglet « Progression » : réglages (unité, poids de corps), 1RM, repères de force, disques.
import { esc } from "./util.js";
import { data } from "./data.js";
import { loadProfile, saveProfile } from "./storage.js";
import { unit, setup, convert, fmt, oneRepMax, platesPerSide, roundTo } from "./units.js";
import { historyHTML, forget, exportData, importData, today } from "./journal.js";

const el = document.getElementById("outils");

// % du 1RM et reps maximum (table de la NSCA).
const NSCA = [[100, 1], [95, 2], [93, 3], [90, 4], [87, 5], [85, 6], [83, 7], [80, 8], [77, 9], [75, 10], [70, 12]];

const num = (v) => { const x = parseFloat(String(v).replace(",", ".")); return x > 0 ? x : 0; };

function inputHTML(id, label, value, step) {
  return '<label>' + label + ' <input type="number" inputmode="decimal" min="0" step="' + (step || "any") + '" id="' + id + '" value="' + (value || "") + '"></label>';
}

/* ---------- Réglages ---------- */

function settingsHTML(p, u) {
  const bw = p.bw ? Math.round(convert(p.bw, p.bwu || "kg", u) * 10) / 10 : "";
  return '<h2>Mes réglages</h2><div class="form">' +
    '<label>Unité <select id="o-unit"><option value="kg"' + (u === "kg" ? " selected" : "") + '>kg</option><option value="lb"' + (u === "lb" ? " selected" : "") + ">lb</option></select></label>" +
    inputHTML("o-bw", "Poids de corps (" + u + ")", bw, "0.1") +
    '<label>Repères <select id="o-sex"><option value="h"' + (p.sex !== "f" ? " selected" : "") + '>Homme</option><option value="f"' + (p.sex === "f" ? " selected" : "") + ">Femme</option></select></label>" +
    "</div>";
}

/* ---------- 1RM ---------- */

function rmHTML(u) {
  return "<h2>Estimer mon maximum (1RM)</h2>" +
    '<p class="muted">Le 1RM est la charge que tu soulèves une seule fois. Pas besoin de le tester : entre une série récente faite proprement, de 2 à 10 reps.</p>' +
    '<div class="form">' + inputHTML("o-load", "Charge (" + u + ")", "", setup(u).step / 2) + inputHTML("o-reps", "Reps", "", "1") + "</div>" +
    '<div id="o-rm" aria-live="polite"></div>';
}

function rmResultHTML(load, reps, u) {
  if (!load || !reps) return "";
  if (reps > 10) return '<p class="muted">Au-delà de 10 reps, l’estimation devient peu fiable : prends une série plus lourde.</p>';
  const rm = oneRepMax(load, reps);
  const step = setup(u).step;
  const rows = NSCA.map(([pct, r]) => "<tr><td>" + pct + " %</td><td>" + fmt(roundTo((rm * pct) / 100, step / 2)) + " " + u + "</td><td>" + r + "</td></tr>").join("");
  return '<p class="big">1RM estimé : <b>' + fmt(Math.round(rm * 10) / 10) + " " + u + "</b></p>" +
    '<div class="tw"><table class="guide-table"><tr><th scope="col">% du 1RM</th><th scope="col">Charge</th><th scope="col">Reps max</th></tr>' + rows + "</table></div>" +
    '<p class="muted">Formule d’Epley ; table de la NSCA. Ce sont des moyennes : l’écart réel peut être de quelques reps.</p>';
}

/* ---------- Repères de force ---------- */

function standardsHTML(p, u) {
  const st = data.standards;
  const sex = p.sex === "f" ? "f" : "h";
  const maxes = p.max || {};
  let h = "<h2>Repères de force</h2>" +
    '<p class="muted">Entre ton 1RM (réel ou estimé) pour voir où tu te situes, en multiple de ton poids de corps. Ce sont des estimations d’entraîneur, pas des normes : compare-toi surtout à toi-même.</p>';
  h += '<p class="rx" id="o-bw-hint"' + (p.bw ? " hidden" : "") + '>Entre ton poids de corps dans « Mes réglages » pour voir tes repères.</p>';
  h += '<div class="std">';
  st.lifts.forEach((l, k) => {
    const m = maxes[l.id];
    const v = m ? Math.round(convert(m.v, m.u, u) * 10) / 10 : "";
    h += '<div class="std-row"><div class="form">' + inputHTML("o-max-" + k, esc(l.name) + " : 1RM (" + u + ")", v, setup(u).step / 2) + "</div>" +
      '<div class="std-out" id="o-std-' + k + '">' + standardLine(l, v, p, sex, u) + "</div></div>";
  });
  return h + '</div><p class="muted">Source : <a href="' + st.source.url + '" target="_blank" rel="noopener">' + esc(st.source.name) + "</a>. Squat complet et développé avec pause sur la poitrine.</p>";
}

function standardLine(l, max, p, sex, u) {
  const bw = p.bw ? convert(p.bw, p.bwu || "kg", u) : 0;
  const t = l[sex];
  const levels = data.standards.levels;
  if (!bw) return "";
  const targets = t.map((r, i) => levels[i + 1] + " : " + fmt(roundTo(r * bw, setup(u).step)) + " " + u).join(" · ");
  if (!max) return '<p class="muted">' + targets + "</p>";
  const ratio = max / bw;
  let lv = 0;
  t.forEach((r, i) => { if (ratio >= r) lv = i + 1; });
  const next = lv < t.length ? "Prochain repère (" + levels[lv + 1] + ") : " + fmt(roundTo(t[lv] * bw, setup(u).step)) + " " + u + "." : "Tu dépasses le dernier repère.";
  return "<p><b>" + fmt(Math.round(ratio * 100) / 100) + " × ton poids</b> : niveau " + levels[lv].toLowerCase() + ". " + next + '</p><p class="muted">' + targets + "</p>";
}

/* ---------- Disques ---------- */

function platesHTML(u) {
  const st = setup(u);
  return "<h2>Disques à mettre sur la barre</h2>" +
    '<div class="form">' + inputHTML("o-target", "Charge visée (" + u + ")", "", st.step / 2) +
    '<label>Barre <select id="o-bar">' + st.bars.map((b) => '<option value="' + b + '">' + b + " " + u + "</option>").join("") + "</select></label></div>" +
    '<div id="o-plates" aria-live="polite"></div>';
}

function platesResultHTML(target, bar, u) {
  if (!target) return "";
  const r = platesPerSide(target, bar, setup(u).plates);
  if (r.under) return '<p class="muted">La barre seule pèse déjà ' + fmt(bar) + " " + u + ".</p>";
  if (!r.plates.length) return '<p class="big">Barre seule.</p>';
  const chips = r.plates.map((p) => '<span class="plate">' + fmt(p) + "</span>").join("");
  return '<p class="big"><b>Par côté :</b></p><p class="plates">' + chips + "</p>" +
    (r.rest ? '<p class="muted">Il reste ' + fmt(r.rest) + " " + u + " par côté que les disques courants ne permettent pas : arrondis à " + fmt(target - 2 * r.rest) + " " + u + ".</p>" : "") +
    '<p class="muted">Disques supposés : ' + setup(u).plates.map(fmt).join(", ") + " " + u + ".</p>";
}

/* ---------- Historique et sauvegarde ---------- */

function journalHTML() {
  return '<h2>Mon historique</h2><div id="o-hist">' + historyHTML() + "</div>" +
    "<h2>Sauvegarder mes données</h2>" +
    '<p class="muted">Ton historique, ton programme et tes réglages restent dans ce navigateur. Exporte-les de temps en temps : un nettoyage du navigateur les efface, et ils ne passent pas tout seuls d’un appareil à l’autre.</p>' +
    '<div class="form"><button type="button" class="btn" id="o-export">Exporter (fichier)</button>' +
    '<label class="btn file-btn">Importer un fichier<input type="file" id="o-import" accept=".json,application/json" class="sr-only"></label></div>' +
    '<p class="muted" id="o-io" role="status"></p>';
}

/* ---------- Rendu et événements ---------- */

export function renderTools() {
  const p = loadProfile();
  const u = unit();
  el.innerHTML = settingsHTML(p, u) + rmHTML(u) + standardsHTML(p, u) + platesHTML(u) + journalHTML();
}

function refreshStandards() {
  const p = loadProfile();
  const u = unit();
  const sex = p.sex === "f" ? "f" : "h";
  const hint = document.getElementById("o-bw-hint");
  if (hint) hint.hidden = !!p.bw;
  data.standards.lifts.forEach((l, k) => {
    const box = document.getElementById("o-std-" + k);
    if (box) box.innerHTML = standardLine(l, num(document.getElementById("o-max-" + k).value), p, sex, u);
  });
}

export function initTools() {
  el.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "o-unit") { saveProfile({ unit: t.value }); renderTools(); }
    if (t.id === "o-sex") { saveProfile({ sex: t.value }); refreshStandards(); }
    if (t.id === "o-bar") updatePlates();
    if (t.id === "o-import" && t.files && t.files[0]) {
      t.files[0].text().then((text) => {
        const n = importData(text);
        renderTools();
        document.getElementById("o-io").textContent = n < 0
          ? "Ce fichier n’est pas un export de ce site."
          : "Import terminé ✓ " + n + " exercice" + (n > 1 ? "s" : "") + " dans l’historique importé.";
      });
    }
  });
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.id === "o-export") {
      const blob = new Blob([exportData()], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "musculation-" + today() + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      document.getElementById("o-io").textContent = "Fichier exporté ✓";
    } else if (b.dataset.forget) {
      // Deux touches : la première demande confirmation dans le bouton lui-même.
      if (b.dataset.sure) {
        forget(b.dataset.forget);
        document.getElementById("o-hist").innerHTML = historyHTML();
      } else {
        b.dataset.sure = "1";
        b.textContent = "Toucher encore pour effacer";
      }
    }
  });
  el.addEventListener("input", (ev) => {
    const t = ev.target;
    const u = unit();
    if (t.id === "o-bw") { saveProfile({ bw: num(t.value), bwu: u }); refreshStandards(); }
    if (t.id === "o-load" || t.id === "o-reps") {
      document.getElementById("o-rm").innerHTML = rmResultHTML(num(document.getElementById("o-load").value), Math.round(num(document.getElementById("o-reps").value)), u);
    }
    const m = t.id.match(/^o-max-(\d+)$/);
    if (m) {
      const l = data.standards.lifts[+m[1]];
      const p = loadProfile();
      const max = Object.assign({}, p.max);
      if (num(t.value)) max[l.id] = { v: num(t.value), u }; else delete max[l.id];
      saveProfile({ max });
      refreshStandards();
    }
    if (t.id === "o-target") updatePlates();
  });
}

function updatePlates() {
  const u = unit();
  document.getElementById("o-plates").innerHTML = platesResultHTML(num(document.getElementById("o-target").value), num(document.getElementById("o-bar").value), u);
}
