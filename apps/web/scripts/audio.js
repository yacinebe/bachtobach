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

export function setTempo(bpm) {
  if (window.Tone) Tone.Transport.bpm.value = bpm;
}

/** Play the melody from the start. Times are in ticks, so the tempo can change while it plays. */
export function startPlayback(level, onNote, onEnd) {
  if (!sampler) return false;
  wake();
  stopPlayback();
  const ticks = (beats) => `${Math.round(beats * Tone.Transport.PPQ)}i`;
  events = level.notes.map((note, index) =>
    Tone.Transport.schedule((time) => {
      sampler.triggerAttackRelease(note.pitch, (note.beats * 60) / Tone.Transport.bpm.value, time);
      Tone.Draw.schedule(() => onNote(index), time);
    }, ticks(note.start))
  );
  events.push(Tone.Transport.schedule((time) => Tone.Draw.schedule(onEnd, time), ticks(level.beats)));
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
