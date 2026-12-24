// Turns a payee line from a statement into { shop, cat }.
// Order matters: protected things are caught first, so nothing below can ever make a joke of them.

// Matched with every space taken out as well: apps and UPI addresses print AMAZONPAYLATER in one piece.
// A shop's name beside a bank's, in either order, is a card with the shop's picture on it. Asked of a payee, not of a whole
// bank narration, which names a bank on every line.
const CARD = /(amazon|flipkart|swiggy|zomato|myntra|ajio|uber|ola|tata ?neu).*(icici|axis|sbi|hdfc|kotak|rbl|bank|card|emi|loan)|(icici|axis|sbi|hdfc|kotak|rbl|bank|card|emi|loan).*(amazon|flipkart|swiggy|zomato|myntra|ajio|uber|ola|tata ?neu)/i;
const PROTECTED_RUN = /paylater|postpaid|creditcard|personalloan|homeloan|carloan|goldloan|loanemi|emipayment|pharmac|hospital|clinic|medicals|insurance|donation|crematori/i;

const PROTECTED = [
  ['health', /\b(hospitals?|clinics?|pharm\w*|aushadh\w*|ayurved\w*|homeo\w*|dispensary|surgical\w*|optic\w*|eye ?care|lens\w*|hearing|maternity|fertility|scans?|x-?ray|blood|health\w*|wellness|drugs?|dawa\w*|davakhana|medi(?!a\b|um|tat|terr|ev)\w*|chemists?|druggists?|apollo|medplus|netmeds|1mg|diagnostics?|patholog\w*|labs?|dental|dentist|doctor|dr\.? (?=[a-z])|physio\w*|nursing|ivf|therap\w*|counsell\w*|psych\w*)\b/i],
  ['debt', /\b(amazon ?p(ay)?|credit ?serv\w*|(flipkart|swiggy|myntra|zomato|tata ?neu|ola|ajio) *(axis|sbi|hdfc|icici|kotak|bank|card)\w*|flipkart p(ay)?|ola ?(money|financ\w*)|cards? ?(bill|payment|due)|pay ?later|postpaid|bnpl|mortgage|pawn\w*|chit ?funds?|micro ?fin\w*|capital|mpokket|stashfin|kissht|zest ?money|early ?salary|loans?|emi|finance|finserv|fincorp|nbfc|lending|credit ?card|cred(?! ?it)|bajaj fin\w*|muthoot|manappuram|kreditbee|navi|moneyview|slice|lazypay|simpl|overdraft|penal\w*|bounce)\b/i],
  ['insurance', /\b(insurance|lic|policy ?bazaar|premium due|acko)\b/i],
  ['faith', /\b(mandir|temple|devasthanam?|church|cathedral|masjid|mosque|dargah|gurudwara|gurdwara|trust|donat\w*|zakat|tithe|pooja|puja|iskcon|ashram|seva)\b/i],
  ['school', /\b(schools?|college|university|vidyalaya\w*|tuitions?|play ?schools?|pre ?schools?|nursery|kindergarten|creche|day ?care|madrasa\w*|fees?|academy|institute|byju\w*|exam\w*)\b/i],
  ['funeral', /\b(funeral|coffins?|antim|obituar\w*|memorial|cremat\w*|burial|cemetery|mortuary|shraddh|last rites)\b/i],
  ['charity', /\b(ngo|funds?|orphan\w*|old ?age|annadan\w*|langar|gau ?shala|go ?shala|waqf|wakf|foundation|relief fund|charit\w*|ketto|milaap|giveindia)\b/i],
  ['betting', /\b(dream11|my11circle|rummy\w*|bet\w{0,3}|casino|lottery|poker\w*|mpl)\b/i],
];

