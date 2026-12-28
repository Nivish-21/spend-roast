// One audio element for the whole visit. Phones only let a sound start from a tap, so the tap that asks for a roast also
// plays a blink of silence on this element, and the voice that arrives seconds later is then allowed on it.
import { pauses, timeWords } from './timing.js';

const RATE = 16_000;
const audio = new Audio();
audio.preload = 'auto';

/** A tenth of a second of silence, as a WAV. */
function silence() {
  const n = 800;
  const b = new DataView(new ArrayBuffer(44 + n));
  const put = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  put(0, 'RIFF'); b.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); put(36, 'data'); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
}
const quiet = silence();

/** Call straight from the tap, before anything is awaited. */
export function wake() {
  audio.src = quiet;
  audio.play().catch(() => {}); // refused: the roast is still shown, and the play button is there
}

const speed = (lines) => { const letters = lines.join(' ').length; return Math.max(10, letters / 13); }; // seconds, when there is no voice to measure

/** Loads a clip and works out when each word is said. dataUrl null: the same timings on a silent clock. */
export async function load(dataUrl, lines) {
  if (!dataUrl) return { voice: false, length: speed(lines) + 0.5, words: timeWords(lines, { start: 0.3, end: speed(lines), found: [] }) };
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const src = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })); // kept for the visit: Back and Forward can ask for it again
  let heard = null;
  let length = speed(lines);
  try {
    const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.buffer.slice(0));
    heard = pauses(sound.getChannelData(0), sound.sampleRate);
    length = sound.duration;
  } catch { heard = { start: 0.1, end: length, found: [] }; } // it may still play; the words then follow by length alone
  audio.src = src;
  return { voice: true, src, length, words: timeWords(lines, heard) };
}

/** Runs the roast. tick(seconds) is called every frame, done() at the end. If the phone refuses the sound, the same
 *  timings run on the clock and refused() is told. Returns stop(). */
export function play(clip, { tick, done, refused }) {
  let clock = null; // the moment a silent run began
  let over = false;
  const now = () => (clock === null ? audio.currentTime : (performance.now() - clock) / 1000);
  const goSilent = () => { clock = performance.now(); refused?.(); };
  if (clip.voice && audio.src !== clip.src) audio.src = clip.src; // another roast was asked for in between
  if (clip.voice) { audio.currentTime = 0; audio.play().catch(goSilent); } else clock = performance.now();
  const frame = () => {
    if (over) return;
    const t = now();
    tick(t);
    if (clock === null ? audio.ended : t >= clip.length) { over = true; done?.(); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => { over = true; audio.pause(); };
}
