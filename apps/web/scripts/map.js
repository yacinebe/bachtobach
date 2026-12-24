import { levels, worlds } from "./levels.js";
import { isOpen, loadProgress, starsOf, totalStars, updateUnlockAll } from "./progress.js";
import { rollSvg, starsHtml } from "./view.js";

function render() {
  const progress = loadProgress(window.localStorage);
  const all = updateUnlockAll(window.localStorage, location.search);
  const total = totalStars(progress, levels);
  const next = levels.find((l) => isOpen(progress, worlds, l.id) && !starsOf(progress, l.id));

  document.getElementById("total").innerHTML = `<span class="stars">★</span> ${total} of ${levels.length * 3}`;

  const card = (level) => {
    const open = all || isOpen(progress, worlds, level.id);
    const tag = open ? `a href="./game.html?level=${level.id}"` : "span";
    const crown = progress[level.id]?.virtuoso ? "Virtuoso" : "";
    return `<li><${tag} class="card ${open ? "" : "locked"} ${level === next ? "next" : ""}">
      ${rollSvg(level)}
      <div>
        <h3>${level.number}. ${level.title}</h3>
        <p>${level.composer}</p>
        <footer>${open ? starsHtml(starsOf(progress, level.id)) : "Locked"}<span>${level === next ? "Play next" : crown}</span></footer>
      </div>
    </${open ? "a" : "span"}></li>`;
  };

  document.getElementById("worlds").innerHTML = worlds
    .map((world) => {
      const missing = world.starsToOpen - total;
      const needs = missing > 0 && !all ? ` Opens with ${missing} more ${missing === 1 ? "star" : "stars"}.` : "";
      return `<section class="world" style="--world:${world.color}">
        <h2>${world.title}</h2>
        <p>${world.blurb}${needs}</p>
        <ul class="grid">${world.levels.map(card).join("")}</ul>
      </section>`;
    })
    .join("");
}

// Also runs when the browser's back button brings the page back from its cache.
window.addEventListener("pageshow", render);
