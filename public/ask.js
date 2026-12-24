// Asks the server for a roast. The answer comes in two parts on one line each: the words first, the voice after them.

const OFFLINE = 'No connection. Your statement never left this phone. Try again when you are back online.';
const LOST = 'That went wrong on our side, not yours. Try once more.';

/** A problem with a sentence a person can read. code says which, so the page can ask for a password or a yes. */
export class Trouble extends Error {
  constructor(code, say) { super(say); this.code = code; }
}

/** Yields { type: 'roast', ... } and then { type: 'voice', audio | null, say }. Throws only Trouble, or AbortError. */
export async function* ask(url, body, signal) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', body, signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Trouble('offline', OFFLINE);
  }
  if (!res.ok) {
    const { code = 'lost', say = LOST } = await res.json().catch(() => ({}));
    throw new Trouble(code, say);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  let got = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      rest += value ?? '';
      const whole = rest.split('\n');
      rest = whole.pop();
      for (const line of whole) if (line) { const part = JSON.parse(line); got++; yield part; }
      if (done) break;
    }
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    if (!got) throw new Trouble('lost', LOST);
  }
  if (!got) throw new Trouble('lost', LOST);
  if (got === 1) yield { type: 'voice', audio: null, say: 'The voice did not make it through. Here it is in writing.' };
}

export const sampleUrl = (who, language, seen) => `/api/sample?${new URLSearchParams({ who, language, seen: seen.join() })}`;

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
