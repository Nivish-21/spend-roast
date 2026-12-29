// The confession: five taps, no file. The page shows these and the server works with the same list, so an answer is only ever
// a place in it. Every answer is one plain figure, because the roast will say it back and the sums are worked out from it.
// null: nothing to joke about in this one.
const FOOD = [
  { ask: 'How many orders in a month?', key: 'count', answers: [[8, 'I have self-control'], [16, 'Cooking is a skill'], [34, 'The rider knows me'], [60, 'What is a kitchen?']] },
  { ask: 'What does one cost you?', key: 'price', money: true, answers: [[180, 'Just a snack'], [320, 'A proper meal'], [480, 'With fees and a tip'], [750, 'I was hungry']] },
  { ask: 'The latest one, at what time?', key: 'clock', answers: [[null, 'Before midnight', 'I sleep like an adult'], ['12:40 AM', 'Barely late'], ['1:55 AM', 'One more episode'], ['3:07 AM', 'No comment']] },
  { ask: 'And what did you invest that month?', key: 'saved', money: true, answers: [[500, 'It is a start'], [2000, 'Look at me'], [10000, 'My uncle made me'], [null, 'Nothing', 'Next question']] },
];
const SUBS = { ask: 'How many subscriptions do you pay for?', key: 'subs', answers: [[null, 'Two at most', 'I share a password'], [3, 'Everybody has three'], [5, 'One is for the cricket'], [8, 'Do not tell anyone']] };

export const WEAKNESS = {
  ask: 'What is your weakness?',
  answers: [
    { say: 'Swiggy', quip: 'I can cook, I just do not', cat: 'food', shop: 'Swiggy', then: FOOD },
    { say: 'Zomato', quip: 'It sends me love letters', cat: 'food', shop: 'Zomato', then: FOOD },
    { say: 'Quick delivery', quip: 'Ten minutes is too long', cat: 'quick', then: [
      { ask: 'How many deliveries in a month?', key: 'count', answers: [[9, 'Emergencies only'], [20, 'Small emergencies'], [45, 'Everything is an emergency'], [90, 'The shop is my fridge']] },
      { ask: 'What does one cost you?', key: 'price', money: true, answers: [[120, 'Milk and regret'], [290, 'Milk and other things'], [450, 'I forgot the milk'], [800, 'The whole aisle']] },
      { ask: 'The most in a single day?', key: 'burst', answers: [[null, 'One or two', 'I make a list'], [3, 'It was raining'], [6, 'I kept remembering things'], [9, 'It was a Sunday']] },
      SUBS] },
    { say: 'Online shopping', quip: 'It was on sale', cat: 'shopping', then: [
      { ask: 'How many parcels in a month?', key: 'count', answers: [[4, 'Only what I need'], [8, 'Only what I want'], [17, 'The courier knows my name'], [30, 'What day is it?']] },
      { ask: 'What is one usually worth?', key: 'price', money: true, answers: [[450, 'A small treat'], [999, 'It said 999'], [1680, 'It was 70% off'], [3500, 'I deserve it']] },
      { ask: 'And the cashback you earned?', key: 'back', money: true, answers: [[14, 'I felt very smart'], [75, 'Practically rich'], [200, 'I am good at this'], [null, 'None', 'What cashback?']] },
      SUBS] },
    { say: 'Cabs', quip: 'The bus is for others', cat: 'cab', then: [
      { ask: 'How many rides in a month?', key: 'count', answers: [[8, 'Only when it rains'], [14, 'It rains a lot'], [26, 'I am always late'], [50, 'What are legs?']] },
      { ask: 'What does one cost you?', key: 'price', money: true, answers: [[90, 'Bike taxi, no shame'], [160, 'Auto money'], [280, 'I like the AC'], [450, 'It was surging']] },
      { ask: 'The cheapest one?', key: 'least', money: true, answers: [[29, 'I could have walked'], [45, 'I should have walked'], [70, 'It was far, honestly'], [null, 'No idea', 'I do not look']] },
      SUBS] },
  ],
};

const rs = (n) => `₹${n.toLocaleString('en-IN')}`;

/** What stands on the page for one answer: { say, quip }. */
export const shown = (question, i) => {
  const a = question.answers[i];
  if (!Array.isArray(a)) return a;
  const [value, ...words] = a;
  return value === null ? { say: words[0], quip: words[1] } : { say: question.money ? rs(value) : String(value), quip: words[0] };
};

/** The questions in the order they are asked, as far as the answers so far decide them. */
export const questions = ([first]) => [WEAKNESS, ...(WEAKNESS.answers[first]?.then ?? [])];

/** picks: one place in the list for each question. Returns { cat, shop, count, price, ..., said: [[question, answer], ...] },
 *  or null when they are not five answers to five questions. */
export function confession(picks) {
  const list = questions(picks);
  if (list.length === 1 || picks.length !== list.length || picks.some((p, i) => !Number.isInteger(p) || p < 0 || p >= list[i].answers.length)) return null;
  const { cat, shop } = WEAKNESS.answers[picks[0]];
  const values = Object.fromEntries(list.slice(1).map((q, i) => [q.key, q.answers[picks[i + 1]][0]]));
  return { cat, shop, ...values, said: list.map((q, i) => [q.ask, shown(q, picks[i]).say]) };
}
