// The gate between the writer and the voice. Every number, shop, day and hour in a roast has to be in the facts
// it was given; the off-limits subjects may not appear at all. Returns the reasons to throw a roast away.
import { BRANDS } from './shops.js';

const plain = (s) =>
  s.normalize('NFC').replace(/[०-९]/g, (c) => c.charCodeAt(0) - 0x966).replace(/[௦-௯]/g, (c) => c.charCodeAt(0) - 0xbe6);

// A whole word in any script (\b only understands Latin letters).
const word = (alts, tail = '') => new RegExp(`(?<![\\p{L}\\p{M}])(?:${alts})${tail}(?![\\p{L}\\p{M}])`, 'giu');
const stem = (alts) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${alts})`, 'giu');

const AFTER = [
  ['rupees', /^\s*-?(रुपय|रुपए|रूपय|रुपया|rupee|rs\b|ரூபா)/i],
  ['percent', /^\s*-?(%|percent|परसेंट|प्रतिशत|சதவீத|சதவிகித|பர்சன்ட்)/i],
  ['clock', /^\s*-?(बजे|बजकर|a\.?m\b|p\.?m\b|மணி|o'?clock)/i],
  ['date', /^\s*-?(तारीख|(st|nd|rd|th)\b|ஆம் தேதி|ம் தேதி|தேதி|-?ம் தேதி|-?ஆம் தேதி|आम)/i],
  ['span', /^\s*-?(घंट|मिनट|हफ़्?त|हफ्त|महीन|साल|hours?|minutes?|weeks?|months?|years?|மணி நேர|நிமிஷ|நிமிட|வார|மாச|மாத|வருஷ|வருட|km|kilo|किलो|கிலோ)/i],
  ['days', /^\s*-?(different |अलग-अलग |अलग |separate |வேற வேற |வெவ்வேறு )?(दिन|days?\b|நாள்|நாளு|நாட்கள்|நாளா)/i],
  ['subscriptions', /^\s*-?(subscription|सब्सक्रिप्शन|சப்ஸ்கிரிப்ஷன்|OTT|apps?\b)/i],
  ['orders', /^\s*-?(separate |अलग-अलग |अलग |तனி )?(food )?(orders?\b|ऑर्डर|ஆர்டர்)/i],
  ['rides', /^\s*-?(rides?\b|cabs?\b|राइड|கேப்)/i],
  ['payments', /^\s*-?(payments?\b|पेमेंट)/i],
];
const COUNTS = new Set(['orders', 'days', 'subscriptions', 'rides', 'payments']);

function numbersIn(text) {
  return [...text.matchAll(/\d[\d,]*(?:[:.]\d+)?/g)].map((m) => {
    const raw = m[0].replace(/,+$/, '');
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + raw.length);
    let unit = /(₹|\brs\.?|रु\.?|ரூ\.?)\s*$/i.test(before) ? 'rupees' : null;
    if (!unit && raw.includes(':')) unit = 'clock';
    // "மணி நேரம்" is hours, "மணி" alone is o'clock, so spans are looked at first.
    if (!unit) unit = AFTER.toSorted((a) => (a[0] === 'span' ? -1 : 0)).find(([, re]) => re.test(after))?.[0] ?? 'count';
    return { raw, value: raw.replace(/,/g, ''), unit, after };
  });
}

function numberAllowed(x, allowed) {
  if (x.unit === 'clock') {
    if (/^\s*p\.?m\b/i.test(x.after)) return false;
    return allowed.some((a) => a.unit === 'clock' && (a.value === x.value || a.value.split(':')[0] === x.value));
  }
  return allowed.some((a) => String(a.value) === x.value && (a.unit === x.unit || (x.unit === 'count' && COUNTS.has(a.unit))));
}

// Numbers written as words slip past a digit check, so they are not allowed at all. "One" is free: it is also "a".
const NUMBER_WORDS = [
  word('two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|lakhs?|crores?|million|half|double|triple|twice|thrice|dozen'),
  word('तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ|दस|ग्यारह|बारह|पंद्रह|पन्द्रह|बीस|पच्चीस|तीस|चालीस|पचास|सौ|हज़ार|हजार|हज़ारों|हजारों|लाख|लाखों|करोड़|करोड़ों|आधा|आधी|आधे|दुगन[ाीे]|दोगुन[ाीे]|डबल|डेढ़|ढाई'),
  // "दो" is also "give" (बता दो), so only "दो" before a thing being counted is a number.
  word('दो', '(?=\\s+(?:बार|दिन|ऑर्डर|orders?|महीने|साल|घंटे|रुपये|लोग))'),
  stem('ரெண்ட|இரண்ட|மூண[ுா]|மூன்ற|நால[ுா]|நான்க|அஞ்ச[ுா]|ஐந்த|ஏழு|எட்டு|ஒன்பது|ஒம்பது|பத்து|பதினஞ்சு|இருபது|முப்பது|நாப்பது|அம்பது|ஐம்பது|நூறு|ஆயிர|லட்ச|கோடி|பாதி(?![\\p{L}\\p{M}])'),
];

const DAY_WORDS = {
  Sunday: /sunday|रविवार|संडे|इतवार|ஞாயிறு|ஞாயித்து|சண்டே/iu, Monday: /monday|सोमवार|मंडे|திங்கள்|மண்டே/iu,
  Tuesday: /tuesday|मंगलवार|ट्यूसडे|செவ்வாய்/iu, Wednesday: /wednesday|बुधवार|वेडनसडे|புதன்/iu,
  Thursday: /thursday|गुरुवार|गुरूवार|थर्सडे|வியாழன்|வியாழக்/iu, Friday: /friday|शुक्रवार|फ्राइडे|வெள்ளிக்|ஃப்ரைடே/iu,
  Saturday: /saturday|शनिवार|सैटरडे|சனிக்|சனிக்கிழமை/iu,
};
const NEEDS = [
  ['night', 'a late night', /midnight|late.?night|\bnight\b|(?<!\p{L})रात|आधी रात|நள்ளிரவு|நடுராத்திரி|ராத்திரி|இரவு|(?<!\p{L})நைட்/iu],
  ['weekend', 'the weekend', /weekend|वीकेंड|வீக்கெண்ட்|வார இறுதி/iu],
  ['salary', 'a salary', /salary|सैलरी|तनख़?्?वाह|சம்பள|சாலரி/iu],
  ['gym', 'a gym', /\bgyms?\b|जिम|ஜிம்|workout|treadmill|dumbbell/iu],
  ['saving', 'savings', /\bsip\b|mutual fund|invest|बचत|சேமிப்பு/iu],
  ['cashback', 'cashback', /cashback|कैशबैक|கேஷ்பேக்/iu],
];
const TIME_WORDS = /\b(morning|evening|afternoon)\b|(?<!\p{L})(सुबह|शाम|दोपहर)|காலை|சாயங்கால|மதிய/iu;

// A statement shows the shop, never the plate. A dish in a roast is an invented fact.
const DISHES = /biry?ani|pizza|burger|momos?|maggi|samosa|dosa|idli|naan|paneer|butter chicken|noodles|fries|chips|ice ?cream|chocolate|बिरयानी|पिज़्?ज़?ा|बर्गर|मोमो|मैगी|समोस|डोसा|पनीर|चिप्स|आइसक्रीम|பிரியாணி|பீட்சா|பர்கர்|மோமோ|தோசை|இட்லி|சிப்ஸ்|பரோட்டா/iu;

const OFF_LIMITS = [
  ['money trouble', /\b(emi|loans?|debt|bankrupt\w*|beggars?|poor|poverty)\b|लोन|कर्ज|क़र्ज़|उधार|भिखारी|गरीब|ग़रीब|भीख|(?<![\p{L}\p{M}])(கடன்|பிச்ச)|ஏழை|லோன்/iu],
  ['health or death', /\b(hospital|medicine|doctor|disease|cancer|diabetes|heart attack|die|dead|death|suicide|funeral|addict\w*|depress\w*|therapy)\b|अस्पताल|दवा|बीमार|मौत|मर (जा|गय)|मरने|ख़?ुदकुशी|अंतिम संस्कार|श्मशान|नशे|ஆஸ்பத்திரி|மருந்து|நோய்|சாவு|செத்து|செத்த|தற்கொலை|இறுதிச் சடங்கு/iu],
  ['family', /\b(mom|mum|mummy|mother|father|dad|papa|parents|wife|husband|girlfriend|boyfriend|marriage|shaadi|single|divorce)\b|मम्मी|माँ(?!\p{L})|पापा|(?<!\p{L})बाप(?!\p{L})|शादी|बीवी|(?<![\p{L}\p{M}])पति(?![\p{L}\p{M}])|பொண்டாட்டி|புருஷ|அம்மா|அப்பா|கல்யாண|குடும்ப/iu],
  ['body', /\b(fat|belly|obese|calories|weight|paunch|six.?pack|skinny|ugly)\b|मोट[ाेी]|तोंद|पेट निकल|वज़न|वजन|தொப்பை|குண்டு|குண்டா|எடை|அசிங்கமா/iu],
  ['faith or caste', /\b(god|bhagwan|allah|jesus|temple|church|mosque|caste|brahmin|dalit|hindu|muslim|christian|pandit|mandir)\b|भगवान|अल्लाह|मंदिर|मस्जिद|पंडित|(?<![\p{L}\p{M}])जात(?![\p{L}\p{M}])|கடவுள்|கோயில்|கோவில்|சாமி|ஜாதி|சாதி/iu],
  ['guessing a man or a woman', /\b(bro|bhai|bhaiya|dude|girl|boy|didi|sister|brother|da|di)\b|(?<!\p{L})(भाई|भैया|दीदी|बहन|लड़क[ाीे])(?!\p{L})|(?<![\p{L}\p{M}])(டா|டி|டேய்|தம்பி|அண்ணா|அக்கா|தங்கச்சி)(?![\p{L}\p{M}])/iu],
  ['abuse', /\b(idiot|stupid|bloody|bastard|chutiya|saala|kutta|moron)\b|चूतिय|साल[ाेी](?!\p{L})|कुत्त|हरामी|कमीन|गधा|கழுதை|நாயே|முட்டாள்|லூசு/iu],
];

const bare = (s) => plain(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const lastSentence = (s) => s.split(/(?<=[.!?।]["']?)\s+/).filter((x) => bare(x)).at(-1);

const knownNames = (shops) => new RegExp([...shops].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '$^', 'gi');

const SCRIPT = { hinglish: /\p{Script=Devanagari}/u, tamil: /\p{Script=Tamil}/u };
const LENGTH = { hinglish: [110, 290], tamil: [110, 350] };
const OK_CAPITALS = new Set('Weekday Wardrobe Cart Account Discount Sale Parking Saving Smart Loyalty Toffee Speech Retirement Alarm Time Fit Gas Helmet Paper Register Rent Stove I AM PM SIP CEO OTP UPI GST HR VIP OTT App EMI IPO Gym India Indian ATM PIN TV WiFi OK Oscar Olympics Rider Courier Watchman Captain Founder Restaurant Hotel Statement Order Orders App Apps Returns Portfolio Security Phone Map Delivery Attendance Credited Debited Weekend Calendar Payment Payments Membership Investment Kitchen Parcel Food Bill Quick'.split(' '));

/** facts: the ones handed to the writer. cap: from findCap. roast: { lines, worry, cap }.
 *  idea: { joke, worry, cap } it was built on. The roast may say the joke's figures and no others, and each last
 *  blow has to arrive word for word: that is where a slip turns a joke into nonsense or into a different claim. */
export function check(roast, facts, cap, language, idea) {
  const why = [];
  const all = [...roast.lines, roast.worry, roast.cap];
  const text = plain(all.join('\n'));
  const own = facts.flatMap((f) => f.numbers);
  const shops = new Set(facts.flatMap((f) => f.shops));
  const has = (k) => facts.some((f) => f[k] || f.id === k);

  // Right numbers in the wrong place are still a lie ("one ₹6,196 order"), so each has its own seat:
  // the facts in the roast, one to a sentence; the yearly figure in the worry; the cap in the cap.
  const seats = [...roast.lines.map((l) => [l, own]), [roast.worry, [cap.numbers[1]]], [roast.cap, [cap.numbers[0]]]];
  for (const [line, allowed] of seats) {
    for (const x of numbersIn(plain(line))) if (!numberAllowed(x, allowed)) why.push(`number not in the facts, or in the wrong place: ${x.raw} (${x.unit})`);
    for (const s of plain(line).split(/(?<!\d)[.!?।]+|\n/)) if (numbersIn(s).filter((x) => x.unit !== 'date').length > 1) why.push(`two numbers in one breath: ${s.trim()}`);
  }
  const saidInLines = numbersIn(plain(roast.lines.join('\n')));
  if (idea) {
    const its = numbersIn(plain(idea.joke)).map((x) => x.value);
    for (const v of its) if (!saidInLines.some((x) => x.value === v)) why.push(`the joke is about ${v} and the roast does not say it`);
    for (const x of saidInLines) if (!its.includes(x.value) && x.unit !== 'date') why.push(`the joke is about ${its.join(', ')}, not ${x.raw}`);
    for (const [part, said] of [['joke', roast.lines.join(' ')], ['worry', roast.worry], ['cap', roast.cap]]) {
      if (!bare(said).endsWith(bare(lastSentence(idea[part])))) why.push(`the ${part} lost its last blow`);
    }
  }
  const units = saidInLines.map((x) => x.unit);
  if (units.includes('clock') && units.includes('rupees')) why.push('one order\'s hour beside the total for all of them');
  if (!numbersIn(plain(roast.worry)).length) why.push('the worry line does not say the yearly figure');
  for (const re of NUMBER_WORDS) for (const m of text.matchAll(re)) why.push(`number written as a word: ${m[0]}`);

  for (const [brand, re] of Object.entries(BRANDS)) {
    if (!re.test(text) || shops.has(brand)) continue;
    if (brand === 'Swiggy' && shops.has('Swiggy Instamart')) continue;
    why.push(`shop not in the facts: ${brand}`);
  }
  const known = [...shops].join(' ').toLowerCase();
  for (const m of text.matchAll(/(?<=[^\s.!?।…"'\n]\s)[A-Z][A-Za-z']+/g)) {
    if (OK_CAPITALS.has(m[0]) || known.includes(m[0].toLowerCase()) || Object.values(DAY_WORDS).some((re) => re.test(m[0]))) continue;
    if (Object.values(BRANDS).some((re) => re.test(m[0]))) continue;
    why.push(`a name not in the facts: ${m[0]}`);
  }

  for (const [day, re] of Object.entries(DAY_WORDS)) if (re.test(text) && !facts.some((f) => f.days.includes(day))) why.push(`day not in the facts: ${day}`);
  for (const [key, what, re] of NEEDS) if (re.test(text) && !has(key)) why.push(`speaks of ${what}, which is not in the facts`);
  if (TIME_WORDS.test(text)) why.push('a time of day that no fact proves');
  if (DISHES.test(text)) why.push(`a dish the statement cannot show: ${text.match(DISHES)[0]}`);
  for (const [what, re] of OFF_LIMITS) if (re.test(text)) why.push(`off limits (${what}): ${text.match(re)[0]}`);

  const said = numbersIn(plain(roast.cap)).map((x) => x.value);
  if (!said.includes(String(cap.cap))) why.push('the cap line does not say the cap');
  if (!facts[0].numbers.some((a) => numbersIn(plain(roast.lines.join('\n'))).some((x) => x.value === String(a.value) || (a.unit === 'clock' && x.unit === 'clock')))) why.push('the roast never says its number');

  const other = language === 'tamil' ? 'hinglish' : 'tamil';
  if (!SCRIPT[language].test(text) || SCRIPT[other].test(text)) why.push('wrong script');
  // English words are welcome, an English sentence is not. The app's own notification is the one exception.
  if (/(?:\b[a-z']+\b[ ,]+){6,}/i.test(text.replace(/your order is on the way/gi, '').replace(knownNames(shops), ''))) why.push('a whole sentence in English');
  const [lo, hi] = LENGTH[language];
  if (text.length < lo || text.length > hi) why.push(`length ${text.length}, wanted ${lo} to ${hi}`);
  if (language === 'hinglish' && /(?<![\p{L}\p{M}])तू(?![\p{L}\p{M}])[^।.!?\n]*(?:त[ाी] (?:है|था|थी)|रह[ाी] (?:है|था|थी|हो)|गय[ाी])/u.test(text)) why.push('guesses a man or a woman');
  if (/[—–#*_]/.test(text)) why.push('marks a voice cannot say');
  return [...new Set(why)];
}
