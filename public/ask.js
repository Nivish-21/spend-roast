// Asks the server for a roast. The answer comes in two parts on one line each: the words first, the voice after them.

// The page cannot know how far a broken request got or whose fault it was, so it claims neither.
const BROKEN = 'The roast did not come back. Check your connection and try again.';

/** A problem with a sentence a person can read. code says which, so the page can ask for a password or a yes. */
export class Trouble extends Error {
  constructor(code, say) { super(say); this.code = code; }
}

/** Yields { type: 'read', payments } for a statement, then { type: 'roast', ... } and { type: 'voice', audio | null, say }.
 *  Throws only Trouble, or AbortError. */
export async function* ask(url, body, signal) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', body, signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Trouble('offline', BROKEN);
  }
  if (!res.ok) {
    const { code = 'lost', say = BROKEN } = await res.json().catch(() => ({})); // not in our words: it came from something in between
    throw new Trouble(code, say);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  let got = null; // the kind of the last whole part
  const take = (line) => {
    const part = JSON.parse(line);
    if (part.type === 'trouble') throw new Trouble(part.code, part.say);
    got = part.type;
    return part;
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      rest += value ?? '';
      const whole = rest.split('\n');
      rest = whole.pop();
      for (const line of whole) if (line) yield take(line);
      if (done) break;
    }
  } catch (e) {
    if (e.name === 'AbortError' || e instanceof Trouble) throw e;
  }
  if (got !== 'roast' && got !== 'voice') throw new Trouble('lost', BROKEN);
  if (got === 'roast') yield { type: 'voice', audio: null, say: 'The voice did not make it through. Here it is in writing.' };
}

export const sampleUrl = (who, language, seen) => `/api/sample?${new URLSearchParams({ who, language, seen: seen.join() })}`;

/** A confession goes in the body, so no address on the way ever holds the answers. */
export const confessionForm = (answers, language, seen) => new URLSearchParams({ answers: answers.join('.'), language, seen: seen.join() });

export function statementForm({ file, pictures = [], agreed = false, password = '', language, seen }) {
  const form = new FormData();
  if (file) form.set('file', file, 'statement.pdf'); // never under its own name: bank files carry the account number in it
  pictures.forEach((p, i) => form.append('page', p, `page-${i + 1}.jpg`));
  if (agreed) form.set('agreed', 'yes');
  if (password) form.set('password', password);
  form.set('language', language);
  form.set('seen', seen.join());
  return form;
}
