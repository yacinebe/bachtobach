import { click, loadPiano, noteOff, noteOn, setTempo, startPlayback, stopPlayback } from "./audio.js";
import { challengeHash, readChallenge } from "./challenge.js";
import { EASY_STARS, easyVersion } from "./easy.js";
import { createRun, hardestPhrase, isBlack, keyRange, MODES, multiplier, press, starsFor, tick, toPitch, twoStarMistakes } from "./engine.js";
import { levels, worlds } from "./levels.js";
import { loadSongs, saveSong } from "./songs.js";
import { isOpen, loadProgress, recordResult, starsOf, updateUnlockAll } from "./progress.js";
import { accuracy, COUNT_IN, createRhythmRun, DRILL_SPEEDS, nextDrillStep, pass, rhythmStars, strike } from "./rhythm.js";
import { CLEF, drawMelody, xAt } from "./stave.js";
import { artHtml, NAMES, starsHtml } from "./view.js";

const $ = (id) => document.getElementById(id);

const VIEWS = { falling: "Falling notes", stave: "Sheet music" };

const MIN_BPM = 40;
const MAX_BPM = 220;

const params = new URLSearchParams(location.search);
const wanted = params.get("level");
const challenge = readChallenge(location.hash);
const progress = loadProgress(window.localStorage);
const mySong = challenge
  ? loadSongs(window.localStorage).find((l) => l.piece === challenge.level.piece)
  : loadSongs(window.localStorage).find((l) => l.id === wanted);
const fullLevel = challenge?.level ?? mySong ?? levels.find((l) => l.id === wanted) ?? levels.find((l) => !starsOf(progress, l.id)) ?? levels[0];
const isSong = fullLevel.id.startsWith("my-"); // made from a song name, here or by a friend
const simpler = easyVersion(fullLevel);
const easy = Boolean(simpler) && (challenge ? challenge.easy : params.has("easy"));
const level = easy ? simpler : fullLevel;
const unlockAll = updateUnlockAll(window.localStorage, location.search);
const isLocked = !challenge && !isSong && !unlockAll && !isOpen(progress, worlds, level.id);

let mode = challenge?.mode ?? readSetting("mode", MODES, "normal");
let names = readSetting("names", NAMES, "letters");
let view = readSetting("view", VIEWS, "falling");
let bpm = level.bpm;
let drill = null; // while practising the hard bit: { phrase, step }
let run = newRun();
let clock = null; // interval id, running from the first note to the end
let listening = false;
let beat = 0; // Rhythm mode: where the music is
let frame = null; // Rhythm mode: animation frame id while the music runs

const keys = new Map(); // midi -> { element, left, width } with positions in %
const shortcuts = new Map(); // KeyboardEvent.code -> midi

function newRun() {
  return inTime() ? createRhythmRun(level, drill?.phrase) : createRun(level, mode);
}

/** The music sets the pace, rather than the player. */
function inTime() {
  return drill !== null || mode === "rhythm";
}

