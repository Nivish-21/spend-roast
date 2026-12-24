import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readCsv } from '../src/csv.js';
import { findFacts, findCap, tag, FUN } from '../src/facts.js';
import { shopOf, SHOP_NAMES } from '../src/shops.js';

const rows = readCsv(fs.readFileSync(new URL('../samples/kabir.csv', import.meta.url), 'utf8'));
const row = (date, payee, rupees, time = null, dir = 'out') => ({ date, time, payee, amount: rupees * 100, dir });
const day = (n) => `2026-11-${String(n).padStart(2, '0')}`;

test('the invented month adds up to the rupee', () => {
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    assert.equal(rows[i - 1].balance + (r.dir === 'in' ? r.amount : -r.amount), r.balance, `row ${i + 1}`);
  }
});

test('each fact says what a separate count of the file says', () => {
  const said = Object.fromEntries(findFacts(rows).map((f) => [f.id, f.numbers.map((x) => x.value)]));
  // Counted with awk from the CSV on 25 Dec 2026, not with this code.
  assert.deepEqual(said.food, [34, 16331]);
  assert.deepEqual(said.late, [15, 6196, '3:07', '12:00']);
  assert.deepEqual(said.regular, [23, 915]);
  assert.deepEqual(said.small, [33, 100, 1555]);
  assert.deepEqual(said.cashback, [11, 35000]);
  assert.deepEqual(said.burst, [5, 38]);
  assert.deepEqual(said.saving, [500, 16331]);
});

test('a statement without times can never prove a late night', () => {
  const ids = findFacts(rows.map((r) => ({ ...r, time: null }))).map((f) => f.id);
  assert.ok(!ids.includes('late'));
  assert.ok(ids.includes('food'));
});

test('nothing protected, and no named person, ever reaches a fact', () => {
  const off = ['Groww Creditserv EMI', 'Groww Creditserv', 'SIP Academy', 'NPS School Fees', 'NPS Kumar', 'SIP Abacus', 'Ola Financial Services', 'Ola Money', 'Amazon ICICI Card', 'Axis Bank Flipkart', 'SBI Card Flipkart', 'AMAZONEMI', 'AMAZONLOAN', 'FLIPKARTEMI', 'Flipkart P', 'Amazon P', 'Amazon Pay Later', 'Flipkart Pay Later', 'Ola Money Postpaid', 'City Drug Store', 'Dawa Store', 'MediMart Stores', 'Coffin Shop', 'Antim Yatra Stores', 'Annadanam Food Fund', 'Playschool Canteen', 'Jan Aushadhi Store', 'Optical Store', 'Unknown General Stores', 'Apollo Pharmacy', 'City Hospital', 'Bajaj Finance EMI', 'Temple Donation', 'St Marys School Fees', 'Suresh', 'Lakshmi', 'Dr Mehta', 'Dr. Rao Clinic', 'LIC Premium', 'Dream11'];
  for (const p of off) assert.ok(['protected', 'person'].includes(shopOf(p).cat), p);
  const month = off.flatMap((p) => Array.from({ length: 20 }, (_, i) => row(day(i + 1), p, 900, '01:30')));
  assert.deepEqual(findFacts(month), []);
  assert.equal(findCap(month), null);
});

test('one big purchase does not become a habit, a yearly figure or a cap', () => {
  const month = [...Array.from({ length: 6 }, (_, i) => row(day(i + 1), 'Amazon', 300)), row(day(9), 'Amazon', 24000), ...Array.from({ length: 7 }, (_, i) => row(day(i + 12), 'Swiggy', 400))];
  assert.ok(!findFacts(month).some((f) => f.id === 'shopping'));
  assert.equal(findCap(month).cat, 'food');
});

test('a clean month gives no facts rather than invented ones', () => {
  assert.deepEqual(findFacts([row(day(1), 'Swiggy', 300), row(day(9), 'Uber', 120), row(day(20), 'Netflix', 199)]), []);
  assert.deepEqual(findFacts([]), []);
  assert.equal(findCap([]), null);
});

test('every fact points at real rows and the cap is under what they spent', () => {
  const tagged = tag(rows);
  for (const f of findFacts(rows)) for (const i of f.proof) assert.ok(tagged[i], f.id);
  const cap = findCap(rows);
  assert.equal(cap.cap, 8100);
  assert.equal(cap.yearly, 195000);
  assert.ok(cap.yearly <= cap.spent * 12, '"more than" stays true');
});

