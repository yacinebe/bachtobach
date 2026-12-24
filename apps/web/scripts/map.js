import { MAX_SIZE, readBackup, writeBackup } from "./backup.js";
import { levels, worlds } from "./levels.js";
import { isOpen, loadProgress, setUnlockAll, starsOf, totalStars, updateUnlockAll } from "./progress.js";
import { readSetting, saveSetting, SETTINGS } from "./settings.js";
import { deleteSong, KeyNeeded, loadSongs, makeSong, readKey, saveKey, saveSong } from "./songs.js";
import { artHtml, escapeHtml, starsHtml } from "./view.js";

const $ = (id) => document.getElementById(id);

function renderSettings(changed = "mode") {
  $("choices").innerHTML = Object.entries(SETTINGS).map(([name, { label, values }]) => {
    const chosen = readSetting(window.localStorage, name);
    const options = Object.entries(values).sort(name === "speed" ? ([a], [b]) => a - b : () => 0)
      .map(([value, { text }]) => `<option value="${value}" ${value === chosen ? "selected" : ""}>${text}</option>`);
    return `<label>${label}<select name="${name}">${options.join("")}</select></label>`;
  }).join("");
  showHint(changed);
}

const showHint = (name) => ($("choices_hint").textContent = SETTINGS[name].values[readSetting(window.localStorage, name)].hint);

$("choices").addEventListener("change", ({ target }) => {
  saveSetting(window.localStorage, target.name, target.value);
  showHint(target.name);
});

function render() {
  const progress = loadProgress(window.localStorage);
  const all = updateUnlockAll(window.localStorage, location.search);
  const total = totalStars(progress, levels);
  const next = levels.find((l) => isOpen(progress, worlds, l.id) && !starsOf(progress, l.id));

  $("total").innerHTML = `<span class="stars">★</span> ${total} of ${levels.length * 3}`;

  $("unlock").textContent = all ? "Lock levels again" : "Unlock all levels";
  $("unlock").dataset.on = all;

  const card = (level, open) => {
    const tag = open ? `a href="./game.html?level=${encodeURIComponent(level.id)}"` : "span";
    const crown = progress[level.id]?.virtuoso ? "Virtuoso" : "";
    return `<${tag} class="card ${open ? "" : "locked"} ${level === next ? "next" : ""}">
      ${artHtml(level)}
      <div>
        <h3>${level.number ? `${level.number}. ` : ""}${escapeHtml(level.title)}</h3>
        <p>${escapeHtml(level.composer)}</p>
        <footer>${open ? starsHtml(starsOf(progress, level.id)) : "Locked"}<span>${level === next ? "Play next" : crown}</span></footer>
      </div>
    </${open ? "a" : "span"}>`;
  };

  const songs = loadSongs(window.localStorage);
  $("key_info").hidden = !readKey();
  $("mine").hidden = !songs.length;
  $("mine").querySelector("ul").innerHTML = songs
    .map((song) => `<li>${card(song, true)}
      <div class="tools" data-id="${escapeHtml(song.id)}">
        <a class="button" href="./edit.html?song=${encodeURIComponent(song.id)}" aria-label="Fix a note in ${escapeHtml(song.title)}">Fix a note</a>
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

$("unlock").addEventListener("click", () => {
  setUnlockAll(window.localStorage, $("unlock").dataset.on !== "true");
  // From now on the button decides, not the address.
  history.replaceState(null, "", location.pathname + location.hash);
  render();
});

/* -------------------------------------------------------- To another device */

// A page inside claude.ai may not save files.
$("backup").hidden = Boolean(window.claude);

$("backup_save").addEventListener("click", async () => {
  const file = new File([writeBackup(window.localStorage)], "bach-to-bach.json", { type: "application/json" });
  // On a phone, the share sheet can send it straight to the other device.
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  $("backup_status").textContent = "Saved as bach-to-bach.json. Open it here on your other device.";
});

$("backup_open").addEventListener("click", () => $("backup_file").click());

$("backup_file").addEventListener("change", async ({ target }) => {
  const [file] = target.files;
  if (!file) return;
  try {
    if (file.size > MAX_SIZE) throw new Error("This is not a file from Bach to Bach.");
    const added = readBackup(window.localStorage, await file.text());
    renderSettings();
    render();
    $("backup_status").textContent = `Done. ${added} ${added === 1 ? "song" : "songs"} added, and your best stars kept.`;
  } catch (error) {
    $("backup_status").textContent = error.message;
  }
  target.value = ""; // so the same file can be opened again
});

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
    if (error instanceof KeyNeeded) askForKey(error.message, () => make(title, previous));
    status.textContent = error.message || "The song engine is not answering. Try again later.";
  } finally {
    clearInterval(timer);
    making = false;
    buttons().forEach((b) => (b.disabled = false));
  }
}

function askForKey(reason, then) {
  const dialog = $("key_dialog");
  $("key_reason").textContent = reason;
  $("key").value = "";
  dialog.returnValue = "";
  dialog.onclose = () => {
    const key = $("key").value.trim();
    $("key").value = "";
    if (dialog.returnValue !== "save" || !key) return;
    saveKey(key, $("key_remember").checked);
    render();
    then();
  };
  dialog.showModal();
}

$("key_forget").addEventListener("click", () => {
  saveKey("");
  render();
});

$("maker").addEventListener("submit", (event) => {
  event.preventDefault();
  make($("song").value.trim());
});

// Disabled in the page, so nobody submits the form before this script can answer.
$("maker").querySelector("button").disabled = false;

$("mine").addEventListener("click", (event) => {
  const button = event.target.closest("[data-do]");
  if (!button) return;
  const song = loadSongs(window.localStorage).find((s) => s.id === button.parentElement.dataset.id);
  if (!song) return;
  if (button.dataset.do === "again" && song.confidence === "edited" && button.textContent === "Make again") {
    button.textContent = "Lose your fixes?";
  } else if (button.dataset.do === "again") {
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
window.addEventListener("pageshow", () => {
  renderSettings();
  render();
});
