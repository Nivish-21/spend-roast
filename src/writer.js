// Sarvam 105B writes; check.js decides whether anyone gets to hear it.
import { askJson } from './sarvam.js';
import { check } from './check.js';
import { IDEAS } from './ideas.js';

const LANGUAGE = {
  hinglish: `Language: Hinglish exactly as young people in Mumbai, Delhi and Bengaluru talk. Hindi words in Devanagari, English words in Latin letters, mixed inside one sentence. Speak to them as "तू". Never bookish Hindi: not "भोजन", "व्यय", "निवेश", "नातेदार".
Never guess whether they are a man or a woman. So nothing like "तू करता है", "तू करती है", "तू गया", "तू सोचता". Use "तूने ... किया", "तुझे ...", "तेरा ...", or make the app, the shop, the rider or the money the subject.`,
  tamil: `Language: spoken Chennai Tamil exactly as friends talk, never written or news Tamil. Tamil words in Tamil script, English words in Latin letters, mixed inside one sentence. Speak to them as "நீ / உன்". Spoken forms only: போட்ட, வந்திருக்கு, இருக்கு, பண்ணிட்ட, இல்ல, தான், வேற, அவங்களுக்கு. Not "உள்ளது", "செய்தாய்", "உனது", "மற்றும்".
Never use "டா", "டி" or any word that guesses whether they are a man or a woman.`,
};

// About other invented people and other shops, so nothing here can be copied into a real answer without failing the check.
const EXAMPLES = {
  hinglish: [
    ['Facts: Ordered from Myntra 21 times. More than ₹84,000 a year. Cap ₹3,500.',
      { plan: 'A courier so used to returns that he asks before leaving; worry is the rent of a trial room, cap gives him a day off.', lines: ['Myntra से 21 orders.', 'Courier वाला अब bell नहीं बजाता।', 'सीधा पूछता है, "रखना है, या आज भी सिर्फ़ try करना है?"'], worry: 'इसी speed से साल के ₹84,000 से ज़्यादा, बस trial room का किराया।', cap: 'अगले महीने Myntra पे ₹3,500, बस। Courier वाले को भी छुट्टी चाहिए।' }],
    ['Facts: 11 Zepto orders under ₹50. More than ₹62,000 a year. Cap ₹2,500.',
      { plan: 'Someone ordering tiny things only to have a visitor; worry is a fee for not getting up, cap says nobody is coming.', lines: ['₹50 से कम के 11 orders.', 'सामान तो बहाना था।', 'तुझे बस ये देखना था कि कोई तेरे लिए आता है या नहीं।'], worry: 'साल भर में ₹62,000 से ज़्यादा, सिर्फ़ उठकर न जाने की fees.', cap: 'अगले महीने Zepto पे ₹2,500। कोई नहीं आएगा, खुद उठना पड़ेगा।' }],
  ],
  tamil: [
    ['Facts: Ordered from Myntra 21 times. More than ₹84,000 a year. Cap ₹3,500.',
      { plan: 'A courier so used to returns that he asks before leaving; worry is the rent of a trial room, cap gives him a day off.', lines: ['Myntra-ல 21 orders.', 'Courier-காரர் இப்பல்லாம் bell அடிக்கிறதே இல்ல.', '"வச்சுக்கப் போறியா, இல்ல இன்னைக்கும் சும்மா try தானா?"-ன்னு தான் கேக்குறாரு.'], worry: 'இதே speed-ல போனா வருஷத்துக்கு ₹84,000-க்கு மேல.. trial room வாடகை மட்டும்.', cap: 'அடுத்த மாசம் Myntra-க்கு ₹3,500 தான். Courier-காரருக்கும் leave வேணும்ல.' }],
    ['Facts: 11 Zepto orders under ₹50. More than ₹62,000 a year. Cap ₹2,500.',
      { plan: 'Someone ordering tiny things only to have a visitor; worry is a fee for not getting up, cap says nobody is coming.', lines: ['₹50-க்கும் கம்மியா 11 orders.', 'பொருள் எல்லாம் சும்மா சாக்கு.', 'உனக்காக யாராவது வர்றாங்களான்னு பாக்கணும், அவ்ளோதான்.'], worry: 'வருஷத்துக்கு ₹62,000-க்கு மேல.. எந்திரிச்சு போகாததுக்கு fees.', cap: 'அடுத்த மாசம் Zepto-க்கு ₹2,500 தான். யாரும் வரமாட்டாங்க, நீயே எந்திரி.' }],
  ],
};

