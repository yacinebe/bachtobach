// The melody on a treble stave, as SVG. No DOM in here.
// Units: the five lines are 10 apart, the top one is at y = 0. Only sharps are used, and each one is written out.

const LETTERS = "CCDDEFFGGAAB";
const STEP_OF = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

/** Height of a note: B4 is the middle line, and each step is half a gap. */
export function noteY(midi) {
  const step = (Math.floor(midi / 12) - 1) * 7 + STEP_OF[LETTERS[midi % 12]];
  return 20 - (step - (4 * 7 + 6)) * 5;
}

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

function noteSvg(x, midi, beats, sharp) {
  const y = noteY(midi);
  const { open, stem, flags, dot, triplet } = valueOf(beats);
  const down = y <= 20;
  const parts = [];
  for (let line = 50; line <= y; line += 10) parts.push(`<path class="ledger" d="M${x - 11} ${line}h22"/>`);
  for (let line = -10; line >= y; line -= 10) parts.push(`<path class="ledger" d="M${x - 11} ${line}h22"/>`);
  if (sharp) parts.push(`<path class="line" d="M${x - 17} ${y - 8}v18M${x - 13} ${y - 10}v18M${x - 20} ${y - 2}l10-3M${x - 20} ${y + 5}l10-3"/>`);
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

/**
 * Draw a melody. Returns the scrolling part as SVG, one <g data-note="i"> per note, the place of
 * each note, and the highest and lowest point used.
 */
export function drawMelody(notes, isSharp) {
  const xs = [];
  const parts = [];
  const ys = notes.map((note) => noteY(note.midi));
  let top = Math.min(-18, Math.min(...ys) - 42);
  const labels = Math.max(62, Math.max(...ys) + 26);
  let x = 0;
  notes.forEach((note, i) => {
    xs.push(x);
    const next = notes[i + 1];
    parts.push(`<g data-note="${i}">${noteSvg(x, note.midi, note.beats, isSharp(note.midi))}<text x="${x}" y="${labels}"></text></g>`);
    x += spacing(note.beats);
    if (!next) return;
    for (const rest of restsIn(next.start - note.start - note.beats)) {
      parts.push(restSvg(x, rest));
      x += spacing(rest);
    }
    if (isSharp(next.midi)) x += 10;
    // A breath between phrases.
    if (next.phrase !== note.phrase) parts.push(`<path class="line" d="M${x - 20} -12q5 4 0 10"/>`);
  });
  // Some air, so that a wide screen shows more notes ahead.
  const air = Math.max(0, 155 - (labels + 8 - top)) / 2;
  top -= air;
  return { svg: parts.join(""), xs, end: x, top, bottom: labels + 8 + air };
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

export const CLEF =
  '<path class="clef" d="M1 30C-6 28-4 18 4 19C14 20 15 36 3 39C-11 41-15 24-5 13C2 5 10-2 8-13C6-22 0-16 0-6C0 8 7 34 7 47C7 57-5 58-6 50"/><circle cx="-3.5" cy="49.5" r="3.2"/>';
