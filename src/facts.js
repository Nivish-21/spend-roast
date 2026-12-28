// The facts a roast may stand on. Pure code: rows in, facts out, each with the rows that prove it.
// A row: { date: 'YYYY-MM-DD', time: 'HH:MM' or null, payee, amount: paise, dir: 'out' | 'in' }
import { shopOf } from './shops.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const FUN = new Set(['food', 'quick', 'cab', 'sub', 'gym', 'shopping', 'cafe', 'outing', 'dining']);
const LATE_FROM = 0;
const LATE_TO = 5; // up to 04:59

const sum = (rows) => rows.reduce((t, r) => t + r.amount, 0);
const weekday = (date) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
const hourOf = (r) => (r.time ? Number(r.time.slice(0, 2)) : null);
const uniq = (xs) => [...new Set(xs)];
const by = (rows, key) => Map.groupBy(rows, key);
const rupees = (paise) => Math.floor(paise / 100); // a roast speaks whole rupees and never rounds up
const inr = (paise) => `₹${rupees(paise).toLocaleString('en-IN')}`;
const top = (map, score) => [...map].sort((a, b) => score(b[1]) - score(a[1]))[0];

// Numbers a fact lets the writer say. unit is what the checker will look for beside the number.
const n = (value, unit) => ({ value, unit });

export function tag(rows) {
  return rows.map((r, i) => ({ ...r, i, ...shopOf(r.payee, r.dir) }));
}

// One big payment among small ones is a purchase, not a habit. A year of it or a cap on it would be nonsense.
const isHabit = (rows) => rows.length >= 4 && 2 * Math.max(...rows.map((r) => r.amount)) <= sum(rows);

// Money that came back was not spent. The same shop paying back the same amount is a return, whatever the row is called.
// A part refund cannot be tied to one payment, so nothing that shop's habit costs can be claimed at all.
const RETURNABLE = ['shopping', 'food', 'quick'];
function withoutReturns(rows) {
  const gone = new Set();
  const unclear = new Set();
  for (const r of rows.filter((x) => x.dir === 'in' && x.cat !== 'salary')) {
    const { shop, cat } = shopOf(r.payee.replace(/refund|reversal|cashback|from/gi, ' '));
    if (!shop && (r.cat !== 'refund' || cat !== 'person')) continue; // a cancelled train ticket is not a returned shirt
    // A refund that names no shop is matched by its amount alone.
    const bought = rows.findLast((x) => x.dir === 'out' && (shop ? x.shop === shop || (shop === 'Swiggy' && x.shop === 'Swiggy Instamart') : RETURNABLE.includes(x.cat)) && x.amount === r.amount && x.date <= r.date && !gone.has(x.i));
    if (bought) gone.add(bought.i);
    else if (!shop) RETURNABLE.forEach((c) => unclear.add(c));
    else if (r.cat !== 'cashback') unclear.add(cat);
  }
  return rows.filter((r) => !gone.has(r.i) && !(r.dir === 'out' && unclear.has(r.cat)));
}