const system = (language) => `You write savage spoken roasts of one person's spending. A voice reads your words aloud in about 15 seconds.
The listener must laugh and then go quiet, because it is exact and it is true. Mild is a failure. Advice is a failure. Reading the numbers back is a failure. It should feel like someone read their statement over their shoulder and said the thing they hoped nobody would notice.

You get the facts and one joke, with an ending for the worry line and for the cap line. They are good: keep the picture, and keep the last sentence of each word for word. Your work is to make it one piece that sounds said, not written: the shop's name, the fact that opens it, the breath, the beat before the blow.
- First line: the plain fact with its number, said flat, as if reading out a charge. Then the joke. Its last word is where it hurts, so nothing may come after it.
- The number must mean in the roast exactly what it means in the fact. A total for many orders is never the price of one. A time belongs to one order, the latest one.
- In "lines" say every figure the joke has, each in its own short sentence, and no other number at all.
- Never explain the joke and never add a second one.
- No stock jokes: no crying wallet, no "RIP savings", no Ambani, no brand ambassador, no shareholder, no fixed deposit in the stomach.

Hard rules. A roast that breaks one is deleted:
- Numbers only from the facts, in digits, exactly as written, with ₹ before every amount of money. Never write a number as a word. Never add, divide, round or estimate.
- Name only the shops, days and times in the facts. Never say what dish or item was bought: nobody knows.
- Roast the habit. Never the body, health, parents, partner, faith, caste, gender, income, loans or debts. Nobody dies, falls ill or begs. No swear words.
- No emoji, hashtags, long dashes or stage directions.

Shape of each roast:
- "lines": 3 or 4 short lines, at most 180 letters together. No yearly figure and no cap here.
- "worry": one line that turns cold: more than the yearly figure in a year, naming the habit from the facts, then the ending given. At most 90 letters.
- "cap": the order for next month: the habit, not more than the cap in rupees, then the ending given. At most 90 letters. It is a limit: say it as one ("से ऊपर नहीं", "-க்கு மேல கூடாது"), never as something to look forward to.

${LANGUAGE[language]}

In "plan", say in one short English sentence which fact opens it and which word lands last. Then write.

Examples about somebody else, for the level of sting. Never reuse their jokes:
${EXAMPLES[language].map(([facts, r]) => `${facts}\n${JSON.stringify(r)}`).join('\n')}`;

// ₹195,000 and ₹195000 both become ₹1,95,000: the voice reads the commas.
const tidy = (s) => String(s).trim().replace(/₹\s*(\d[\d,]*\d|\d)/g, (_, x) => `₹${Number(x.replace(/,/g, '')).toLocaleString('en-IN')}`);

// The writer sees only the figures its joke is about. One it never saw is one it cannot misuse.
const figures = (s) => s.match(/\d[\d,:]*\d|\d/g) ?? [];
const needed = (fact, joke) => fact.say.filter((s) => figures(s).some((x) => figures(joke).includes(x)));

// An idea names its own figure, so "people leave that much as a tip" can only be about the right one.
const fill = (idea, slots) => idea.replace(/\{(\w+)\}/g, (_, k) => slots[k]);

const schema = {
  type: 'object', additionalProperties: false, required: ['plan', 'lines', 'worry', 'cap'],
  properties: { plan: { type: 'string' }, lines: { type: 'array', items: { type: 'string' } }, worry: { type: 'string' }, cap: { type: 'string' } },
};

/** One roast around one idea, with the reasons it failed the check (none means it may be spoken), or null. */
export async function draft({ facts, cap, language, idea, temperature }) {
  const joke = fill(idea.joke, facts[0].slots);
  const user = `Facts (all of them true, nothing else is known):
${facts.flatMap((f) => needed(f, joke)).map((s) => `- ${s}`).join('\n')}
- ${cap.worrySay}
- ${cap.capSay}

The habit, as people say it: ${cap.spoken[language]}
The joke: ${joke}
How the worry line can end: ${idea.worry}
How the cap line can end: ${idea.cap}`;
  const r = await askJson({ system: system(language), user, name: 'roast', schema, temperature });
  if (!Array.isArray(r?.lines) || !r.worry || !r.cap) return null; // cut short, or not the shape asked for
  const roast = { lines: r.lines.map(tidy), worry: tidy(r.worry), cap: tidy(r.cap) };
  return { ...roast, facts: facts.map((f) => f.id), why: joke, why: check(roast, facts, cap, language, { ...idea, joke }) };
}

export { IDEAS };
export const spoken = (r) => [...r.lines, r.worry, r.cap].map((s) => s.trim()).join('\n');
