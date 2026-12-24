// Small pieces of markup shared by the level map and the game.

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** For text that did not come from our own catalogue. */
export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** The melody as a piano roll, used as the picture of a level. */
export function rollSvg(level) {
  const midis = level.notes.map((n) => n.midi);
  const low = Math.min(...midis);
  const rows = Math.max(...midis) - low + 1;
  const bars = level.notes
    .map((n) => {
      const x = (n.start / level.beats) * 200;
      const width = Math.max(1.5, (n.beats / level.beats) * 200 - 1);
      const height = 80 / Math.max(rows, 8);
      const y = 80 - ((n.midi - low + 1) / rows) * (80 - (height > 8 ? 8 : 0));
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${Math.min(height, 8).toFixed(1)}" rx="1.5"/>`;
    })
    .join("");
  return `<svg class="roll" viewBox="0 0 200 84" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}

/** The picture of a level, or its melody when it has none. */
export const artHtml = (level) => (level.picture ? `<img class="photo" src="${level.picture}" alt=""${level.focus ? ` style="object-position: ${level.focus}"` : ""}>` : rollSvg(level));

export function starsHtml(count) {
  return `<span class="stars" role="img" aria-label="${count} of 3 stars">${"★".repeat(count)}<span class="off">${"★".repeat(3 - count)}</span></span>`;
}

const SOLFEGE = { C: "Do", D: "Ré", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
const letters = (pitch) => pitch.replace(/\d/, "");

/** The ways to name notes. The choice is kept in this browser as "bachtobach.names". */
export const NAMES = {
  letters: { button: "C D E F", short: "C D E", of: letters },
  solfege: { button: "Do Ré Mi Fa", short: "Do Ré Mi", of: (pitch) => letters(pitch).replace(/[A-G]/, (letter) => SOLFEGE[letter]) },
  none: { button: "No names", short: "No names", of: () => "" },
};