export function findFacts(rawRows) {
  const rows = withoutReturns(tag(rawRows));
  const out = rows.filter((r) => r.dir === 'out');
  const fun = out.filter((r) => FUN.has(r.cat));
  const of = (...cats) => fun.filter((r) => cats.includes(r.cat));
  const oneOff = [...by(fun, (r) => r.cat).values()].some((g) => g.length > 1 && !isHabit(g) && sum(g) * 4 > sum(fun));
  const facts = [];
  // shops: the names a roast may say. A total that spans shops names none, or "₹16,331 at one of them" gets through.
  const add = (id, sting, say, numbers, proof, extra = {}) => {
    // A name or a figure that is missing must stop the tests, not be read aloud as "null".
    if (!extra.slots || Object.values(extra.slots).some((v) => v === null || v === undefined || Number.isNaN(v)) || [numbers.map((x) => x.value), extra.shops ?? []].flat().some((v) => v === null || v === undefined || Number.isNaN(v))) throw new Error(`the ${id} fact has a hole in it`);
    facts.push({ id, sting, say, numbers, shops: uniq(proof.map((r) => r.shop).filter(Boolean)), days: [], proof: proof.map((r) => r.i), ...extra });
  };

  const food = of('food');
  const quick = of('quick');
  const ordered = [...food, ...quick];

  if (food.length >= 6 && isHabit(food)) {
    add('food', 6, [`Placed ${food.length} food orders.`, `Food orders cost ${inr(sum(food))}.`], [n(food.length, 'orders'), n(rupees(sum(food)), 'rupees')], food, { shops: [], slots: { orders: food.length } });
  }

  const bought = of('shopping');
  if (bought.length >= 6 && isHabit(bought)) {
    add('shopping', 8, [`Placed ${bought.length} online shopping orders.`, `Online shopping cost ${inr(sum(bought))}.`],
      [n(bought.length, 'orders'), n(rupees(sum(bought)), 'rupees')], bought, { shops: [], slots: { orders: bought.length, total: inr(sum(bought)) } });
  }

  // Only rows that print a time can prove a late night. A bank PDF has none, so it can never claim one.
  const late = ordered.filter((r) => r.time && hourOf(r) >= LATE_FROM && hourOf(r) < LATE_TO);
  if (late.length >= 4) {
    const last = late.reduce((a, b) => (b.time > a.time ? b : a));
    const [h, m] = last.time.split(':').map(Number);
    const clock = `${h === 0 ? 12 : h}:${String(m).padStart(2, '0')}`;
    add('late', 10, [`${late.length} orders were placed after midnight this month.`, `The latest of those nights, the order was placed at ${clock} AM, from ${last.shop}.`],
      [n(late.length, 'orders'), n(rupees(sum(late)), 'rupees'), n(clock, 'clock'), n('12:00', 'clock')], late, { shops: [last.shop], night: true, slots: { shop: last.shop, late: late.length, clock: `${clock} AM` } });
  }

  const regular = top(by(of('cafe', 'dining', 'food', 'quick').filter((r) => r.shop && !['Swiggy', 'Zomato'].includes(r.shop)), (r) => r.shop), (g) => uniq(g.map((r) => r.date)).length);
  if (regular) {
    const [shop, visits] = regular;
    const days = uniq(visits.map((r) => r.date)).length;
    if (days >= 8) add('regular', 7, [`Paid ${shop} on ${days} different days this month.`], [n(days, 'days'), n(rupees(sum(visits)), 'rupees')], visits, { slots: { shop, days } });
  }

  const subs = of('sub');
  const subShops = uniq(subs.map((r) => r.shop));
  if (subShops.length >= 3) {
    add('subs', 7, [`Paid for ${subShops.length} subscriptions this month: ${subShops.join(', ')}.`],
      [n(subShops.length, 'subscriptions'), n(rupees(sum(subs)), 'rupees')], subs, { slots: { subs: subShops.length } });
  }

  // "You never go" cannot be proved from a statement. "You paid the gym and ordered in the same day" can.
  const gym = of('gym')[0];
  if (gym) {
    const same = ordered.filter((r) => r.date === gym.date);
    if (same.length) {
      const where = `${gym.shop} (a gym)`;
      add('gym', 9, [`Paid ${where} ${inr(gym.amount)} on a ${weekday(gym.date)}. The same day, ordered in from ${uniq(same.map((r) => r.shop)).join(' and ')}.`],
        [n(rupees(gym.amount), 'rupees'), n(same.length, 'orders'), n(rupees(sum(same)), 'rupees')], [gym, ...same], { days: [weekday(gym.date)], slots: { fee: inr(gym.amount) } });
    }
  }

  const small = fun.filter((r) => r.amount < 100_00);
  if (small.length >= 15) {
    add('small', 5, [`${small.length} tiny payments this month.`, `Together the tiny payments came to ${inr(sum(small))}.`], [n(small.length, 'payments'), n(100, 'rupees'), n(rupees(sum(small)), 'rupees')], small, { slots: { small: small.length, total: inr(sum(small)) } });
  }

  const salary = rows.find((r) => r.cat === 'salary');
  if (salary && Number(salary.date.slice(8)) <= 7) {
    // Only their own fun spending counts. Rent, medicine, loans and family are nobody's joke, not even inside a total.
    const early = fun.filter((r) => r.date >= salary.date && r.date.slice(0, 7) === salary.date.slice(0, 7) && Number(r.date.slice(8)) <= 10);
    const share = Math.floor((sum(early) * 100) / salary.amount);
    if (!oneOff && share >= 25 && share <= 100) add('salary', 8, [`By the 10th, ${share}% of the salary had gone on things they did not need.`], [n(share, 'percent'), n(10, 'date')], early, { shops: [], salary: true, slots: { share: `${share}%` } });
  }

  const dates = uniq(rows.map((r) => r.date)).sort();
  if (dates.length) {
    const all = [];
    for (let d = new Date(`${dates[0]}T00:00:00Z`), end = new Date(`${dates.at(-1)}T00:00:00Z`); d <= end; d = new Date(+d + 864e5)) all.push(d.toISOString().slice(0, 10));
    const isWeekend = (d) => ['Saturday', 'Sunday'].includes(weekday(d));
    const spend = fun.filter((r) => !['sub', 'gym'].includes(r.cat));
    const we = all.filter(isWeekend).length;
    const wd = all.length - we;
    if (we >= 4 && wd >= 10) {
      const wePer = sum(spend.filter((r) => isWeekend(r.date))) / we;
      const wdPer = sum(spend.filter((r) => !isWeekend(r.date))) / wd;
      if (spend.length >= 20 && !oneOff && wePer >= 500_00 && wePer >= 2 * wdPer && wdPer > 0) {
        add('weekend', 6, [`A normal weekday costs ${inr(wdPer)}.`, `A weekend day costs ${inr(wePer)}.`], [n(rupees(wdPer), 'rupees'), n(rupees(wePer), 'rupees')], spend, { shops: [], weekend: true, slots: { we: inr(wePer), wd: inr(wdPer) } });
      }
    }
  }

  const burst = top(by(quick, (r) => r.date), (g) => g.length);
  if (burst && burst[1].length >= 3) {
    const [date, g] = burst;
    const least = g.reduce((a, b) => (b.amount < a.amount ? b : a));
    add('burst', 9, [`On one ${weekday(date)}, placed ${g.length} separate quick-delivery orders.`, `The smallest order that ${weekday(date)} was ${inr(least.amount)}.`],
      [n(g.length, 'orders'), n(rupees(least.amount), 'rupees')], g, { days: [weekday(date)], slots: { burst: g.length, least: inr(least.amount), day: weekday(date) } });
  }

  const saved = out.filter((r) => r.cat === 'saving');
  if (saved.length && isHabit(food) && sum(food) >= 5 * sum(saved)) {
    add('saving', 9, [`Put ${inr(sum(saved))} into an investment.`, `Spent ${inr(sum(food))} on ordering food.`], [n(rupees(sum(saved)), 'rupees'), n(rupees(sum(food)), 'rupees')], [...saved, ...food], { shops: [], saving: true, slots: { saved: inr(sum(saved)), ...(saved.every((r) => /\bsip\b/i.test(r.payee)) && { sip: 'SIP' }), food: inr(sum(food)) } });
  }

  const cashback = rows.filter((r) => r.cat === 'cashback');
  if (cashback.length && !oneOff && sum(fun) > 100 * sum(cashback)) {
    add('cashback', 8, [`Earned ${inr(sum(cashback))} cashback all month.`, `Spent ${inr(sum(fun))} on things they did not need.`], [n(rupees(sum(cashback)), 'rupees'), n(rupees(sum(fun)), 'rupees')], [...cashback, ...fun], { shops: [], slots: { back: inr(sum(cashback)), fun: inr(sum(fun)) } });
  }

  const cabs = of('cab');
  if (cabs.length >= 8) {
    const least = cabs.reduce((a, b) => (b.amount < a.amount ? b : a));
    add('cabs', 6, [`Took ${cabs.length} cab or bike rides.`, `The cheapest ride was ${inr(least.amount)}.`],
      [n(cabs.length, 'rides'), n(rupees(sum(cabs)), 'rupees'), n(rupees(least.amount), 'rupees')], cabs, { slots: { rides: cabs.length, least: inr(least.amount) } });
  }

  // No single habit stands out, and the money still went: a little to everybody.
  const places = uniq(fun.map((r) => r.shop).filter(Boolean)).length;
  if (places >= 6 && fun.length >= 15 && !oneOff) {
    add('spread', 4, [`Spent ${inr(sum(fun))} on things they did not need, a little at many different shops.`], [n(rupees(sum(fun)), 'rupees')], fun, { shops: [], slots: { fun: inr(sum(fun)) } });
  }

  return facts.sort((a, b) => b.sting - a.sting);
}

