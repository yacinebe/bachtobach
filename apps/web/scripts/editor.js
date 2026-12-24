// The page where a player corrects one of their own songs.

import { loadPiano, noteOff, noteOn, setTempo, startPlayback, stopPlayback } from "./audio.js";
import { addAfter, move, problem, readSteps, remove, stretch, toggleRest, writeSteps } from "./edit.js";
import { parsePiece, toPitch } from "./engine.js";
import { loadSongs, saveSong } from "./songs.js";
import { NAMES } from "./view.js";

const $ = (id) => document.getElementById(id);
const BEAT = 64; // pixels
const ROW = 14;

const song = loadSongs(window.localStorage).find((s) => s.id === new URLSearchParams(location.search).get("song"));

let steps = [];
let bpm = 0;
let chosen = 0;
let playing = false;
const past = []; // what Undo goes back to

function render(message = "") {
  const midis = steps.filter((s) => s.midi !== null).map((s) => s.midi);
  const low = Math.min(...midis) - 2;
  const high = Math.max(...midis) + 2;
  const row = (midi) => (high - midi) * ROW;
  const roll = $("roll");
  roll.style.setProperty("--height", `${row(low) + ROW}px`);

  let beat = 0;
  const parts = steps.map((step, i) => {
    const rest = step.midi === null;
    const name = rest ? "Silence" : nameOf(step.midi);
    const left = beat * BEAT;
    beat += step.beats;
    const line = step.ends && i < steps.length - 1 ? `<i style="left:${beat * BEAT}px"></i>` : "";
    return `<div role="option" id="step${i}" data-step="${i}" class="step ${rest ? "rest" : ""}" aria-selected="${i === chosen}"
      aria-label="${name}, ${beats(step.beats)}" style="left:${left}px;width:${step.beats * BEAT - 3}px;top:${rest ? row(low) : row(step.midi)}px"></div>${line}`;
  });
  const before = roll.scrollLeft;
  roll.innerHTML = `<div id="notes" style="width:${beat * BEAT}px">${parts.join("")}</div>`;
  roll.scrollLeft = before;
  roll.setAttribute("aria-activedescendant", `step${chosen}`);

  const step = steps[chosen];
  $("current").textContent = message || `Note ${chosen + 1} of ${steps.length}: ${step.midi === null ? "silence" : nameOf(step.midi)}, ${beats(step.beats)}`;
  $("current").className = message ? "bad" : "";
  $("tempo").textContent = `${bpm} bpm`;
  $("undo").disabled = !past.length;
  for (const name of ["up", "down"]) document.querySelector(`[data-do="${name}"]`).disabled = step.midi === null;
  document.querySelector('[data-do="rest"]').textContent = step.midi === null ? "Make it a note" : "Silence";
}

const beats = (count) => `${Number(count.toFixed(2))} ${count === 1 ? "beat" : "beats"}`;

function choose(index, sound = true) {
  chosen = Math.min(steps.length - 1, Math.max(0, index));
  render();
  $(`step${chosen}`).scrollIntoView({ block: "nearest", inline: "nearest" });
  if (sound) hear();
}

/** Named the way the player chose in the game, with the octave. */
function nameOf(midi) {
  const pitch = toPitch(midi);
  return localStorage.getItem("bachtobach.names") === "solfege" ? NAMES.solfege.of(pitch) + pitch.at(-1) : pitch;
}

let ringing = null;
function hear() {
  const { midi } = steps[chosen];
  if (ringing) noteOff(ringing);
  ringing = midi === null ? null : toPitch(midi);
  const pitch = ringing;
  if (!pitch) return;
  noteOn(pitch);
  setTimeout(() => {
    if (ringing === pitch) noteOff(pitch);
  }, 500);
}

const CHANGES = {
  up: () => [move(steps, chosen, 1), chosen],
  down: () => [move(steps, chosen, -1), chosen],
  longer: () => [stretch(steps, chosen, 1), chosen],
  shorter: () => [stretch(steps, chosen, -1), chosen],
  add: () => [addAfter(steps, chosen), chosen + 1],
  rest: () => [toggleRest(steps, chosen), chosen],
  remove: () => [remove(steps, chosen), Math.max(0, chosen - 1)],
};

function apply(name) {
  stop();
  if (name === "slower" || name === "faster") {
    const next = Math.min(200, Math.max(50, bpm + (name === "faster" ? 5 : -5)));
    if (next !== bpm) past.push({ steps, chosen, bpm });
    bpm = next;
    setTempo(bpm);
    return render();
  }
  const [next, index] = CHANGES[name]();
  if (next === steps) return;
  const wrong = problem(next);
  if (wrong) return render(wrong);
  past.push({ steps, chosen, bpm });
  steps = next;
  choose(index);
}

function undo() {
  if (!past.length) return;
  stop();
  ({ steps, chosen, bpm } = past.pop());
  setTempo(bpm);
  choose(chosen);
}

/* ------------------------------------------------------------------ Listen */

function listen() {
  if (playing) return stop();
  // parsePiece leaves the rests out, so keep the step each note comes from.
  const { notes } = parsePiece(writeSteps(steps));
  const at = steps.flatMap((step, i) => (step.midi === null ? [] : [i]));
  const all = notes.map((note, n) => ({ ...note, step: at[n] })).filter((note) => note.step >= chosen);
  if (!all.length) return;
  playing = startPlayback(all, ({ step }) => {
    document.querySelector(".playing")?.classList.remove("playing");
    $(`step${step}`).classList.add("playing");
    $(`step${step}`).scrollIntoView({ block: "nearest", inline: "nearest" });
  }, stop);
  if (!playing) return render("The piano is still loading.");
  $("listen").textContent = "Stop";
}

function stop() {
  if (playing) stopPlayback();
  playing = false;
  document.querySelector(".playing")?.classList.remove("playing");
  $("listen").textContent = "Listen from here";
}

function save() {
  stop();
  const saved = saveSong(window.localStorage, { ...song, bpm, piece: writeSteps(steps), confidence: "edited" }, song.asked);
  past.length = 0;
  location.href = `./game.html?level=${encodeURIComponent(saved.id)}`;
}

function start() {
  steps = readSteps(song.piece);
  bpm = song.bpm;
  $("title").textContent = song.title;
  setTempo(bpm);
  loadPiano();
  render();

  $("roll").addEventListener("click", (e) => {
    const step = e.target.closest("[data-step]");
    if (!step) return;
    // While it plays, a tap marks the wrong note and stops there.
    stop();
    choose(Number(step.dataset.step));
  });
  $("tools").addEventListener("click", (e) => {
    const button = e.target.closest("[data-do]");
    if (button) apply(button.dataset.do);
  });
  $("listen").addEventListener("click", listen);
  $("undo").addEventListener("click", undo);
  $("save").addEventListener("click", save);

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
      e.preventDefault();
      return undo();
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const onButton = document.activeElement?.matches("button, a");
    const action = {
      ArrowLeft: () => (stop(), choose(chosen - 1)),
      ArrowRight: () => (stop(), choose(chosen + 1)),
      ArrowUp: () => apply("up"),
      ArrowDown: () => apply("down"),
      Delete: () => apply("remove"),
      Space: onButton ? null : listen, // Space on a button presses the button
    }[e.code];
    if (!action) return;
    e.preventDefault();
    action();
  });
  window.addEventListener("beforeunload", (e) => {
    if (past.length) e.preventDefault();
  });
}

if (song) start();
else location.replace("./levels.html");
