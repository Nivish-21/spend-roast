// Which of Sarvam's voices says a roast, and how. The same settings for a live roast and a recorded one.
import { speak } from './sarvam.js';
import { spoken } from './writer.js';

export const VOICES = {
  hinglish: ['ratan_hi_latenight', 'vipul_hi_social', 'chirag_hi_social'],
  tamil: ['aravind_ta_ads', 'gokul_ta_narration', 'meenakshi_ta_narration'],
};
const CODE = { hinglish: 'hi-IN', tamil: 'ta-IN' };
const HOW = { pace: 1.12, temperature: 0.8 };

export const LANGUAGES = Object.keys(VOICES);
/** The voice to put first, when one has been chosen. Its language always speaks with it; the other language keeps all of its own. */
export const FIRST_VOICE = process.env.FIRST_VOICE || null;
if (FIRST_VOICE && !Object.values(VOICES).flat().includes(FIRST_VOICE)) throw new Error(`FIRST_VOICE has to be one of ${Object.values(VOICES).flat().join(', ')}`);
export const anyVoice = (language, random = Math.random, first = FIRST_VOICE) => (VOICES[language].includes(first) ? first : VOICES[language][Math.floor(random() * VOICES[language].length)]);

/** keep: true only for the three invented people. A real person's roast is spoken and forgotten. */
export const say = (roast, language, speaker, keep) => speak({ keep, text: spoken(roast), speaker, language: CODE[language], ...HOW });
