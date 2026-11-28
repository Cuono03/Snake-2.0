// =====================================================================
//  SNAKE 2.0
//  Lo stato del gioco vive su una griglia (coordinate in celle, non in
//  pixel). Il DOM serve solo a disegnare: così il ridimensionamento della
//  finestra non rompe la partita e i confronti tra posizioni sono esatti.
// =====================================================================

// ---------- Configurazione ----------
const GRID = 25; // Celle per lato del campo
const VEL_MIN = 1;
const VEL_MAX = 10;
const MAX_CODA_INPUT = 3; // Quante svolte "prenotate" si possono accodare

// Velocità 1 → 140ms per passo, 5 → 100ms (come l'originale), 10 → 50ms
function msPerPasso(v) {
  return 150 - v * 10;
}

// Direzioni: spostamento sulla griglia, angolo della testa e direzione opposta
const DIREZIONI = {
  top: { x: 0, y: -1, angolo: 0, opposta: "bottom" },
  right: { x: 1, y: 0, angolo: 90, opposta: "left" },
  bottom: { x: 0, y: 1, angolo: 180, opposta: "top" },
  left: { x: -1, y: 0, angolo: 270, opposta: "right" },
};

// Tasti supportati: frecce e WASD
const TASTI = {
  ArrowUp: "top",
  KeyW: "top",
  ArrowDown: "bottom",
  KeyS: "bottom",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

// ---------- Riferimenti DOM ----------
const playground = document.getElementById("playground");
const testa = document.getElementById("testa");
const mela = document.getElementById("mela");
const pausaHTML = document.getElementById("pausa");
const scoreHTML = document.getElementById("score");
const startScreen = document.getElementById("start");
const gameOverScreen = document.getElementById("game-over");
const velocitaHTML = document.getElementById("velocità");
const esempioVelocita = document.getElementById("esempioVelocita");
const testaEsempio = document.getElementById("testaEsempio");
const btnMeno = document.getElementById("btn-meno");
const btnPiu = document.getElementById("btn-piu");
const btnStart = document.getElementById("btn-start");
const btnRigioca = document.getElementById("btn-rigioca");
const btnMenu = document.getElementById("btn-menu");
const goTitolo = document.getElementById("go-titolo");
const goPunteggio = document.getElementById("go-punteggio");

// ---------- Stato ----------
let stato = "menu"; // "menu" | "gioco" | "pausa" | "fine"
let cellSize = 0; // Lato di una cella in pixel
let serpente = []; // [{x, y, angolo}] — serpente[0] è la testa
let segmentiHTML = []; // Uno <span> per ogni elemento di serpente[1..]
let direzione = "right";
let codaInput = []; // Svolte premute ma non ancora eseguite
let angoloTesta = 90; // Angolo accumulato (permette la rotazione più breve)
let melaPos = { x: 0, y: 0 };
let score = 0;
let record = Number(localStorage.getItem("snakeRecord")) || 0;
let velocita = limita(Number(localStorage.getItem("snakeVelocita")) || 5);
let ultimoPasso = 0;

function limita(v) {
  return Math.min(VEL_MAX, Math.max(VEL_MIN, v));
}

// ---------- Suoni (generati con la Web Audio API, nessun file) ----------

let audioCtx = null;
let muto = localStorage.getItem("snakeMuto") === "1";
const btnAudio = document.getElementById("btn-audio");

// Il browser permette l'audio solo dopo un'azione dell'utente:
// il contesto viene creato al primo tasto/click.
function sbloccaAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
}

// Una nota: frequenza iniziale → finale, durata, forma d'onda, volume, ritardo
function nota(freqDa, freqA, durata, tipo = "square", volume = 0.15, ritardo = 0) {
  if (muto || !audioCtx) return;
  const t = audioCtx.currentTime + ritardo;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freqDa, t);
  osc.frequency.exponentialRampToValueAtTime(freqA, t + durata);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + durata); // Dissolvenza: niente "click"
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + durata);
}

