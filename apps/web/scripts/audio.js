// Piano sound and the "Listen" playback. Uses the global Tone from game.html.

// One sample every three semitones. Tone.Sampler bends them to fill the gaps.
const SAMPLED = ["C", "D#", "F#", "A"];
const OCTAVES = [2, 3, 4, 5, 6];

let sampler;
let events = [];

export function loadPiano() {
  if (!window.Tone) return Promise.resolve(false);
  const urls = {};
  for (const octave of OCTAVES) {
    for (const name of SAMPLED) urls[name + octave] = `${name.replace("#", "s")}${octave}.mp3`;
  }
  return new Promise((resolve) => {
    const loading = new Tone.Sampler(urls, () => {
      sampler = loading;
      resolve(true);
    }, "./samples/piano/").toMaster();
  });
}

const wake = () => {
  if (window.Tone && Tone.context.state !== "running") Tone.context.resume();
};

export function noteOn(pitch) {
  wake();
  sampler?.triggerAttack(pitch);
}

export function noteOff(pitch) {
  sampler?.triggerRelease(pitch);
}

/** One tick of the metronome. */
export function click() {
  if (!window.Tone) return;
  wake();
  const now = Tone.context.currentTime;
  const oscillator = Tone.context.createOscillator();
  const gain = Tone.context.createGain();
  oscillator.frequency.value = 1100;
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  oscillator.connect(gain);
  gain.connect(Tone.context.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.06);
}

export function setTempo(bpm) {
  if (window.Tone) Tone.Transport.bpm.value = bpm;
}

/** Play the melody, or some notes of it, from its first note. Times are in ticks, so the tempo can change while it plays. */
export function startPlayback(notes, onNote, onEnd) {
  if (!sampler) return false;
  wake();
  stopPlayback();
  const ticks = (beats) => `${Math.round(beats * Tone.Transport.PPQ)}i`;
  const from = notes[0].start;
  const last = notes.at(-1);
  events = notes.map((note) =>
    Tone.Transport.schedule((time) => {
      sampler.triggerAttackRelease(note.pitch, (note.beats * 60) / Tone.Transport.bpm.value, time);
      Tone.Draw.schedule(() => onNote(note), time);
    }, ticks(note.start - from))
  );
  events.push(Tone.Transport.schedule((time) => Tone.Draw.schedule(onEnd, time), ticks(last.start + last.beats - from)));
  Tone.Transport.start("+0.1");
  return true;
}

export function stopPlayback() {
  if (!window.Tone) return;
  Tone.Transport.stop();
  events.forEach((id) => Tone.Transport.clear(id));
  events = [];
  Tone.Draw.cancel();
}