// The two closing lines are arithmetic, so code says them. The habit is named the way people name it.
const HABIT = {
  hinglish: { food: 'खाने', quick: 'quick delivery', cab: 'cabs', cafe: 'चाय-नाश्ते', shopping: 'online shopping', outing: 'घूमने', dining: 'बाहर के खाने' },
  tamil: { food: 'food', quick: 'quick delivery', cab: 'cab', cafe: 'டீ, snacks', shopping: 'online shopping', outing: 'outing', dining: 'வெளி சாப்பாடு' },
};
const CLOSING = {
  hinglish: { worry: (habit, rs) => `${habit} पे साल के ${rs} से ज़्यादा।`, cap: (habit, rs) => `अगले महीने ${habit} पे ${rs}, बस।` },
  tamil: { worry: (habit, rs) => `வருஷத்துக்கு ${habit}-க்கு ${rs}-க்கு மேல.`, cap: (habit, rs) => `அடுத்த மாசம் ${habit}-க்கு ${rs} தான்.` },
};
const CAP_NAMES = { food: 'ordering food', quick: 'quick delivery', cab: 'cabs', cafe: 'tea and snacks', shopping: 'online shopping', outing: 'going out', dining: 'outside food' };

// One cap for next month, from their own biggest avoidable habit: half of what it cost, to the nearest ₹100 below.
export function findCap(rawRows) {
  const fun = withoutReturns(tag(rawRows)).filter((r) => r.dir === 'out' && CAP_NAMES[r.cat]);
  const biggest = top(new Map([...by(fun, (r) => r.cat)].filter(([, g]) => isHabit(g))), sum);
  if (!biggest || sum(biggest[1]) < 1000_00) return null;
  const [cat, rows] = biggest;
  return capFor(cat, sum(rows), rows.map((r) => r.i));
}

/** The cap and the yearly figure from what one habit cost in a month, in paise. */
export function capFor(cat, spent, proof = []) {
  const cap = Math.floor(spent / 2 / 100_00) * 100;
  const yearly = (Math.ceil((spent * 12) / 100_000) - 1) * 1000; // the whole thousand below it, so "more than" is true even of a round sum
  return {
    cat, name: CAP_NAMES[cat], spent: rupees(spent), cap, saves: rupees(spent) - cap, yearly,
    closing: (language) => ({
      worry: CLOSING[language].worry(HABIT[language][cat], inr(yearly * 100)),
      cap: CLOSING[language].cap(HABIT[language][cat], inr(cap * 100)),
    }),
    numbers: [n(cap, 'rupees'), n(yearly, 'rupees')],
    proof,
  };
}