test('a person is a person: names, initials and surnames never read as a shop', () => {
  const first = 'Aarav Aarti Abhishek Aditi Aishwarya Ajay Akash Akshaya Amala Amit Amrita Anand Anil Anjali Ankit Anu Anusha Arjun Arun Asha Ashok Ashwin Balaji Barkha Bhavan Bhavana Bhavani Bhavin Chandni Charu Chetan Chitra Darshan Darshini Deepa Deepak Devi Dhruv Dinesh Divya Durga Eshwar Farhan Fatima Ganesh Gaurav Gayathri Geetha Gita Gokul Gopal Govind Harini Harish Hari Hema Imran Indu Irfan Ishaan Jagan Janaki Jaya Jyoti Kabir Kala Kalyan Kamal Karan Karthik Kavitha Kavya Keerthi Kiran Kishore Krishna Kumar Lakshmi Lalitha Latha Lavanya Madhu Madhav Mahesh Mala Malar Manish Manju Meena Meera Mohan Mohini Mukesh Murali Nadia Nandini Naveen Neha Nikhil Nila Nisha Nithya Padma Pallavi Pooja Prabhu Pradeep Prakash Prasad Prasadam Praveen Preethi Priya Priyanka Pushpa Radha Raghav Rahul Raja Rajesh Rakesh Ram Ramya Rani Rashmi Ravi Rekha Rohan Rohit Roja Rukmini Sachin Sagar Sai Salman Sandhya Sanjay Sapna Saravanan Saritha Sathya Seema Selvi Shalini Shankar Shanti Shiva Shreya Shruti Shyam Sita Sneha Sonia Sri Srinivas Subha Sudha Sujatha Suman Sundar Sunil Sunita Suresh Surya Swathi Swapna Tamil Tara Tulasi Uma Usha Vani Varsha Vasanth Venkat Vidya Vijay Vikram Vimala Vinod Vishal Yamini Yash Zara Zoya Misti Mithai Chameli Chikoo Kulfi Barfi Honey Candy Cherry Coco Olive Pepper Ginger Basil Dolly Lovely Sweety Baby Ola'.split(' ');
  const last = 'K R S M Kumar Reddy Iyer Sharma Singh Patel Khan Nair Das Rao Darshini Bhavan Priya Raj Barman Baker Cooke'.split(' ');
  const wrong = [];
  for (const f of first) for (const l of last) for (const n of [`${f} ${l}`, `${l} ${f}`, `${f} ${l}`.toUpperCase()]) if (FUN.has(shopOf(n).cat)) wrong.push(n);
  for (const n of ['PVR Reddy', 'P V R Rao', 'K F C Das', 'C C D Nair', 'Darshini', 'Bhavan', 'Dominic', 'Swati Gyani']) if (FUN.has(shopOf(n).cat)) wrong.push(n);
  assert.deepEqual(wrong, []);
  for (const n of ['PVR', 'PVR Cinemas', 'PVR INOX', 'Ola Cabs', 'OLA', 'Uber', 'Swiggy']) assert.ok(FUN.has(shopOf(n).cat), n);
});

test('a word with a second meaning does not make a treat', () => {
  for (const n of ['Hotel Sai Residency', 'Lakshmi Beauty Parlour', 'Lions Club', 'Krishna Arcade', 'Pet Foods', 'Kitchen Appliances', 'Delhi Pub Sch', 'Kartik Bar', 'Bhavani Technologies', 'Kalyani Technologies', 'Adani Technologies', 'District by Zomato', 'ZOMATODINING', 'ZOMATOPAY', 'Zomato Feeding India', 'Green Apple Services', 'Bigtree Furniture', 'Third Wave Hair Salon', 'Amazon Recharges', 'Amazon Utilities', 'Uber Kumar', 'Ravi Swiggy Delivery Boy', 'Cult Ideas Printing', 'Spotify Interiors', 'Kfc Kumar', 'District Registrar Office', 'District Movie Ticket', 'Momo Devi', 'Airport Lounge', 'Sai Cyber Cafe', 'Internet Cafe', 'Pet Cafe', 'Hair Cafe', 'Sharma Dhaba', 'Punjab Restaurant', 'Swiggy Dineout', 'BigBasket', 'The Little Gym', 'Rahul Fitness Trainer', 'Fitness Equipment Store', 'Gym Wear Shop', 'INOX Steel Traders', 'Bakery Equipments', 'Coffee House Interiors']) assert.ok(!FUN.has(shopOf(n).cat), n);
  for (const n of ['HDFC Mutual Fund', 'Groww', 'Indian Clearing Corp', 'Upstox', 'Groww SIP', 'PPF deposit']) assert.equal(shopOf(n).cat, 'saving', n);
});

