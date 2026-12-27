// Everything the page says about what happened, each sentence beside the condition that makes it true.
// A sentence about something the page cannot know does not belong here or anywhere else on it.

/** What Sarvam was told. by: 'sarvam-105b' or 'idea' (our own joke). reason, for our own joke: 'refused' (it answered and we
 *  did not use it), 'silent' (it was asked and no usable answer came: too slow, refused or out of reach), 'unasked' (nothing was sent), or not known. */
export function told(roast, name) {
  const whom = name ?? 'you';
  const asked = roast.by === 'sarvam-105b' || roast.reason !== 'unasked';
  const writer = !asked ? 'The writer was not asked this time. This is our own joke with your figures in it.'
    : roast.by === 'sarvam-105b' ? `The writer, Sarvam 105B, got only this about ${whom}. Our code checked every number and every word it wrote back.`
      : roast.reason === 'refused' ? `The writer, Sarvam 105B, got only this about ${whom}. We did not use what it wrote back, so this is our own joke with the same figures.`
        : roast.reason === 'silent' ? `We asked the writer, Sarvam 105B, with only this about ${whom}. No usable answer came back, so this is our own joke with the same figures.`
          : `The writer, Sarvam 105B, was sent only this about ${whom}. The joke is our own, with the same figures.`;
  const voice = !roast.quiet ? 'The voice, Sarvam Bulbul, got the finished roast, with the yearly figure and the cap in it.'
    : roast.unpaid ? 'The voice was not asked either.' : 'The finished roast may have gone to the voice, Sarvam Bulbul, as well.';
  const reader = name ? `${name} is invented, so Sarvam Document AI read the whole statement.` : roast.scanned ? 'Sarvam Document AI read the pictures of the statement, as you agreed.' : 'The statement itself was read by our own code.';
  return { writer: name ? writer.replace('your figures', `${name}'s figures`) : writer, facts: asked ? [...roast.given.facts, `A joke to build on: ${roast.given.joke}`] : [], after: `${voice} ${reader}` };
}

/** Who is heard, under the card. */
export const credit = (roast) => roast.quiet ?? `Spoken by Sarvam Bulbul${roast.recorded ? ', recorded earlier' : ''}.${roast.english ? ' The English is our own.' : ''}`;

/** What was left out. The reader knows that something is missing, not always how many. */
export function gaps({ badPages = [], unread = 0 }) {
  return [
    badPages.length && `Something on page ${badPages.join(' and ')} did not add up to the balance, so it was left out.`,
    unread && 'Some of the payments could not be read for certain, so they were left out.',
  ].filter(Boolean).join(' ');
}

const rs = (n) => `₹${n.toLocaleString('en-IN')}`;

/** How the cap and the yearly figure come out of the payments listed under it. */
export const capSum = (r) => `${r.capRows.length} payments on ${r.habit}, ${rs(r.spent)} together. The cap is half of that, rounded down to a hundred. Twelve months of it is more than ${rs(r.yearly)}.`;
