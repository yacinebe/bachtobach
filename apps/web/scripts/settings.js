// How the player likes to play. Chosen once on the level page, used for every song, and kept in this browser.

import { MODES } from "./engine.js";
import { NAMES } from "./view.js";

const NAME_HINTS = { letters: "Keys are named C D E F.", solfege: "Keys are named Do Ré Mi Fa.", none: "Keys have no names." };

const WHERE = "when you listen and in Rhythm mode. The other modes wait for you.";

/** Each setting: a label, and its values with the text to show and what it does. */
export const SETTINGS = {
  mode: {
    label: "Mode",
    values: Object.fromEntries(["practice", "normal", "rhythm", "virtuoso"].map((id) => [id, { text: MODES[id].name, hint: MODES[id].rule }])),
  },
  speed: {
    label: "Speed",
    values: {
      100: { text: "Normal", hint: `Each song's own speed, ${WHERE}` },
      80: { text: "Slow", hint: `80% of each song's own speed, ${WHERE}` },
      60: { text: "Very slow", hint: `60% of each song's own speed, ${WHERE}` },
      120: { text: "Fast", hint: `120% of each song's own speed, ${WHERE}` },
    },
  },
  version: {
    label: "Notes to play",
    values: {
      full: { text: "All notes", hint: "" },
      easy: { text: "Easy version", hint: "Fewer notes and black keys where possible, for up to two stars." },
      both: { text: "Both hands", hint: "The left hand adds a low note at the start of each bar, where the song has bars." },
    },
  },
  names: {
    label: "Note names",
    values: Object.fromEntries(Object.entries(NAMES).map(([id, { button }]) => [id, { text: button, hint: NAME_HINTS[id] }])),
  },
  view: {
    label: "Show as",
    values: { falling: { text: "Falling notes", hint: "" }, stave: { text: "Sheet music", hint: "" } },
  },
};

// What a new player starts with.
const DEFAULTS = { mode: "normal", speed: "100", version: "full", names: "letters", view: "falling" };

export function readSetting(storage, name) {
  try {
    const value = storage.getItem(`bachtobach.${name}`);
    return Object.hasOwn(SETTINGS[name].values, value) ? value : DEFAULTS[name];
  } catch {
    return DEFAULTS[name];
  }
}

export function saveSetting(storage, name, value) {
  try {
    storage.setItem(`bachtobach.${name}`, value);
  } catch {
    // Not saved, and that is fine.
  }
}