const suoni = {
  // Il tono sale un po' a ogni mela: più cresci, più è acuto
  mangia: () => {
    const base = 500 + Math.min(score, 40) * 12;
    nota(base, base * 1.6, 0.08, "square", 0.12);
  },
  svolta: () => nota(220, 180, 0.03, "triangle", 0.05),
  morte: () => {
    nota(400, 60, 0.5, "sawtooth", 0.15);
    nota(200, 40, 0.6, "square", 0.08, 0.05);
  },
  record: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, f, 0.15, "square", 0.1, 0.45 + i * 0.1)),
  vittoria: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => nota(f, f, 0.18, "square", 0.1, i * 0.12)),
  inizio: () => [392, 523].forEach((f, i) => nota(f, f, 0.08, "square", 0.1, i * 0.08)),
  pausa: () => nota(660, 440, 0.1, "triangle", 0.1),
  click: () => nota(800, 800, 0.03, "triangle", 0.08),
};

function aggiornaBottoneAudio() {
  btnAudio.textContent = muto ? "🔇" : "🔊";
  btnAudio.setAttribute("aria-label", muto ? "Attiva audio" : "Disattiva audio");
}

function toggleMuto() {
  muto = !muto;
  localStorage.setItem("snakeMuto", muto ? "1" : "0");
  aggiornaBottoneAudio();
  sbloccaAudio();
  suoni.click();
}

// ---------- Effetti visivi ----------

const menoMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Riavvia un'animazione CSS togliendo e rimettendo la classe
function riavviaAnimazione(el, classe) {
  el.classList.remove(classe);
  void el.offsetWidth;
  el.classList.add(classe);
}

// Esplosione di particelle al centro di una cella
function particelle(cella, colori, quante = 10) {
  if (menoMovimento) return;
  for (let i = 0; i < quante; i++) {
    const p = document.createElement("span");
    p.className = "particella";
    const ang = (Math.PI * 2 * i) / quante + Math.random() * 0.5;
    const dist = cellSize * (1 + Math.random() * 1.5);
    p.style.left = (cella.x + 0.5) * cellSize + "px";
    p.style.top = (cella.y + 0.5) * cellSize + "px";
    p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
    p.style.setProperty("--dy", Math.sin(ang) * dist + "px");
    p.style.background = colori[i % colori.length];
    p.addEventListener("animationend", () => p.remove());
    playground.insertBefore(p, testa); // Prima della testa: la coda resta :last-child
  }
}

// Testo "+1" che sale e svanisce
function testoFluttuante(cella, testo) {
  const t = document.createElement("span");
  t.className = "fluttuante";
  t.textContent = testo;
  t.style.left = (cella.x + 0.5) * cellSize + "px";
  t.style.top = cella.y * cellSize + "px";
  t.addEventListener("animationend", () => t.remove());
  playground.insertBefore(t, testa);
}

function rimuoviEffetti() {
  playground.querySelectorAll(".particella, .fluttuante").forEach((el) => el.remove());
  playground.classList.remove("scossa");
  testa.classList.remove("colpita");
}

// ---------- Dimensioni e disegno ----------

// Misura la cella (3vmin dal CSS di .corpo) e ridimensiona il campo
function calcolaDimensioni() {
  // Misura 3vmin (il valore di riserva nel CSS) e lo arrotonda a pixel interi
  const misura = document.createElement("span");
  misura.style.cssText = "position:absolute;visibility:hidden;height:3vmin";
  document.body.appendChild(misura);
  cellSize = Math.max(8, Math.round(misura.getBoundingClientRect().height));
  misura.remove();
  // Il CSS usa la stessa identica misura: pezzi del corpo e passo della griglia coincidono
  playground.style.setProperty("--cella", cellSize + "px");
  const lato = cellSize * GRID + "px";
  playground.style.width = lato;
  playground.style.height = lato;
}

function posiziona(el, cella) {
  el.style.left = cella.x * cellSize + "px";
  el.style.top = cella.y * cellSize + "px";
}

// Esegue fn senza transizioni CSS (per teletrasporti: reset, resize)
function senzaAnimazione(fn) {
  playground.classList.add("no-anim");
  fn();
  void playground.offsetWidth; // Forza il reflow prima di riattivare le transizioni
  playground.classList.remove("no-anim");
}