function readSetting(name, allowed, fallback) {
  try {
    const value = localStorage.getItem(`bachtobach.${name}`);
    return Object.hasOwn(allowed, value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function saveSetting(name, value) {
  try {
    localStorage.setItem(`bachtobach.${name}`, value);
  } catch {
    // Not saved, and that is fine.
  }
}

/* ---------------------------------------------------------------- Keyboard */

// Physical keys, so the layout is the same under the fingers on QWERTY and AZERTY.
// `black[i]` sits between `white[i]` and `white[i + 1]`.
const ONE_ROW = {
  white: ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"],
  black: ["KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft"],
};
const TWO_ROWS = {
  white: ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM",
    "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight"],
  black: ["KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK",
    "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"],
};
const US_LABELS = { Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=" };

function buildPiano() {
  const { low, high } = keyRange(level.notes);
  const midis = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const whites = midis.filter((m) => !isBlack(m));
  const layout = whites.length <= ONE_ROW.white.length ? ONE_ROW : TWO_ROWS;
  const unit = 100 / whites.length;

  let white = -1;
  for (const midi of midis) {
    const black = isBlack(midi);
    if (!black) white++;
    const left = black ? (white + 1 - 0.3) * unit : white * unit;
    const width = black ? 0.6 * unit : unit;

    const element = document.createElement("div");
    element.className = `key ${black ? "black" : "white"}`;
    element.dataset.midi = midi;
    element.style.left = `${left}%`;
    element.style.width = `${width}%`;
    element.innerHTML = "<kbd></kbd><span></span>";
    $("piano").append(element);
    keys.set(midi, { element, left, width });

    const code = (black ? layout.black : layout.white)[white];
    if (code) {
      shortcuts.set(code, midi);
      element.dataset.code = code;
      element.querySelector("kbd").textContent = US_LABELS[code] ?? code.replace(/Key|Digit/, "");
    }

    if (!black) {
      const guide = document.createElement("div");
      guide.className = "guide";
      guide.style.left = `${left}%`;
      $("lane").prepend(guide);
    }
  }

  // Show the letters really printed on the player's keyboard, where the browser can tell.
  navigator.keyboard?.getLayoutMap?.().then((map) => {
    for (const { element } of keys.values()) {
      const label = map.get(element.dataset.code);
      if (label) element.querySelector("kbd").textContent = label.toUpperCase();
    }
  }).catch(() => {});
}

function flash(midi, className) {
  const { element } = keys.get(midi);
  element.classList.add(className);
  setTimeout(() => element.classList.remove(className), 220);
}

/* -------------------------------------------------------------- Note lane */

const blocks = []; // falling notes
const staveNotes = []; // the same notes on the stave
let melody; // the stave drawing
let pxPerBeat = 60;

function buildLane() {
  for (const note of level.notes) {
    const { left, width } = keys.get(note.midi);
    const block = document.createElement("div");
    block.className = `note ${isBlack(note.midi) ? "black" : ""}`;
    block.style.left = `calc(${left}% + 2px)`;
    block.style.width = `calc(${width}% - 4px)`;
    $("strip").append(block);
    blocks.push(block);
  }
  level.notes.forEach((note, i) => {
    if (i === 0 || note.phrase === level.notes[i - 1].phrase) return;
    const line = document.createElement("div");
    line.className = "phrase";
    line.dataset.start = note.start;
    $("strip").append(line);
  });
}

const PLAYHEAD = 90;

function buildStave() {
  melody = drawMelody(level.notes, isBlack);
  const { svg, top, bottom } = melody;
  const lines = [0, 10, 20, 30, 40].map((y) => `<path class="staff" d="M-4000 ${y}H8000"/>`).join("");
  $("stave").setAttribute("viewBox", `0 ${top} 340 ${bottom - top}`);
  $("stave").innerHTML = `${lines}<rect class="playhead" x="${PLAYHEAD - 13}" y="${top}" width="26" height="${bottom - top}" rx="8"/>
    <g id="score_notes">${svg}</g><rect class="cover" x="-4000" y="${top}" width="4046" height="${bottom - top}"/>
    ${lines.replaceAll("H8000", "H46")}<g transform="translate(24 0)">${CLEF}</g>`;
  staveNotes.push(...document.querySelectorAll("[data-note]"));
}

/** Set or clear a class on a note, in both views. */
function mark(index, name, on = true) {
  blocks[index].classList.toggle(name, on);
  staveNotes[index].classList.toggle(name, on);
}

/** Bring a beat to the keyboard, and to the marker on the stave. */
function scrollTo(beat) {
  $("strip").style.transform = `translateY(${beat * pxPerBeat}px)`;
  $("score_notes").style.transform = `translateX(${PLAYHEAD - xAt(level.notes, melody, beat)}px)`;
}

function renderView() {
  $("strip").toggleAttribute("hidden", view !== "falling");
  $("stave").toggleAttribute("hidden", view !== "stave");
  for (const guide of document.querySelectorAll(".guide")) guide.hidden = view !== "falling";
  $("view").textContent = VIEWS[view];
  $("view").setAttribute("aria-label", `View: ${VIEWS[view]}`);
}

function layoutLane() {
  // Tall enough for the shortest note to hold its name.
  const shortest = Math.min(...level.notes.map((n) => n.beats));
  pxPerBeat = Math.max(44, 24 / shortest);
  level.notes.forEach((note, i) => {
    blocks[i].style.bottom = `${note.start * pxPerBeat + 4}px`;
    blocks[i].style.height = `${note.beats * pxPerBeat - 4}px`;
  });
  for (const line of document.querySelectorAll(".phrase")) line.style.bottom = `${line.dataset.start * pxPerBeat}px`;
}

function showPosition(index) {
  const note = level.notes[Math.min(index, level.notes.length - 1)];
  scrollTo(note.start);
  level.notes.forEach((_, i) => {
    mark(i, "missed", false);
    mark(i, "done", i < index);
    mark(i, "current", i === index);
  });
}

/* ------------------------------------------------------------------ Screen */

function render(text = "", tone = "") {
  $("score").textContent = `${run.score} pts`;
  $("combo").textContent = `Combo ${run.combo}${multiplier(run.combo) > 1 ? ` (x${multiplier(run.combo)})` : ""}`;
  $("chrono").textContent = run.timeLeft === null ? (drill ? `${DRILL_SPEEDS[drill.step] * 100}% speed` : inTime() ? "In time" : "No clock") : `${run.timeLeft} s`;
  $("message").textContent = text;
  $("message").className = tone;
  $("progress").firstElementChild.style.width = `${(run.index / level.notes.length) * 100}%`;
  $("tempo").textContent = `${bpm} bpm`;

  if (!listening && !inTime()) showPosition(run.index);
  const hinted = (mode !== "virtuoso" || drill) && !listening && run.status === "playing" ? level.notes[run.index].midi : null;
  for (const [midi, { element }] of keys) element.classList.toggle("hint", midi === hinted);
}

function renderNames() {
  const hidden = mode === "virtuoso" && !drill;
  const shown = hidden ? NAMES.none : NAMES[names];
  $("names").textContent = NAMES[names].button;
  $("names").setAttribute("aria-label", `Note names: ${NAMES[names].button}`);
  $("names").hidden = hidden;
  for (const [midi, { element }] of keys) element.querySelector("span").textContent = shown.of(toPitch(midi));
  level.notes.forEach((note, i) => {
    blocks[i].textContent = shown.of(note.pitch);
    staveNotes[i].lastElementChild.textContent = shown.of(note.pitch);
  });
}

/* -------------------------------------------------------------------- Play */

function play(midi) {
  noteOn(toPitch(midi));
  if (inTime()) return playInTime(midi);
  if (listening) stopListening();
  if (run.status !== "playing") return;
  startClock();

  const event = press(run, toPitch(midi));
  if (event.type === "miss") {
    flash(midi, "wrong");
    const where = { normal: "Back to the start of the phrase", virtuoso: "Back to the start" }[mode];
    render(`Too ${event.direction}!${event.lost ? ` ${where}.` : ""}`, "bad");
    return;
  }

  flash(midi, "right");
  const praise = run.combo % 5 === 0 ? `${run.combo} in a row!` : "";
  render(praise, "good");
  if (event.type === "finished") {
    stopClock();
    showResultSoon();
  }
}

/* ------------------------------------------------------------- Rhythm mode */

function playInTime(midi) {
  if (listening) return restart(); // a key stops the demo, then the count-in starts
  if (frame === null || beat < musicStart() - 0.5) return; // free playing before the music starts
  const event = strike(run, toPitch(midi), beat, bpm);
  if (event.type === "ignored") return;
  if (event.type === "stray") {
    flash(midi, "wrong");
    return render("Not now!", "bad");
  }
  flash(midi, "right");
  mark(event.index, "done");
  render(event.type === "perfect" ? "Perfect!" : event.late ? "Good, a bit late" : "Good, a bit early", "good");
}

/** The beat where the count-in ends. */
const musicStart = () => (drill ? Math.floor(level.notes.find((note) => note.phrase === drill.phrase).start) : 0);

function startMusic() {
  const zero = musicStart();
  beat = zero - COUNT_IN - 0.5;
  let last = null;
  let ticked = Math.floor(beat);
  level.notes.forEach((_, i) => {
    mark(i, "missed", false);
    mark(i, "current", false);
    mark(i, "done", run.judged[i] === "skipped");
  });
  $("game").classList.add("moving");

  const step = (now) => {
    frame = requestAnimationFrame(step);
    // After a hidden tab or a long freeze, go on from where the music was.
    const elapsed = last === null || now - last > 500 ? 0 : (now - last) / 1000;
    last = now;
    beat += (elapsed * bpm) / 60;
    scrollTo(beat);

    if (Math.floor(beat) > ticked) {
      ticked = Math.floor(beat);
      click();
      if (ticked < zero) render(String(zero - ticked));
      else if (ticked === zero) render("Play!");
    }

    const lost = pass(run, beat, bpm);
    for (const index of lost) mark(index, "missed");
    if (lost.length) render("Missed", "bad");
    if (run.status === "finished") {
      stopMusic();
      if (drill) nextInDrill();
      else showResultSoon();
    }
  };
  frame = requestAnimationFrame(step);
}

function stopMusic() {
  cancelAnimationFrame(frame);
  frame = null;
}

/* Practise the hard bit: one phrase, slowly, then faster. */

function startDrill(phrase) {
  drill = { phrase, step: 0 };
  setBpm(Math.round(level.bpm * DRILL_SPEEDS[0]));
  restart();
}

function endDrill() {
  if (!drill) return;
  drill = null;
  setBpm(level.bpm);
}

function nextInDrill() {
  const { step } = drill;
  drill.step = nextDrillStep(step, run);
  if (drill.step === DRILL_SPEEDS.length) {
    drill.step = step;
    render("You've got it!", "good");
    return showResultSoon();
  }
  render(drill.step > step ? "Good! Now a little faster." : drill.step < step ? "Let's slow down." : "Once more!", "good");
  const ended = run;
  setTimeout(() => {
    if (run !== ended || !drill) return;
    setBpm(Math.round(level.bpm * DRILL_SPEEDS[drill.step]));
    restart();
  }, 1200);
}

/* ------------------------------------------------------- Clock and controls */

function startClock() {
  if (clock !== null || run.timeLeft === null) return;
  clock = setInterval(() => {
    if (listening || document.hidden) return;
    tick(run);
    $("chrono").textContent = `${run.timeLeft} s`;
    if (run.status === "timeout") {
      stopClock();
      showResult();
    }
  }, 1000);
}

function stopClock() {
  clearInterval(clock);
  clock = null;
}

function restart() {
  stopListening();
  stopClock();
  stopMusic();
  run = newRun();
  renderNames();
  $("game").classList.remove("moving");
  render(inTime() ? "Get ready" : "Your turn!");
  if (inTime()) startMusic();
}

/** Back to the player after the demo. */
function yourTurn() {
  if (inTime()) return restart();
  stopListening();
  render("Your turn!");
}

function setBpm(wanted) {
  bpm = Math.min(MAX_BPM, Math.max(MIN_BPM, wanted));
  setTempo(bpm);
  $("tempo").textContent = `${bpm} bpm`;
}

function toggleListening() {
  if (listening) return yourTurn();
  const notes = drill ? level.notes.filter((note) => note.phrase === drill.phrase) : level.notes;
  listening = startPlayback(
    notes,
    (note) => {
      if (!listening) return;
      showPosition(level.notes.indexOf(note));
      flash(note.midi, "right");
    },
    yourTurn
  );
  if (!listening) return render("The piano is still loading.");
  stopMusic();
  $("game").classList.remove("moving");
  $("piece_button").textContent = "Stop";
  render("Listen...");
  showPosition(level.notes.indexOf(notes[0]));
}

function stopListening() {
  if (listening) stopPlayback();
  listening = false;
  $("piece_button").textContent = "Listen";
}

/* ----------------------------------------------------------------- Dialogs */

function showIntro() {
  $("art").innerHTML = artHtml(level);
  $("intro_number").textContent = (isSong ? "My songs" : `Level ${level.number}, ${worlds.find((w) => w.id === level.world).title}`) + (easy ? ", easy version" : "");
  $("intro_title").textContent = level.title;
  $("intro_composer").textContent = level.composer;
  $("intro_story").textContent = level.story;
  $("intro_doubt").hidden = !mySong || !["medium", "low"].includes(level.confidence);
  if (mySong) $("fix").href = `./edit.html?song=${encodeURIComponent(mySong.id)}`;
  $("intro_credit").textContent = level.credit ? `Picture: ${level.credit}. The Met, public domain.` : "";
  $("intro_credit").hidden = !level.credit;
  $("intro_challenge").hidden = !challenge;
  if (challenge) $("intro_challenge").textContent = `A friend scored ${challenge.score} in ${MODES[challenge.mode].name} mode. Can you beat it?`;
  $("easy").hidden = !simpler || Boolean(challenge);
  $("easy").textContent = easy ? "Full version" : "Easy version";
  $("easy").href = `./game.html?level=${encodeURIComponent(level.id)}${easy ? "" : "&easy=1"}`;
  $("intro").returnValue = "";
  $("intro").showModal();
}

/** Let the last note ring, unless the player has already started again. */
function showResultSoon() {
  const ended = run;
  setTimeout(() => run === ended && showResult(), 900);
}

function showResult() {
  if (drill) return showDrillResult();
  const rhythm = mode === "rhythm";
  const stars = Math.min(easy ? EASY_STARS : 3, rhythm ? rhythmStars(run) : starsFor(run));
  const won = stars > 0;
  const isGuest = isSong && !mySong; // a friend's song, not kept yet
  const saved = won && !isGuest ? recordResult(window.localStorage, level.id, { stars, score: run.score, mode }) : null;
  const next = isSong ? undefined : levels[level.number]; // numbers start at 1, so this is the one after
  const nextOpen = next && (unlockAll || isOpen(loadProgress(window.localStorage), worlds, next.id));

  let text = won ? level.success : `You reached note ${run.furthest} of ${level.notes.length}. Practice mode has no clock.`;
  if (won && easy && stars === EASY_STARS) text += " Now try the full version for three stars.";
  else if (rhythm) text = rhythmAdvice(stars);
  else if (won && stars === 3) text += " And not one mistake!";
  else if (won && mode === "practice") text += " Play it in Normal mode to earn more stars.";
  else if (won && stars === 1) text += ` Make at most ${twoStarMistakes(level)} mistake${twoStarMistakes(level) > 1 ? "s" : ""} for two stars.`;
  else if (won) text += " Make no mistakes for three stars.";

  $("result_art").hidden = !won || !level.picture;
  if (level.picture) $("result_art").innerHTML = artHtml(level);
  $("result_stars").innerHTML = starsHtml(stars);
  $("result_title").textContent = !won ? (rhythm ? "Not yet" : "Time's up") : stars === 3 ? (rhythm ? "Right on the beat!" : "Perfect!") : "Level passed";
  $("result_text").textContent = text;
  $("result_numbers").innerHTML = [
    [saved?.newBest ? "New best score" : "Score", run.score],
    ["Best combo", run.bestCombo],
    ...(rhythm
      ? [["Perfect", run.perfect], ["Good", run.good], ["Missed", run.missed], ["Wrong keys", run.strays]]
      : [["Mistakes", run.mistakes]]),
  ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");

  const phrase = hardestPhrase(run);
  const mayShare = won && !window.claude; // a page inside claude.ai has no address to send
  const again = '<button id="again">Play again</button>' + (phrase === null ? "" : '<button id="drill">Practise the hard bit</button>');
  $("result_actions").innerHTML = won
    ? (nextOpen ? `<a class="button primary" href="./game.html?level=${next.id}">Next level</a>` : "") + again
      + (isGuest ? '<button id="keep">Keep this song</button>' : "") + (mayShare ? '<button id="share">Challenge a friend</button>' : "")
      + '<a class="button" href="./levels.html">Levels</a>'
    : again + '<a class="button" href="./levels.html">Levels</a>';
  $("again").addEventListener("click", () => $("result").close());
  $("share")?.addEventListener("click", share);
  $("keep")?.addEventListener("click", (e) => {
    saveSong(window.localStorage, challenge.level, challenge.level.asked);
    e.target.disabled = true;
    e.target.textContent = "Kept in My songs";
  });
  const beaten = challenge && challenge.mode === mode ? run.score - challenge.score : null;
  $("result_challenge").hidden = !challenge;
  $("result_challenge").textContent = !challenge ? ""
    : beaten === null ? `Play in ${MODES[challenge.mode].name} mode to take up the challenge.`
    : beaten > 0 ? `You beat your friend by ${beaten} points!`
    : beaten === 0 ? "A tie with your friend!" : `${-beaten} more points to catch your friend.`;
  $("drill")?.addEventListener("click", () => {
    $("result").close("drill");
    startDrill(phrase);
  });
  $("result").returnValue = "";
  $("result").showModal();
}

/** Send a link with this score: the phone's share sheet, else the clipboard, else the link itself. */
async function share() {
  const url = new URL(`./game.html${challengeHash({ level: fullLevel, score: run.score, mode, easy })}`, location.href).href;
  const text = `I scored ${run.score} on ${level.title}. Can you beat it?`;
  const status = $("result_challenge");
  try {
    if (navigator.share) return await navigator.share({ text, url });
    await navigator.clipboard.writeText(`${text} ${url}`);
    status.textContent = "Link copied. Send it to a friend.";
  } catch (error) {
    if (error.name === "AbortError") return; // the player closed the share sheet
    status.innerHTML = '<input readonly aria-label="Link to send">';
    status.firstChild.value = url;
    status.firstChild.select();
  }
  status.hidden = false;
}

function showDrillResult() {
  $("result_art").hidden = true;
  $("result_stars").innerHTML = "";
  $("result_title").textContent = "You've got it!";
  $("result_text").textContent = "You can play the hard bit at full speed. Now try the whole piece.";
  $("result_numbers").innerHTML = "";
  $("result_challenge").hidden = true;
  $("result_actions").innerHTML = '<button id="again" class="primary">Play the whole piece</button><a class="button" href="./levels.html">Levels</a>';
  $("again").addEventListener("click", () => $("result").close());
  $("result").returnValue = "";
  $("result").showModal();
}

function rhythmAdvice(stars) {
  const percent = `${Math.round(accuracy(run) * 100)}% in time.`;
  if (stars === 3) return `${percent} ${level.success}`;
  if (stars === 0) return `${percent} You need 40% to pass. Slow the music down with the − button.`;
  if (stars === 2 && run.slowed) return `${percent} Play it at ${level.bpm} bpm or faster for three stars.`;
  return `${percent} You need ${stars === 2 ? 85 : 65}% for ${stars === 2 ? "three" : "two"} stars.`;
}

/* ------------------------------------------------------------------- Input */

function listenToInput() {
  const held = new Map(); // pointer id or key code -> midi

  const down = (source, midi) => {
    if (held.has(source)) return;
    held.set(source, midi);
    keys.get(midi).element.classList.add("down");
    play(midi);
  };
  const up = (source) => {
    if (!held.has(source)) return;
    const midi = held.get(source);
    held.delete(source);
    keys.get(midi).element.classList.remove("down");
    noteOff(toPitch(midi));
  };

  $("piano").addEventListener("pointerdown", (e) => {
    const key = e.target.closest(".key");
    if (key && e.button === 0) down(e.pointerId, Number(key.dataset.midi));
  });
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, (e) => up(e.pointerId));

  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    const midi = shortcuts.get(e.code);
    if (midi === undefined) return;
    e.preventDefault();
    down(e.code, midi);
  });
  window.addEventListener("keyup", (e) => up(e.code));
  window.addEventListener("blur", () => [...held.keys()].forEach(up));

  $("piece_button").addEventListener("click", toggleListening);
  $("plus").addEventListener("click", () => setBpm(bpm + 10));
  $("minus").addEventListener("click", () => setBpm(bpm - 10));
  $("restart").addEventListener("click", () => {
    endDrill();
    restart();
  });
  $("view").addEventListener("click", () => {
    view = view === "falling" ? "stave" : "falling";
    saveSetting("view", view);
    renderView();
  });
  $("names").addEventListener("click", () => {
    const all = Object.keys(NAMES);
    names = all[(all.indexOf(names) + 1) % all.length];
    saveSetting("names", names);
    document.querySelector(`input[name="names"][value="${names}"]`).checked = true;
    renderNames();
  });

  $("intro").addEventListener("close", () => {
    mode = document.querySelector('input[name="mode"]:checked').value;
    saveSetting("mode", mode);
    names = document.querySelector('input[name="names"]:checked').value;
    saveSetting("names", names);
    endDrill();
    restart();
    if ($("intro").returnValue === "listen") toggleListening();
  });
  $("result").addEventListener("close", () => {
    if ($("result").returnValue !== "drill") showIntro();
  });
}

/* ------------------------------------------------------------------- Start */

function start() {
  document.title = `${level.title} - Bach to Bach`;
  document.documentElement.style.setProperty("--world", level.color);
  $("level_text").textContent = (isSong ? "My songs" : `Level ${level.number}`) + (easy ? ", easy version" : "");
  $("title_text").textContent = level.title;
  $("modes").insertAdjacentHTML("beforeend", Object.entries(MODES).map(([id, { name, rule }]) =>
    `<label><input type="radio" name="mode" value="${id}" ${id === mode ? "checked" : ""}><span>${name}</span><small>${rule}</small></label>`
  ).join(""));

  $("backdrop").hidden = !level.picture;
  if (level.picture) $("backdrop").innerHTML = artHtml(level) + artHtml(level);
  $("name_choices").insertAdjacentHTML("beforeend", Object.entries(NAMES).map(([id, { button }]) =>
    `<label><input type="radio" name="names" value="${id}" ${id === names ? "checked" : ""}><span>${button}</span></label>`
  ).join(""));
  buildPiano();
  buildLane();
  buildStave();
  layoutLane();
  renderView();
  renderNames();
  render();
  listenToInput();
  setTempo(bpm);
  loadPiano();
  showIntro();
}

window.addEventListener("hashchange", () => location.reload()); // another challenge link
if (isLocked) location.replace("./levels.html");
else start();
