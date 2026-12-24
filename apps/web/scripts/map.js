import { levels, worlds } from "./levels.js";
import { isOpen, loadProgress, starsOf, totalStars, updateUnlockAll } from "./progress.js";
import { deleteSong, loadSongs, makeSong, saveSong } from "./songs.js";
import { escapeHtml, rollSvg, starsHtml } from "./view.js";

const $ = (id) => document.getElementById(id);

function render() {
  const progress = loadProgress(window.localStorage);
  const all = updateUnlockAll(window.localStorage, location.search);
  const total = totalStars(progress, levels);
  const next = levels.find((l) => isOpen(progress, worlds, l.id) && !starsOf(progress, l.id));

  $("total").innerHTML = `<span class="stars">★</span> ${total} of ${levels.length * 3}`;

  const card = (level, open) => {
    const tag = open ? `a href="./game.html?level=${encodeURIComponent(level.id)}"` : "span";
    const crown = progress[level.id]?.virtuoso ? "Virtuoso" : "";
    return `<${tag} class="card ${open ? "" : "locked"} ${level === next ? "next" : ""}">
      ${rollSvg(level)}
      <div>
        <h3>${level.number ? `${level.number}. ` : ""}${escapeHtml(level.title)}</h3>
        <p>${escapeHtml(level.composer)}</p>
        <footer>${open ? starsHtml(starsOf(progress, level.id)) : "Locked"}<span>${level === next ? "Play next" : crown}</span></footer>
      </div>
    </${open ? "a" : "span"}>`;
  };

  const songs = loadSongs(window.localStorage);
  $("mine").hidden = !songs.length;
  $("mine").querySelector("ul").innerHTML = songs
    .map((song) => `<li>${card(song, true)}
      <div class="tools" data-id="${escapeHtml(song.id)}">
        <button data-do="again" aria-label="Make ${escapeHtml(song.title)} again">Make again</button>
        <button data-do="delete" aria-label="Delete ${escapeHtml(song.title)}">Delete</button>
      </div></li>`)
    .join("");

  $("worlds").innerHTML = worlds
    .map((world) => {
      const missing = world.starsToOpen - total;
      const needs = missing > 0 && !all ? ` Opens with ${missing} more ${missing === 1 ? "star" : "stars"}.` : "";
      return `<section class="world" style="--world:${world.color}">
        <h2>${world.title}</h2>
        <p>${world.blurb}${needs}</p>
        <ul class="grid">${world.levels.map((level) => `<li>${card(level, all || isOpen(progress, worlds, level.id))}</li>`).join("")}</ul>
      </section>`;
    })
    .join("");
}

/* ------------------------------------------------------- Song name to level */

let making = false;

async function make(title, previous) {
  if (making) return;
  making = true;
  const buttons = () => document.querySelectorAll("#maker button, .tools button");
  buttons().forEach((b) => (b.disabled = true));

  const started = Date.now();
  const status = $("maker_status");
  const show = () => {
    const seconds = Math.round((Date.now() - started) / 1000);
    const step = seconds < 8 ? "Looking for the song" : seconds < 30 ? "Finding the notes" : "Checking the melody bar by bar";
    status.textContent = `${step}... ${seconds} s`;
  };
  show();
  const timer = setInterval(show, 1000);

  try {
    const song = saveSong(window.localStorage, await makeSong(title, previous), title);
    location.href = `./game.html?level=${encodeURIComponent(song.id)}`;
    status.textContent = `${song.title} is ready.`;
  } catch (error) {
    status.textContent = error.message || "The song engine is not answering. Try again later.";
  } finally {
    clearInterval(timer);
    making = false;
    buttons().forEach((b) => (b.disabled = false));
  }
}

$("maker").addEventListener("submit", (event) => {
  event.preventDefault();
  make($("song").value.trim());
});

$("mine").addEventListener("click", (event) => {
  const button = event.target.closest("[data-do]");
  if (!button) return;
  const song = loadSongs(window.localStorage).find((s) => s.id === button.parentElement.dataset.id);
  if (!song) return;
  if (button.dataset.do === "again") {
    $("maker").scrollIntoView({ block: "center" });
    make(song.asked, song.piece);
  } else if (button.textContent === "Delete") {
    button.textContent = "Really delete?";
  } else {
    deleteSong(window.localStorage, song.id);
    render();
  }
});

// Also runs when the browser's back button brings the page back from its cache.
window.addEventListener("pageshow", render);