// Allinea il DOM allo stato del serpente
function disegna() {
  const corpo = serpente.slice(1);

  // Crea i segmenti mancanti (già nella posizione giusta, così non "volano")
  while (segmentiHTML.length < corpo.length) {
    const seg = document.createElement("span");
    seg.classList.add("corpo");
    posiziona(seg, corpo[segmentiHTML.length]);
    playground.appendChild(seg);
    segmentiHTML.push(seg);
  }
  // Rimuove quelli in eccesso (dopo un reset)
  while (segmentiHTML.length > corpo.length) {
    segmentiHTML.pop().remove();
  }

  posiziona(testa, serpente[0]);
  testa.style.transform = `rotate(${serpente[0].angolo}deg)`;
  corpo.forEach((cella, i) => {
    posiziona(segmentiHTML[i], cella);
    segmentiHTML[i].style.transform = `rotate(${cella.angolo}deg)`;
  });
  posiziona(mela, melaPos);
}

function aggiornaScore() {
  scoreHTML.innerHTML = `<span>Score : ${score}</span><span class="record">Record : ${record}</span>`;
}

// ---------- Logica di gioco ----------

// Sceglie una cella libera a caso. Restituisce false se il campo è pieno.
function posMela() {
  const occupate = new Set(serpente.map((c) => c.x + "," + c.y));
  const libere = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!occupate.has(x + "," + y)) libere.push({ x, y });
    }
  }
  if (libere.length === 0) return false;
  melaPos = libere[Math.floor(Math.random() * libere.length)];
  riavviaAnimazione(mela, "spunta"); // La nuova mela "spunta" con un piccolo rimbalzo
  return true;
}