test('money that came back was not spent', () => {
  const bought = Array.from({ length: 8 }, (_, i) => row(day(i + 1), 'Myntra', 1000 + i));
  const costs = (more) => findFacts([...bought, ...more]).find((f) => f.id === 'shopping')?.numbers.map((x) => x.value);
  assert.deepEqual(costs([]), [8, 8028]);
  assert.deepEqual(costs([row(day(20), 'Refund Myntra', 1007, null, 'in'), row(day(21), 'Myntra', 1000, null, 'in')]), [6, 6021]);
  assert.deepEqual(costs([row(day(20), 'Refund Bank transfer', 1007, null, 'in')]), [7, 7021]);
  assert.deepEqual(costs([row(day(20), 'Refund IRCTC', 333, null, 'in')]), [8, 8028]);
  assert.equal(costs([row(day(20), 'Refund Bank transfer', 333, null, 'in')]), undefined);
  assert.equal(costs([row(day(20), 'Refund Myntra', 333, null, 'in')]), undefined);
});

test('one investment is called one investment, never all that was saved', () => {
  assert.ok(findFacts(rows).every((f) => !/saved/i.test(f.say.join(' '))));
});

test('lunch at a dhaba is not ordering in', () => {
  const month = [...Array.from({ length: 10 }, (_, i) => row(day(i + 1), 'Sharma Dhaba', 180, '13:20')), row(day(3), 'Cult.fit', 1999)];
  assert.deepEqual(findFacts(month), []);
  const kfc = findFacts(Array.from({ length: 9 }, (_, i) => row(day(i + 1), 'KFC', 400)));
  assert.deepEqual(kfc.map((x) => x.id), ['regular']);
});

test('the names companies print for themselves are still known', () => {
  const real = { 'BUNDL TECHNOLOGIES PRIVATE LIMITED': 'Swiggy', 'SWIGGY LIMITED': 'Swiggy', swiggy8: 'Swiggy', 'ZOMATO LTD': 'Zomato', 'Zomato Online Order': 'Zomato', 'ETERNAL LIMITED': 'Zomato', 'Myntra Designs Pvt Ltd': 'Myntra', 'AMAZON SELLER SERVICES': 'Amazon', 'Amazon India': 'Amazon', 'Flipkart Internet Pvt Ltd': 'Flipkart', 'UBER INDIA SYSTEMS PVT LTD': 'Uber', 'ANI TECHNOLOGIES PVT LTD': 'Ola', 'ROPPEN TRANSPORTATION SERVICES': 'Rapido', 'Netflix.com': 'Netflix', 'NETFLIX ENTERTAINMENT SERVICES INDIA LLP': 'Netflix', 'Spotify India': 'Spotify', 'Cult.fit membership': 'Cult', 'Blinkit': 'Blinkit', 'Zepto Marketplace Private Limited': 'Zepto', 'PVR INOX LTD': 'PVR' };
  for (const { shop } of SHOP_NAMES) assert.equal(shopOf(shop).shop, shop, shop);
  for (const [n, shop] of Object.entries(real)) assert.equal(shopOf(n).shop, shop, n);
});

test('a brand is known in one piece, in capitals, and split where a capital falls', () => {
  const split = (s) => s.replace(/([a-z])([A-Z])|([A-Z])(?=[A-Z][a-z])/g, (_, a, b, c) => (a ? `${a} ${b}` : `${c} `)); // as the reader does for apps that lose their spaces
  for (const { shop } of SHOP_NAMES) {
    const run = shop.replaceAll(' ', '');
    for (const n of [run, run.toUpperCase(), split(run), shop.toUpperCase()]) assert.equal(shopOf(n).shop, shop, n);
  }
});

test('Blinkit and Nykaa are known by their company names', () => {
  for (const n of ['Blinkit Commerce Private Limited', 'BLINK COMMERCE PVT LTD', 'Blinkit E-Commerce']) assert.equal(shopOf(n).shop, 'Blinkit', n);
  for (const n of ['Nykaa E-Retail Pvt Ltd', 'NYKAA E RETAIL LTD', 'Nykaa Fashion Ltd', 'Nykaa Eretail']) assert.equal(shopOf(n).shop, 'Nykaa', n);
  for (const n of ['E Kumar Nykaa', 'Nykaa E Das', 'Fashion Kumar']) assert.equal(shopOf(n).shop, null, n);
});

