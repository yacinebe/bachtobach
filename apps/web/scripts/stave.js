// The melody on a treble stave, as SVG. No DOM in here.
// Units: the five lines are 10 apart, the top one is at y = 0.

import { isBarLine, keyOf, meterOf, signature, spell, splitAtBars } from "./score.js";

const MIDDLE = 4 * 7 + 6; // B4, on the middle line

/** Height of a note: each step is half a gap. */
export const noteY = (midi, fifths = 0) => 20 - (spell(midi, fifths).step - MIDDLE) * 5;

// Written lengths. `head` is open or full, `flags` counts the hooks, `dot` adds half.
const VALUES = [
  { beats: 6, open: true, stem: false, flags: 0, dot: true },
  { beats: 4, open: true, stem: false, flags: 0 },
  { beats: 3, open: true, stem: true, flags: 0, dot: true },
  { beats: 2, open: true, stem: true, flags: 0 },
  { beats: 1.5, open: false, stem: true, flags: 0, dot: true },
  { beats: 1, open: false, stem: true, flags: 0 },
  { beats: 0.75, open: false, stem: true, flags: 1, dot: true },
  { beats: 0.5, open: false, stem: true, flags: 1 },
  { beats: 1 / 3, open: false, stem: true, flags: 1, triplet: true },
  { beats: 0.25, open: false, stem: true, flags: 2 },
];

/** The closest written length. */
export const valueOf = (beats) =>
  VALUES.reduce((best, value) => (Math.abs(Math.log(beats / value.beats)) < Math.abs(Math.log(beats / best.beats)) ? value : best));

/** Split a silence into written rests, longest first. */
export function restsIn(beats) {
  const rests = [];
  for (const length of [4, 2, 1, 0.5, 0.25]) {
    while (beats >= length - 0.02) {
      rests.push(length);
      beats -= length;
    }
  }
  return rests;
}

const spacing = (beats) => 30 + 22 * Math.min(beats, 4);

function restSvg(x, beats) {
  if (beats >= 2) return `<rect x="${x - 6}" y="${beats === 4 ? 10 : 15}" width="12" height="5"/>`;
  if (beats === 1) return `<path class="line thick" d="M${x - 3} 6l7 9q-7 5 0 13q-9-3-6 6"/>`;
  const hook = (y) => `<circle cx="${x - 3}" cy="${y}" r="2.6"/><path class="line" d="M${x - 3} ${y + 2}q5 1 8-3"/>`;
  return `${hook(13)}${beats === 0.25 ? hook(21) : ""}<path class="line" d="M${x + 5} 12L${x} ${beats === 0.25 ? 36 : 30}"/>`;
}

const SIGNS = {
  "#": (x, y) => `<path class="line" d="M${x - 2} ${y - 8}v18M${x + 2} ${y - 10}v18M${x - 5} ${y - 2}l10-3M${x - 5} ${y + 5}l10-3"/>`,
  b: (x, y) => `<path class="line" d="M${x - 3} ${y - 13}V${y + 5}q8-4 7-8t-7 0"/>`,
  n: (x, y) => `<path class="line" d="M${x - 3} ${y - 10}V${y + 4}l6-2M${x + 3} ${y + 10}V${y - 4}l-6 2"/>`,
};

function noteSvg(x, y, beats, sign) {
  const { open, stem, flags, dot, triplet } = valueOf(beats);
  const down = y <= 20;
  const parts = [];
  for (let line = 50; line <= y; line += 10) parts.push(`<path class="ledger" d="M${x - 11} ${line}h22"/>`);
  for (let line = -10; line >= y; line -= 10) parts.push(`<path class="ledger" d="M${x - 11} ${line}h22"/>`);
  if (sign) parts.push(SIGNS[sign](x - 15, y));
  parts.push(`<ellipse class="${open ? "open" : ""}" cx="${x}" cy="${y}" rx="6.4" ry="4.4" transform="rotate(-20 ${x} ${y})"/>`);
  if (stem) {
    const sx = down ? x - 6 : x + 6;
    const end = down ? y + 34 : y - 34;
    parts.push(`<path class="line" d="M${sx} ${y}V${end}"/>`);
    for (let i = 0; i < flags; i++) {
      const fy = down ? end - i * 8 : end + i * 8;
      parts.push(`<path class="line thick" d="M${sx} ${fy}q2 ${down ? -8 : 8} 9 ${down ? -13 : 13}"/>`);
    }
    if (triplet) parts.push(`<text class="small" x="${sx}" y="${down ? end + 11 : end - 4}">3</text>`);
  }
  if (dot) parts.push(`<circle cx="${x + 12}" cy="${y % 10 ? y : y - 5}" r="2"/>`);
  return parts.join("");
}

const barLine = (x) => `<path class="bar" d="M${x} 0v40"/>`;