// Differenza d'angolo più breve (tra -180 e +180)
function differenzaAngolo(da, a) {
  let diff = (a - (((da % 360) + 360) % 360)) % 360;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

// Accoda una svolta, confrontandola con l'ultima già accodata:
// così due tasti rapidi (es. su + sinistra) funzionano entrambi
// e non si può mai fare un'inversione a U.
function cambiaDirezione(nuova) {
  const ultima = codaInput.length ? codaInput[codaInput.length - 1] : direzione;
  if (nuova === ultima || nuova === DIREZIONI[ultima].opposta) return;
  if (codaInput.length < MAX_CODA_INPUT) codaInput.push(nuova);
}

// Un passo del gioco
function passo() {
  if (codaInput.length) {
    direzione = codaInput.shift();
    angoloTesta += differenzaAngolo(angoloTesta, DIREZIONI[direzione].angolo);
    suoni.svolta();
  }

  const d = DIREZIONI[direzione];
  const vecchiaTesta = serpente[0];
  const nuovaTesta = { x: vecchiaTesta.x + d.x, y: vecchiaTesta.y + d.y, angolo: angoloTesta };

  // Muro
  if (nuovaTesta.x < 0 || nuovaTesta.x >= GRID || nuovaTesta.y < 0 || nuovaTesta.y >= GRID) {
    return fineGioco(false);
  }

  const mangia = nuovaTesta.x === melaPos.x && nuovaTesta.y === melaPos.y;
  // Se non mangia, la coda si sposta: la sua cella si libera in questo stesso passo
  if (!mangia) serpente.pop();

  // Se stesso
  if (serpente.some((c) => c.x === nuovaTesta.x && c.y === nuovaTesta.y)) {
    return fineGioco(false);
  }

  serpente.unshift(nuovaTesta);

  if (mangia) {
    score++;
    aggiornaScore();
    suoni.mangia();
    particelle(melaPos, ["#e53935", "#ff7043", "#43a047", "#ffd54f"]);
    testoFluttuante(melaPos, "+1");
    riavviaAnimazione(scoreHTML.firstElementChild, "bump");
    if (!posMela()) {
      disegna();
      return fineGioco(true); // Campo pieno: vittoria!
    }
  }

  disegna();
}

function gameLoop(ora) {
  if (stato === "gioco") {
    const ms = msPerPasso(velocita);
    if (ora - ultimoPasso >= ms) {
      // Recupera il ritmo senza accumulare ritardi enormi (es. dopo un lag)
      ultimoPasso = ora - ultimoPasso > ms * 3 ? ora : ultimoPasso + ms;
      passo();
    }
  }
  requestAnimationFrame(gameLoop);
}

// ---------- Schermate e stati ----------

function mostra(el, visibile) {
  el.style.display = visibile ? "flex" : "none";
}

function iniziaPartita() {
  score = 0;
  direzione = "right";
  angoloTesta = 90;
  codaInput = [];

  // Serpente orizzontale di 4 celle a metà altezza, verso destra
  const y = Math.floor(GRID / 2);
  serpente = [4, 3, 2, 1].map((x) => ({ x, y, angolo: 90 }));
  posMela();

  rimuoviEffetti();
  sbloccaAudio();
  suoni.inizio();

  // Le transizioni durano quanto un passo, così il movimento è fluido a ogni velocità
  playground.style.setProperty("--tick", msPerPasso(velocita) * 0.99 + "ms");
  senzaAnimazione(disegna);
  aggiornaScore();

  mostra(startScreen, false);
  mostra(gameOverScreen, false);
  mostra(pausaHTML, false);
  fermaEsempio();
  stato = "gioco";
  aggiornaPulsanteCentro();
  ultimoPasso = performance.now();
}

function fineGioco(vinto) {
  stato = "fine";
  aggiornaPulsanteCentro();
  const nuovoRecord = score > record;
  codaInput = [];
  if (vinto) {
    suoni.vittoria();
    particelle(serpente[0], ["#ffd54f", "#43a047", "#e53935", "#29b6f6"], 24);
  } else {
    suoni.morte();
    testa.classList.add("colpita");
    if (!menoMovimento) riavviaAnimazione(playground, "scossa");
  }
  if (nuovoRecord && score > 0 && !vinto) suoni.record();
  if (nuovoRecord) {
    record = score;
    localStorage.setItem("snakeRecord", record);
    aggiornaScore();
  }
  goTitolo.classList.toggle("nuovo-record", nuovoRecord);
  goTitolo.textContent = vinto ? "Hai vinto!" : "Hai perso!";
  goPunteggio.textContent = nuovoRecord
    ? `Nuovo record: ${score}!`
    : `Punteggio: ${score} · Record: ${record}`;
  // Il pannello compare dopo un attimo, così si vede dove si è sbattuto
  setTimeout(() => {
    if (stato !== "fine") return;
    mostra(gameOverScreen, true);
    riavviaAnimazione(gameOverScreen, "entra");
    btnRigioca.focus();
  }, vinto ? 900 : 600);
}

function apriMenu() {
  stato = "menu";
  aggiornaPulsanteCentro();
  rimuoviEffetti();
  mostra(gameOverScreen, false);
  mostra(pausaHTML, false);
  mostra(startScreen, true);
  avviaEsempio();
  btnStart.focus();
}

function togglePausa() {
  if (stato === "gioco") {
    stato = "pausa";
    aggiornaPulsanteCentro();
    mostra(pausaHTML, true);
    suoni.pausa();
  } else if (stato === "pausa") {
    stato = "gioco";
    aggiornaPulsanteCentro();
    mostra(pausaHTML, false);
    suoni.pausa();
    ultimoPasso = performance.now();
  }
}

// ---------- Selettore velocità con anteprima ----------

let esempioTimer = null;

function aggiornaVelocita(v) {
  velocita = limita(v);
  localStorage.setItem("snakeVelocita", velocita);
  velocitaHTML.textContent = velocita;
  btnMeno.disabled = velocita === VEL_MIN;
  btnPiu.disabled = velocita === VEL_MAX;
  if (stato === "menu") avviaEsempio();
}

// Un quadratino che va avanti e indietro alla velocità scelta
function avviaEsempio() {
  fermaEsempio();
  const ms = msPerPasso(velocita);
  const passi = 6;
  let i = 0;
  let verso = 1;
  testaEsempio.style.transition = `left ${ms * 0.99}ms linear`;
  esempioTimer = setInterval(() => {
    i += verso;
    if (i <= 0 || i >= passi - 1) verso = -verso;
    const spazio = esempioVelocita.clientWidth - testaEsempio.offsetWidth;
    testaEsempio.style.left = (spazio * i) / (passi - 1) + "px";
  }, ms);
}

function fermaEsempio() {
  clearInterval(esempioTimer);
}

// ---------- Input ----------

window.addEventListener("keydown", (e) => {
  sbloccaAudio();
  if (e.code === "KeyM") {
    toggleMuto();
    return;
  }
  if (TASTI[e.code]) {
    e.preventDefault(); // Evita lo scroll della pagina
    if (stato === "gioco") cambiaDirezione(TASTI[e.code]);
    return;
  }
  if (e.code === "Space" || e.code === "KeyP" || e.code === "Escape") {
    e.preventDefault();
    togglePausa();
    return;
  }
  if (e.code === "Enter" || e.code === "NumpadEnter") {
    if (stato === "menu" || stato === "fine") {
      e.preventDefault();
      iniziaPartita();
    }
    return;
  }
  if (stato === "menu") {
    if (e.key === "+" || e.code === "NumpadAdd") {
      aggiornaVelocita(velocita + 1);
      suoni.click();
    }
    if (e.key === "-" || e.code === "NumpadSubtract") {
      aggiornaVelocita(velocita - 1);
      suoni.click();
    }
  }
});

// Swipe su touchscreen
let tocco = null;
window.addEventListener("touchstart", (e) => {
  sbloccaAudio();
  tocco = { x: e.touches[0].clientX, y: e.touches[0].clientY };
});
window.addEventListener("touchmove", (e) => {
  if (!tocco || stato !== "gioco" || e.target.closest("#dpad")) return; // Sulla croce niente swipe
  const dx = e.touches[0].clientX - tocco.x;
  const dy = e.touches[0].clientY - tocco.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
  cambiaDirezione(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top");
  tocco = { x: e.touches[0].clientX, y: e.touches[0].clientY }; // Permette più svolte nello stesso gesto
});
window.addEventListener("touchend", () => (tocco = null));

// Icona del pulsante centrale: ❚❚ mentre si gioca, ▶ altrimenti
const btnPausa = document.getElementById("btn-pausa");
function aggiornaPulsanteCentro() {
  const inGioco = stato === "gioco";
  btnPausa.textContent = inGioco ? "❚❚" : "▶";
  btnPausa.setAttribute("aria-label", inGioco ? "Pausa" : stato === "pausa" ? "Riprendi" : "Gioca");
}

// Croce direzionale: si usa "pointerdown" e non "click",
// così la svolta parte nell'istante in cui il dito tocca il pulsante
document.querySelectorAll("#dpad button").forEach((btn) => {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault(); // Niente zoom col doppio tocco né focus
    sbloccaAudio();
    btn.classList.add("premuto");
    if (btn.dataset.dir) {
      if (stato === "gioco") cambiaDirezione(btn.dataset.dir);
      else if (stato === "pausa") togglePausa(); // Una freccia fa anche ripartire
    } else if (stato === "menu" || stato === "fine") {
      iniziaPartita(); // Il pulsante centrale avvia la partita...
    } else {
      togglePausa(); // ...o mette in pausa
    }
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) =>
    btn.addEventListener(ev, () => btn.classList.remove("premuto"))
  );
  btn.addEventListener("contextmenu", (e) => e.preventDefault()); // Niente menu con la pressione lunga
});