const SHOPS = [
  [null, 'other', /dine ?out|zomato ?(pay|dining|district|entertainment)/i], // a table or a ticket booked, not food ordered in
  [null, 'other', /amazon ?(internet|web) ?services?|(amazon|flipkart|swiggy|zomato|ola|uber) ?payments?\b/i], // rented servers, and money put in a wallet
  ["Domino's", 'dining', /domino'?s( pizza)?|jubilant food ?works?/i],
  ['KFC', 'dining', /^kfc$|\bkfc (india|restaurants?|outlet|store)\b/i],
  ["McDonald's", 'dining', /mc ?donald'?s/i],
  ['Burger King', 'dining', /burger ?king/i],
  ['Pizza Hut', 'dining', /pizza ?hut/i],
  ['Barbeque Nation', 'dining', /barbeque ?nation/i],
  ['Swiggy Instamart', 'quick', /(swiggy ?)?instamart/i],
  ['Swiggy', 'food', /swiggy|bundl tech\w*/i],
  ['Zomato', 'food', /zomato|eternal(?= ltd| limited)/i],
  ['EatClub', 'food', /eat ?club|box ?8/i],
  ['Blinkit', 'quick', /blink ?commerce|blinkit|grofers/i],
  ['Zepto', 'quick', /zepto|kiranakart/i],
  ['BigBasket', 'groceries', /big ?basket/i],
  ['Uber', 'cab', /\buber\b/i],
  ['Ola', 'cab', /^ola$|\bola ?cabs?\b|\bani tech\w*/i],
  ['Rapido', 'cab', /rapido|roppen/i],
  ['Namma Yatri', 'cab', /namma ?yatri/i],
  ['Netflix', 'sub', /netflix/i],
  ['Prime Video', 'sub', /(amazon ?)?prime ?video|amazon ?prime/i],
  ['JioHotstar', 'sub', /(jio|disney)?[ +]*hotstar/i],
  ['Spotify', 'sub', /spotify/i],
  ['YouTube Premium', 'sub', /(google ?)?you ?tube/i],
  ['SonyLIV', 'sub', /sony ?liv/i],
  ['ZEE5', 'sub', /\bzee5\b/i],
  ['Apple Services', 'sub', /apple ?(services|media)|apple\.com( ?\/? ?bill)?|itunes/i],
  ['ChatGPT', 'sub', /(open ?ai\W*)?chat ?gpt|open ?ai\b/i],
  ['Cult', 'gym', /^cult$|cult ?\.?fit|cure ?\.?fit/i],
  ["Gold's Gym", 'gym', /\bgold'?s? ?gym\b/i],
  ['Anytime Fitness', 'gym', /anytime ?fitness/i],
  ['Snap Fitness', 'gym', /snap ?fitness/i],
  ['Fitness First', 'gym', /fitness ?first/i],
  ['Amazon', 'shopping', /amazon/i],
  ['Flipkart', 'shopping', /flipkart/i],
  ['Myntra', 'shopping', /myntra/i],
  ['Meesho', 'shopping', /meesho/i],
  ['Ajio', 'shopping', /\bajio\b/i],
  ['Nykaa', 'shopping', /nykaa/i],
  ['Starbucks', 'cafe', /(tata )?starbucks( coffee)?/i],
  ['Third Wave Coffee', 'cafe', /third ?wave( ?coffee)?( ?roasters)?/i],
  ['Chaayos', 'cafe', /chaayos/i],
  ['BookMyShow', 'outing', /book ?my ?show|bigtree/i],
  ['PVR', 'outing', /^pvr$|\bpvr ?(inox|cinemas?|ltd|limited)\b|\binox (cinemas?|leisure|movies)\b/i],
  ['', 'bill', /\b(electricity|bescom|tneb|tangedco|bses|water board|gas|airtel|jio|vi postpaid|vodafone|bsnl|broadband|recharge|rent|maintenance|society|pg|hostel|petrol|fuel|hpcl|bpcl|indian ?oil|metro|irctc|fastag|tax)\b/i],
];

// A shop we do not know by name is only fair game when a whole phrase in it can mean one treat and nothing else.
// One loose word is a guess, and every guess was wrong for somebody: Darshini is a person, a hotel is a night's stay, a
// parlour is for hair, a cafe may be a cyber cafe, and lunch at a dhaba is not ordering in. All of those are left alone.
const BUSINESS = [
  ['cafe', /\b(tea|chai|coffee|juice) ?(stall|shop|point|house|corner|cart|kadai|centre|center)$|\b(bakery|sweets|ice ?creams?)$/i],
  ['outing', /\b(taproom|brewery|brewpub|microbrewery|cinemas?)$/i],
];

// A brand's name inside a longer name is often somebody else: Green Apple Services, District by Zomato, Bhavani
// Technologies. So nothing may be left over beside the brand but the words companies add to themselves.
const COMPANY = new Set('india indian pvt private ltd limited llp inc co corp company technologies technology tech services service solutions systems internet online retail commerce fashion brands seller sellers marketplace designs design entertainment media digital foods food order orders store stores app com in www http https net fit membership subscription premium plus monthly renewal autopay mandate payment payments transportation trip trips ride rides cabs bv b v singapore pte upi bangalore bengaluru mumbai delhi gurgaon gurugram noida chennai hyderabad pune the by from to for'.split(' '));
// "Nykaa E-Retail": the lone e is only a company's when retail or commerce follows it.
// Banks cut a long name short ("SWIGGY LIMI") and break it across lines ("CommercePvt"), so the last word may be the
// start of one of these, and a word may be two company words in one piece.
const CUT_SHORT = ['limited', 'private', 'technologies', 'services', 'marketplace', 'systems', 'seller'];
const isCut = (w) => w === 'l' || (w.length > 1 && CUT_SHORT.some((c) => c.startsWith(w)));
const isCompany = (w) => COMPANY.has(w) || [...w].some((_, i) => i >= 3 && w.length - i >= 3 && COMPANY.has(w.slice(0, i)) && isCompany(w.slice(i)));
const onlyCompanyWords = (rest) => (rest.toLowerCase().replace(/\be[ -]?(?=retail|commerce)/g, '').match(/[a-z]+/g) ?? []).every((w, i, all) => isCompany(w) || (i === all.length - 1 && isCut(w)));

const titleCase = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).trim();

// Investments, by the name of a broker, a fund or a clearing house. "SIP" and "NPS" alone may be a school or initials.
const FUND = /\b(mutual ?funds?|indian clearing|iccl|nsccl|bse star|nps trust|(recurring|fixed) deposit|ppf)\b/i;
const BROKER = /\b(groww|zerodha|upstox|kuvera|indmoney|angel ?one|smallcase)\b/i;

export function shopOf(payee, dir = 'out') {
  const text = String(payee).trim();
  // Off limits comes first, always. Only the word "fund" is given back, when it is a mutual fund and not a charity.
  for (const [why, re] of PROTECTED) if (re.test(why === 'charity' ? text.replace(FUND, '') : text)) return { shop: null, cat: 'protected', why };
  if (dir === 'out' && !/[/@]|^upi/i.test(text) && CARD.test(text)) return { shop: null, cat: 'protected', why: 'card' };
  if (PROTECTED_RUN.test(text.replace(/[^a-z]/gi, ''))) return { shop: null, cat: 'protected', why: 'run' };
  if (dir === 'out' && (FUND.test(text) || BROKER.test(text))) return { shop: null, cat: 'saving' };
  if (dir === 'in') {
    if (/\b(salary|payroll|sal cr|stipend)\b/i.test(text)) return { shop: null, cat: 'salary' };
    if (/\b(cashback|reward|refund|reversal)/i.test(text)) return { shop: null, cat: /refund|reversal/i.test(text) ? 'refund' : 'cashback' };
    return { shop: null, cat: 'income' };
  }
  if (/\bself\b/i.test(text)) return { shop: null, cat: 'self' };
  const found = SHOPS.find(([, , re]) => re.test(text));
  if (found) return !found[0] || onlyCompanyWords(text.replace(found[2], ' ')) ? { shop: found[0] || null, cat: found[1] } : { shop: null, cat: 'other' };
  if (/\d{5,}/.test(text)) return { shop: null, cat: 'person' }; // an account or a reference number is not a shop's name
  for (const [cat, re] of BUSINESS) if (re.test(text)) return { shop: titleCase(text), cat };
  return { shop: null, cat: 'person' };
}

export const SHOP_NAMES = SHOPS.filter(([shop]) => shop).map(([shop, cat]) => ({ shop, cat }));

/** The known shop a line names anywhere in it, or null. For money coming in, where the shape of the line varies most. */
export const knownShopIn = (text) => SHOPS.find(([shop, , re]) => shop && re.test(text))?.[0] ?? null;

// Every brand the writer could name by habit, in the three scripts. The checker refuses one that is not in the facts.
export const BRANDS = {
  Swiggy: /swiggy|स्विगी|ஸ்விக்கி|ஸ்விகி/i,
  Zomato: /zomato|ज़ोमैटो|जोमैटो|ஜொமாட்டோ|ஸொமேட்டோ|ஜொமேட்டோ/i,
  Blinkit: /blinkit|ब्लिंकिट|பிளிங்கிட்/i,
  Zepto: /zepto|ज़ेप्टो|जेप्टो|ஜெப்டோ/i,
  KFC: /\bkfc\b|केएफसी|கேஎஃப்சி/i,
  "McDonald's": /mcdonald|मैकडॉ|मैकडो|மெக்டொ/i,
  'Burger King': /burger king|बर्गर किंग|பர்கர் கிங்/i,
  'Pizza Hut': /pizza hut|पिज़्?ज़?ा हट|பீட்சா ஹட்/i,
  EatClub: /eat ?club|ईटक्लब/i,
  Nykaa: /nykaa|नायका|நைக்கா/i,
  Ajio: /\bajio\b|अजियो|அஜியோ/i,
  Meesho: /meesho|मीशो|மீஷோ/i,
  Zara: /\bzara\b|ज़ारा|ஜாரா/i,
  PVR: /\bpvr\b|पीवीआर|பிவிஆர்/i,
  BookMyShow: /book ?my ?show|बुकमायशो/i,
  'Swiggy Instamart': /instamart|इंस्टामार्ट|இன்ஸ்டாமார்ட்/i,
  BigBasket: /big ?basket/i,
  Uber: /\buber\b|उबर|ऊबर|ஊபர்|உபர்/i,
  Ola: /\bola\b|(?<!\p{L})ओला(?!\p{L})|ஓலா/iu,
  Rapido: /rapido|रैपिडो|ராபிடோ/i,
  Netflix: /netflix|नेटफ्लिक्स|நெட்ஃபிளிக்ஸ்|நெட்பிளிக்ஸ்/i,
  'Prime Video': /\bprime\b|प्राइम|பிரைம்/i,
  JioHotstar: /hotstar|हॉटस्टार|ஹாட்ஸ்டார்/i,
  Spotify: /spotify|स्पॉटिफाई|ஸ்பாட்டிஃபை/i,
  'YouTube Premium': /youtube|यूट्यूब|யூடியூப்/i,
  Amazon: /amazon|अमेज़न|अमेज़ॉन|அமேசான்/i,
  Flipkart: /flipkart|फ्लिपकार्ट|பிளிப்கார்ட்/i,
  Myntra: /myntra|मिंत्रा|மிந்த்ரா/i,
  Cult: /\bcult\b|कल्ट|கல்ட்/i,
  Starbucks: /starbucks|स्टारबक्स|ஸ்டார்பக்ஸ்/i,
  "Domino's": /domino|डोमिनो|டோமினோ/i,
  OYO: /\boyo\b|ओयो/i,
  Paytm: /paytm|पेटीएम/i,
  PhonePe: /phonepe|फोनपे/i,
};
