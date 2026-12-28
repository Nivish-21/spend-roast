// The Back button. The page adds one step to the browser's history when it leaves its front, always after a tap, and only one
// however many roasts follow. So Back stops at the front page before it leaves the site, and Forward returns to the roast.

/** front(): show the front page. again(): show what was there before Back was pressed. */
export function trail(win, { front, again }) {
  const away = () => Boolean(win.history.state?.away);
  win.addEventListener('popstate', () => (away() ? again() : front()));
  return {
    leave() { if (!away()) win.history.pushState({ away: true }, ''); },
    home() { if (away()) win.history.back(); },
  };
}
