// What Sarvam has cost at this address, and the limits, as the server itself counts them.
import { books } from './books.js';

const $ = (id) => document.getElementById(id);
const fill = (id, rows) => $(id).replaceChildren(...rows.map(([what, much]) => {
  const tr = document.createElement('tr');
  tr.append(...[[what, 'th'], [much, 'td']].map(([text, tag]) => Object.assign(document.createElement(tag), { textContent: text })));
  tr.firstChild.scope = 'row';
  return tr;
}));

try {
  const res = await fetch('/api/spend', { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error('no answer');
  const { spent, sum, left, each } = books(await res.json());
  $('spent').textContent = spent;
  $('end-sum').textContent = sum;
  fill('left', left);
  fill('each', each);
  $('books').hidden = false;
} catch {
  $('spent').hidden = true;
  $('end-sum').textContent = 'The count could not be read just now. Open this page again in a minute.';
}
