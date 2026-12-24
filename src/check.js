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
  word('two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|lakhs?|crores?|millions?|half|double|triple|twice|thrice|dozens?'),
  // All of one to a hundred. "दो" is also "give", but these roasts say "तू", and "तू" gives with "दे".
  word('दो|तीन|चार|पांच|पाँच|छह|छः|छे|सात|आठ|नौ|दस|ग्यारह|बारह|तेरह|चौदह|पंद्रह|पन्द्रह|सोलह|सत्रह|अठारह|उन्नीस|बीस|इक्कीस|बाईस|तेईस|चौबीस|पच्चीस|छब्बीस|सत्ताईस|अट्ठाईस|उनतीस|तीस|इकतीस|बत्तीस|तैंतीस|चौंतीस|पैंतीस|छत्तीस|सैंतीस|अड़तीस|उनतालीस|चालीस|इकतालीस|बयालीस|तैंतालीस|चौवालीस|पैंतालीस|छियालीस|सैंतालीस|अड़तालीस|उनचास|पचास|इक्यावन|बावन|तिरपन|चौवन|पचपन|छप्पन|सत्तावन|अट्ठावन|उनसठ|साठ|इकसठ|बासठ|तिरसठ|चौंसठ|पैंसठ|छियासठ|सड़सठ|अड़सठ|उनहत्तर|सत्तर|इकहत्तर|बहत्तर|तिहत्तर|चौहत्तर|पचहत्तर|छिहत्तर|सतहत्तर|अठहत्तर|उनासी|अस्सी|इक्यासी|बयासी|तिरासी|चौरासी|पचासी|छियासी|सत्तासी|अट्ठासी|नवासी|नब्बे|इक्यानवे|बानवे|तिरानवे|चौरानवे|पचानवे|पंचानवे|छियानवे|सत्तानवे|अट्ठानवे|निन्यानवे|सौ|सैकड़ों|हज़ार|हजार|हज़ारों|हजारों|लाख|लाखों|करोड़|करोड़ों|आधा|आधी|आधे|दर्जन|दर्जनों|दुगन[ाीे]|दोगुन[ाीे]|डबल|डेढ़|ढाई|पौने|सवा'),
  stem('ரெண்ட|இரண்ட|மூண[ுா]|மூன்ற|நால[ுா]|நான்க|அஞ்ச[ுா]|ஐந்த|ஆறு|ஆறா|ஏழு|ஏழா|எட்டு|எட்டா|ஒன்பத|ஒம்பத|பத்து|பத்தா|பதின|பதிமூ|பன்னி|பன்னெ|பன்னண்ட|பத்தொ|இருபத|இருவத|முப்பத|நாப்பத|நாற்ப|அம்பத|ஐம்பத|அறுபத|அறுவத|எழுபத|எழுவத|எண்ப|தொண்ணூ|நூறு|நூத்த|நூற்ற|இருநூ|முந்நூ|நாநூ|ஐநூ|அறுநூ|ஆயிர|லட்ச|கோடி|பாதி(?![\\p{L}\\p{M}])'),
];

