// Minuteur de repos entre les séries (onglet « Mon programme »).
// Le temps est calculé à partir de l'heure de fin : il reste juste même si
// le navigateur ralentit la page en arrière-plan.

const PRESETS = [90, 120, 180];
let endAt = 0;      // heure de fin (ms), 0 = arrêté
let tick = null;

const fmt = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const remaining = () => Math.max(0, Math.ceil((endAt - Date.now()) / 1000));

let ctx = null;

/** Prépare le son pendant le clic : iOS bloque l'audio créé hors d'un geste. */
function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!ctx && Ctx) ctx = new Ctx();
    if (ctx && ctx.state === "suspended") ctx.resume();
  } catch (x) { ctx = null; }
}

/** Petit bip avec Web Audio (aucun fichier son à charger). */
function beep() {
  try {
    if (!ctx) return;
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.2, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
  } catch (x) { /* pas de son disponible */ }
}

function update() {
  const el = document.getElementById("timer");
  if (!el) return;
  el.outerHTML = timerHTML();
}

function finish() {
  clearInterval(tick);
  tick = null;
  endAt = 0;
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  beep();
  update();
  const st = document.getElementById("timer-status");
  if (st) st.textContent = "Repos terminé, série suivante !";
}

function start(seconds) {
  unlockAudio();
  endAt = Date.now() + seconds * 1000;
  clearInterval(tick);
  tick = setInterval(() => {
    if (remaining() <= 0) finish();
    else {
      const t = document.getElementById("timer-left");
      if (t) t.textContent = fmt(remaining());
    }
  }, 250);
  update();
}

function stop() {
  clearInterval(tick);
  tick = null;
  endAt = 0;
  update();
}

/** HTML du minuteur, selon son état actuel. */
export function timerHTML() {
  if (endAt) {
    return '<div class="timer running" id="timer"><span class="timer-label">Repos</span>' +
      '<span class="timer-left" id="timer-left" role="timer">' + fmt(remaining()) + "</span>" +
      '<button class="btn" data-timer="+30" aria-label="Ajouter 30 secondes">+30 s</button>' +
      '<button class="btn" data-timer="stop">Arrêter</button></div>';
  }
  return '<div class="timer" id="timer"><span class="timer-label">Repos</span>' +
    PRESETS.map((s) => '<button class="btn" data-timer="' + s + '" aria-label="Lancer un repos de ' + fmt(s) + '">' + fmt(s) + "</button>").join("") +
    "</div>";
}

/** Gère un clic sur un bouton du minuteur ; renvoie true si le clic a été traité. */
export function handleTimerClick(btn) {
  const v = btn.dataset.timer;
  if (!v) return false;
  const st = document.getElementById("timer-status");
  if (st) st.textContent = "";
  if (v === "stop") stop();
  else if (v === "+30") { endAt += 30000; const t = document.getElementById("timer-left"); if (t) t.textContent = fmt(remaining()); }
  else start(+v);
  return true;
}