test('a ticket, a rented server and wallet money are not shopping or food', () => {
  for (const n of ['Zomato Entertainment Pvt Ltd', 'ZOMATOENTERTAINMENT', 'Amazon Internet Services Pvt Ltd', 'Amazon Web Services', 'Amazon Payments India', 'Amazon Payment', 'Flipkart Payments Pvt Ltd', 'Swiggy Payments']) assert.ok(!FUN.has(shopOf(n).cat), n);
  for (const n of ['Amazon Seller Services', 'Amazon Retail India', 'Flipkart Internet Pvt Ltd', 'Zomato Media Pvt Ltd']) assert.ok(FUN.has(shopOf(n).cat), n);
});

test('EatClub is found in a payment app that lost its spaces', () => {
  for (const n of ['EatClub', 'Eat Club', 'EATCLUB BRANDS PVT LTD', 'Box8']) assert.equal(shopOf(n).shop, 'EatClub', n);
});

test('a company name cut short or glued by a bank is still that company, and a person is still a person', () => {
  for (const [n, shop] of Object.entries({ 'Zomato L': 'Zomato', 'ZOMATO LIMI': 'Zomato', 'SWIGGY LIMI': 'Swiggy', 'Swiggy Pr': 'Swiggy', 'Blinkit CommercePvt Ltd': 'Blinkit', 'Myntra Designs PrivateLimited': 'Myntra', 'UBER INDIA SYST': 'Uber' })) assert.equal(shopOf(n).shop, shop, n);
  for (const n of ['Uber K', 'Uber Kumar', 'Swiggy Suresh', 'Zomato Lakshmi', 'L Zomato Kumar', 'Amazon P', 'Flipkart P', 'Zomato Pay', 'Netflix Raj', 'Bhavani Tech', 'Zomato Dist', 'Swiggy Din']) assert.ok(!FUN.has(shopOf(n).cat), n);
});

test('every figure in a fact can be worked out again from the payments shown as its proof', () => {
  // Worked out here from the proof alone, a different way from the code that made the fact.
  const total = (rs) => Math.floor(rs.reduce((t, r) => t + r.amount, 0) / 100);
  const late = (r) => r.time && r.time < '05:00';
  const weekend = (r) => [0, 6].includes(new Date(`${r.date}T00:00:00Z`).getUTCDay());
  const least = (rs) => Math.floor(Math.min(...rs.map((r) => r.amount)) / 100);
  const again = {
    food: (p) => [p.length, total(p)], shopping: (p) => [p.length, total(p)], small: (p) => [p.length, 100, total(p)], spread: (p) => [total(p)],
    late: (p) => { assert.ok(p.every(late)); const last = p.map((r) => r.time).sort().at(-1); return [p.length, total(p), `${Number(last.slice(0, 2)) || 12}${last.slice(2)}`, '12:00']; },
    regular: (p) => [new Set(p.map((r) => r.date)).size, total(p)], subs: (p) => [new Set(p.map((r) => r.shop)).size, total(p)],
    gym: (p) => { const g = p.filter((r) => r.cat === 'gym'); const o = p.filter((r) => r.cat !== 'gym'); return [total(g), o.length, total(o)]; },
    burst: (p) => [p.length, least(p)], cabs: (p) => [p.length, total(p), least(p)],
    saving: (p) => [total(p.filter((r) => r.cat === 'saving')), total(p.filter((r) => r.cat !== 'saving'))],
    cashback: (p) => [total(p.filter((r) => r.dir === 'in')), total(p.filter((r) => r.dir === 'out'))],
    weekend: (p) => [Math.floor(p.filter((r) => !weekend(r)).reduce((t, r) => t + r.amount, 0) / 21 / 100), Math.floor(p.filter(weekend).reduce((t, r) => t + r.amount, 0) / 9 / 100)], // November 2026: 21 weekdays, 9 weekend days
  };
  const met = new Set();
  for (const person of ['kabir', 'divya', 'imran']) {
    const month = readCsv(fs.readFileSync(new URL(`../samples/${person}.csv`, import.meta.url), 'utf8'));
    const tagged = tag(month);
    for (const f of findFacts(month)) {
      met.add(f.id);
      if (f.id === 'salary') continue; // its figure is a share of the salary, and a salary is never shown
      assert.deepEqual(f.numbers.map((x) => x.value), again[f.id](f.proof.map((i) => tagged[i])), `${person} ${f.id}`);
    }
  }
  assert.ok(met.size >= 11, [...met].join());
});

test('"more than" is true of a round sum too', () => {
  const cap = findCap(Array.from({ length: 8 }, (_, i) => row(day(i + 1), 'Swiggy', 250)));
  assert.equal(cap.spent * 12, 24000);
  assert.equal(cap.yearly, 23000);
});