/** The curve that joins the two halves of a note held over a bar line. */
const tie = (from, to, y) => {
  const side = y <= 20 ? -1 : 1; // away from the stem
  return `<path class="line" d="M${from + 5} ${y + side * 8}Q${(from + to) / 2} ${y + side * 17} ${to - 5} ${y + side * 8}"/>`;
};

/**
 * Draw a level's melody. Returns the scrolling part as SVG, one <g data-note="i"> per note, the place of
 * each note, and the highest and lowest point used. `bar` and `pickup` are optional: without them, no bar lines.
 */
export function drawMelody({ notes, bar, pickup }) {
  const fifths = keyOf(notes);
  const inKey = signature(fifths);
  const xs = [];
  const parts = [];
  const ys = notes.map((note) => noteY(note.midi, fifths));
  let top = Math.min(-18, Math.min(...ys) - 42);
  const labels = Math.max(68, Math.max(...ys) + 26);
  let x = 0;
  let signs = {}; // written since the last bar line, by height
  const cross = (beat) => {
    if (!isBarLine(beat, bar, pickup)) return;
    parts.push(barLine(x - 16));
    x += 12;
    signs = {};
  };
  const rest = (start, beats) => {
    for (const part of splitAtBars(start, beats, bar, pickup)) {
      cross(start);
      for (const length of restsIn(part)) {
        parts.push(restSvg(x, length));
        x += spacing(length);
      }
      start += part;
    }
  };

  if (bar) rest(0, notes[0].start);
  notes.forEach((note, i) => {
    const before = notes[i - 1];
    cross(note.start);
    if (before && before.phrase !== note.phrase) {
      // A breath between phrases. Without bars, a sign lasts until here.
      parts.push(`<path class="line" d="M${x - 20} -12q5 4 0 10"/>`);
      if (!bar) signs = {};
    }

    const { letter, sign, step } = spell(note.midi, fifths);
    const usual = signs[step] ?? (inKey.includes(letter) ? (fifths > 0 ? "#" : "b") : "");
    const written = sign === usual ? "" : sign || "n";
    signs[step] = sign;
    if (written && i) x += 10;
    xs.push(x);

    let svg = "";
    let start = note.start;
    let held = null;
    for (const part of splitAtBars(note.start, note.beats, bar, pickup)) {
      if (held !== null) {
        svg += barLine(x - 16);
        x += 12;
        signs = {};
        svg += tie(held, x, ys[i]);
      }
      svg += noteSvg(x, ys[i], part, held === null ? written : "");
      held = x;
      x += spacing(part);
      start += part;
    }
    parts.push(`<g data-note="${i}">${svg}<text x="${xs[i]}" y="${labels}"></text></g>`);

    const next = notes[i + 1];
    if (next) rest(start, next.start - start);
  });
  parts.push(`${barLine(x - 8)}<path class="bar thick" d="M${x - 3} 0v40"/>`);

  // Some air, so that a wide screen shows more notes ahead.
  const air = Math.max(0, 155 - (labels + 8 - top)) / 2;
  top -= air;
  return { svg: parts.join(""), xs, end: x, top, bottom: labels + 8 + air, fifths };
}

/* Where the signs of a key signature are written, in the usual order. */
const SIGNATURE_Y = { "#": [0, 15, -5, 10, 25], b: [20, 5, 25, 10, 30] };

/** What stays at the left of the stave: clef, key and time signature. `width` is the room it takes. */
export function drawHeader(fifths, bar) {
  const sign = fifths > 0 ? "#" : "b";
  let svg = `<g transform="translate(24 0)">${CLEF}</g>`;
  let width = 44;
  signature(fifths).forEach((_, i) => (svg += SIGNS[sign](48 + i * 9, SIGNATURE_Y[sign][i])));
  if (fifths) width += Math.abs(fifths) * 9 + 2;
  if (bar) {
    const [beats, unit] = meterOf(bar);
    svg += `<text class="meter" x="${width + 8}" y="18">${beats}</text><text class="meter" x="${width + 8}" y="38">${unit}</text>`;
    width += 18;
  }
  return { svg, width };
}

/** Where the music is at `beat`, sliding from one note to the next. */
export function xAt(notes, { xs, end }, beat) {
  if (beat <= notes[0].start) return xs[0] + (beat - notes[0].start) * 52;
  let i = notes.findLastIndex((note) => note.start <= beat);
  const last = i === notes.length - 1;
  const until = last ? notes[i].start + notes[i].beats : notes[i + 1].start;
  const to = last ? end : xs[i + 1];
  return xs[i] + (to - xs[i]) * Math.min(1, (beat - notes[i].start) / (until - notes[i].start));
}

const CLEF =
  '<path class="clef" d="M1 30C-6 28-4 18 4 19C14 20 15 36 3 39C-11 41-15 24-5 13C2 5 10-2 8-13C6-22 0-16 0-6C0 8 7 34 7 47C7 57-5 58-6 50"/><circle cx="-3.5" cy="49.5" r="3.2"/>';