// Tocco sul campo in pausa → riprende
pausaHTML.addEventListener("click", togglePausa);

// Bottoni (blur dopo il click, così Spazio/Invio non li "ripremono")
function suClick(btn, fn) {
  btn.addEventListener("click", () => {
    btn.blur();
    sbloccaAudio();
    suoni.click();
    fn();
  });
}
suClick(btnMeno, () => aggiornaVelocita(velocita - 1));
suClick(btnPiu, () => aggiornaVelocita(velocita + 1));
suClick(btnStart, iniziaPartita);
suClick(btnRigioca, iniziaPartita);
suClick(btnMenu, apriMenu);
btnAudio.addEventListener("click", () => {
  btnAudio.blur();
  toggleMuto();
});

// Pausa automatica se si cambia scheda
document.addEventListener("visibilitychange", () => {
  if (document.hidden && stato === "gioco") togglePausa();
});

// Ridimensionamento: ricalcola le misure senza perdere la partita
window.addEventListener("resize", () => {
  calcolaDimensioni();
  if (serpente.length) senzaAnimazione(disegna);
});

// ---------- Avvio ----------
calcolaDimensioni();
serpente = [4, 3, 2, 1].map((x) => ({ x, y: Math.floor(GRID / 2), angolo: 90 }));
posMela();
senzaAnimazione(disegna);
aggiornaScore();
aggiornaVelocita(velocita);
aggiornaBottoneAudio();
apriMenu();
requestAnimationFrame(gameLoop);