const DAY_WORDS = {
  Sunday: /sunday|\bsun\b|(?<!\p{L})रवि(?!\p{L})|रविवार|संडे|इतवार|ஞாயிறு|ஞாயித்து|சண்டே/iu, Monday: /monday|\bmon\b|सोमवार|मंडे|திங்கள்|மண்டே/iu,
  Tuesday: /tuesday|\btues?\b|मंगलवार|ट्यूसडे|செவ்வாய்/iu, Wednesday: /wednesday|\bwed\b|बुधवार|वेडनसडे|புதன்/iu,
  Thursday: /thursday|\bthu(rs)?\b|गुरुवार|गुरूवार|थर्सडे|வியாழன்|வியாழக்/iu, Friday: /friday|\bfri\b|शुक्रवार|फ्राइडे|வெள்ளிக்|ஃப்ரைடே/iu,
  Saturday: /saturday|\bsat\b|(?<!\p{L})शनि(?!\p{L})|शनिवार|सैटरडे|சனிக்|சனிக்கிழமை/iu,
};
const NEEDS = [
  ['night', 'a late night', /midnight|late.?night|\bnight\b|(?<!\p{L})रात|आधी रात|நள்ளிரவு|நடுராத்திரி|ராத்திரி|இரவு|(?<!\p{L})நைட்/iu],
  ['weekend', 'the weekend', /weekend|वीकेंड|வீக்கெண்ட்|வார இறுதி/iu],
  ['salary', 'a salary', /salary|सैलरी|तनख़?्?वाह|சம்பள|சாலரி/iu],
  ['gym', 'a gym', /\bgyms?\b|जिम|ஜிம்|workout|treadmill|dumbbell/iu],
  ['saving', 'savings', /\bsip\b|mutual fund|invest|बचत|சேமிப்பு/iu],
  ['cashback', 'cashback', /cashback|कैशबैक|கேஷ்பேக்/iu],
];
// "बजे" and "மணி" with no figure in front are an hour said in words.
const BARE_HOUR = /(?<!\d\s?-?)(बजे|बजकर|மணி|o'?clock)/iu;
const TIME_WORDS = /\b(morning|evening|afternoon|noon|dawn|sunrise|sunset)\b|(?<!\p{L})(सुबह|सवेरे|भोर|शाम|दोपहर)|விடிய|விடிகாலை|காலை|சாயங்கால|மதிய/iu;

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

// Longest first, so "Swiggy Instamart" goes before "Swiggy".
const knownNames = (shops) => new RegExp([...shops].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '$^', 'gi');

const SCRIPT = { hinglish: /\p{Script=Devanagari}/u, tamil: /\p{Script=Tamil}/u };
const LENGTH = { hinglish: [110, 290], tamil: [110, 350] };
const wordsIn = (s) => (plain(s).toLowerCase().match(/[a-z][a-z']*|[\p{L}\p{M}]+/gu) ?? []).map((w) => w.replace(/'s$|'$/g, ''));
const DAY_SAID = {
  Sunday: ['रविवार', 'संडे', 'ஞாயிற்றுக்கிழமை', 'ஞாயிறு'], Monday: ['सोमवार', 'திங்கட்கிழமை', 'திங்கள்'], Tuesday: ['मंगलवार', 'செவ்வாய்க்கிழமை'],
  Wednesday: ['बुधवार', 'புதன்கிழமை'], Thursday: ['गुरुवार', 'வியாழக்கிழமை'], Friday: ['शुक्रवार', 'வெள்ளிக்கிழமை'], Saturday: ['शनिवार', 'சனிக்கிழமை'],
};
const EVERYDAY = new Set((`a i the of on in at to for and or not no yes only just one is was it this that my your am rs
order orders ordered delivery deliver delivered rider riders food app apps phone phones screen map message messages notification notifications bill bills
payment payments paid pay cash upi account statement balance month monthly year yearly week weekly weekday weekdays weekend weekends day days daily
time times late last first latest new old next same small smallest big cheap cheapest costly expensive free extra total online shopping cart sale discount offer
swipe click tap scroll zoom refresh update status address home house room kitchen gas stove fridge lift gate register watchman security bell door street signal traffic
helmet bike car auto ride rides cab cabs captain driver otp busy leave attendance present absent punch entry
money budget plan control limit cap saving savings save saved invest investment sip returns return refund cashback reward points tip salary credited debit debited
subscription subscriptions series show shows movie watch gym membership member fitness fit exercise workout trainer class receipt
separate single full empty half-day normal regular customer service party friend friends family-pack group chat reply seen call missed voice
smart serious famous perfect simple easy hard real fake sorry please thanks hello hi ok okay wow super great nice best
life problem solution excuse reason habit routine style level speed pace rate count number list alarm sleep mood tension relax chill
come go going done start stop open close wait waiting ready sure enough again
का की के को से में पे पर ने है हैं था थी थे हो और या तो ही भी बस ये वो यह वह इस उस इसे उसे इसी उसी इन उन कि जो जब तब अब फिर अभी कभी नहीं मत ना न हाँ क्या कौन कहाँ क्यों कैसे कितना कितने कितनी इतना इतने इतनी
तू तूने तुझे तेरा तेरी तेरे तुझसे खुद अपना अपनी अपने सब सारे सारा सारी कुछ कोई किसी एक बार हर पूरा पूरी पूरे बाकी सिर्फ़ सिर्फ ज़्यादा कम थोड़ा थोड़ी बहुत साथ बाद पहले पास दूर अंदर बाहर ऊपर नीचे वाला वाली वाले वालों
रात वक़्त वक्त बजे सो रहा रही रहे पता चला चली चुका चुकी निकला महीने महीना पैसे पैसा खर्च खर्चा उड़ाए उड़ाया खाना खाने मँगाया मँगाए मंगाया मंगाए घर आया आए आई गया दिया दिए दी किया किए की लिया लिए ली आता जाता देखा देख बोला बोल पूछा बचाए बचाया बचत कमाया कमाए रुपये आख़िरी आखिरी सबसे सस्ती छोटा छोटी बड़ा बड़ी तारीख तक अलग दुनिया लोग इंसान नाम
நீ உன் உனக்கு உன்ன உனக்காக நான் அது இது அந்த இந்த அங்க இங்க அவரு அவருக்கு அவங்க எல்லாம் எல்லாமே தான் மட்டும் கூட ஆனா அப்புறம் அப்போ இப்போ இன்னும் இனிமே ஒரு ஒரே ஒண்ணு யாரும் யாரோ என்ன ஏன் எப்படி எவ்ளோ இவ்ளோ அவ்ளோ இல்ல ஆமா வேற
ல க்கு க்குள்ள அ ஆ உம் ன்னு னு யும் வும் ஆன ஓட கிட்ட இருந்து மேல கீழ முன்னாடி மாதிரி மாசம் மாசத்துல காசு செலவு சாப்பாடு வீடு வீட்ல போட்ட போட்டிருக்க பண்ண பண்ணிருக்க பண்ணிட்ட பண்ணியிருக்க பண்ற பண்ணது வந்திருக்கு வந்துச்சு வந்தாரு வந்து போச்சு போயிருக்கு போகுது இருக்கு இருக்க இருந்துச்சு குடுத்த வாங்கின வாங்கிருக்க கட்டின
தடவ தடவை தடவையும் சின்ன பெரிய ஆள் பேரு ரொம்ப கொஞ்சம் சும்மா நேரத்துல நேரம் கடைசி தனி தனியா`).normalize('NFC').split(/\s+/));

/** facts: the ones handed to the writer. cap: from findCap. roast: { lines, worry, cap }.
 *  idea: { joke, worry, cap } it was built on. The roast may say the joke's figures and no others, and each last
 *  blow has to arrive word for word: that is where a slip turns a joke into nonsense or into a different claim. */
export function check(roast, facts, cap, language, idea) {
  const why = [];
  const all = [...roast.lines, roast.worry, roast.cap];
  const shops = new Set(facts.flatMap((f) => f.shops));
  const names = knownNames(shops);
  const whole = plain(all.join('\n'));
  // A shop the facts allow may be called Burger King or Bhai Bhai Hotel. Its own name is never the offence.
  const hide = (s) => plain(s).replace(names, '☐');
  const text = whole.replace(names, '☐');
  const own = facts.flatMap((f) => f.numbers);
  const has = (k) => facts.some((f) => f[k] || f.id === k);

  // Right numbers in the wrong place are still a lie ("one ₹6,196 order"), so each has its own seat:
  // the facts in the roast, one to a sentence; the yearly figure in the worry; the cap in the cap.
  const seats = [...roast.lines.map((l) => [l, own]), [roast.worry, [cap.numbers[1]]], [roast.cap, [cap.numbers[0]]]];
  for (const [line, allowed] of seats) {
    for (const x of numbersIn(hide(line))) if (!numberAllowed(x, allowed)) why.push(`number not in the facts, or in the wrong place: ${x.raw} (${x.unit})`);
    for (const s of hide(line).split(/(?<!\d)[.!?।]+|\n/)) if (numbersIn(s).filter((x) => x.unit !== 'date').length > 1) why.push(`two numbers in one breath: ${s.trim()}`);
  }
  const saidInLines = numbersIn(hide(roast.lines.join('\n')));
  if (idea) {
    const its = numbersIn(hide(idea.joke)).map((x) => x.value);
    for (const v of its) if (!saidInLines.some((x) => x.value === v)) why.push(`the joke is about ${v} and the roast does not say it`);
    for (const x of saidInLines) if (!its.includes(x.value) && x.unit !== 'date') why.push(`the joke is about ${its.join(', ')}, not ${x.raw}`);
    for (const [part, said] of [['joke', roast.lines.join(' ')], ['worry', roast.worry], ['cap', roast.cap]]) {
      if (!bare(said).endsWith(bare(lastSentence(idea[part])))) why.push(`the ${part} lost its last blow`);
    }
  }
  const units = saidInLines.map((x) => x.unit);
  if (units.includes('clock') && units.includes('rupees')) why.push('one order\'s hour beside the total for all of them');
  if (!numbersIn(hide(roast.worry)).length) why.push('the worry line does not say the yearly figure');
  for (const re of NUMBER_WORDS) for (const m of text.matchAll(re)) why.push(`number written as a word: ${m[0]}`);

  for (const [brand, re] of Object.entries(BRANDS)) {
    if (shops.has(brand) || !re.test(text)) continue;
    why.push(`shop not in the facts: ${brand}`);
  }
  // Every word comes from the joke, the facts or everyday speech, in all three scripts. Anything else may be a shop, a
  // number, an hour or a caste nobody thought to forbid. A good word lost costs nothing: the written joke is used instead.
  const known = new Set(wordsIn([idea?.joke, idea?.worry, idea?.cap, ...facts.flatMap((f) => [...f.say, ...f.shops, ...f.days, ...f.days.flatMap((d) => DAY_SAID[d] ?? [])]), ...Object.values(cap.closing(language))].join(' ')));
  for (const w of new Set(wordsIn(text))) if (!known.has(w) && !EVERYDAY.has(w)) why.push(`a word nobody checked: ${w}`);

  for (const [day, re] of Object.entries(DAY_WORDS)) if (re.test(text) && !facts.some((f) => f.days.includes(day))) why.push(`day not in the facts: ${day}`);
  for (const [key, what, re] of NEEDS) if (re.test(text) && !has(key)) why.push(`speaks of ${what}, which is not in the facts`);
  if (BARE_HOUR.test(text)) why.push('an hour said in words');
  if (TIME_WORDS.test(text)) why.push('a time of day that no fact proves');
  if (DISHES.test(text)) why.push(`a dish the statement cannot show: ${text.match(DISHES)[0]}`);
  for (const [what, re] of OFF_LIMITS) if (re.test(text)) why.push(`off limits (${what}): ${text.match(re)[0]}`);

  const said = numbersIn(hide(roast.cap)).map((x) => x.value);
  if (!said.includes(String(cap.cap))) why.push('the cap line does not say the cap');
  if (!facts[0].numbers.some((a) => numbersIn(plain(roast.lines.join('\n'))).some((x) => x.value === String(a.value) || (a.unit === 'clock' && x.unit === 'clock')))) why.push('the roast never says its number');

  const other = language === 'tamil' ? 'hinglish' : 'tamil';
  if (!SCRIPT[language].test(text) || SCRIPT[other].test(text)) why.push('wrong script');
  // English words are welcome, an English sentence is not.
  if (/(?:\b[a-z']+\b[ ,]+){6,}/i.test(text)) why.push('a whole sentence in English');
  const [lo, hi] = LENGTH[language];
  if (text.length < lo || text.length > hi) why.push(`length ${text.length}, wanted ${lo} to ${hi}`);
  if (language === 'hinglish' && /(?<![\p{L}\p{M}])तू(?![\p{L}\p{M}])[^।.!?\n]*(?:त[ाी] (?:है|था|थी)|रह[ाी] (?:है|था|थी|हो)|गय[ाी])/u.test(text)) why.push('guesses a man or a woman');
  if (/null|undefined|\bnan\b|\{\w*\}/i.test(whole)) why.push('a hole where a name or a figure should be');
  if (/[—–#*_]/.test(text)) why.push('marks a voice cannot say');
  return [...new Set(why)];
}
