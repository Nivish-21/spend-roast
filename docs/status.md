# Status, 25 December 2026

Working, with tests: reading five statement layouts, finding the patterns, writing and checking a roast in Hinglish or Tamil, speaking it, timing its words, and counting what each call costs. The server answers a PDF with a roast, the payments that prove it and the voice in about two and a half seconds.

Limits for each visitor: 12 statements an hour, and 4 roasts an hour (6 a day) that cost money. After that, or when the money limit is reached, a real person still gets their roast in writing and the invented people play a recorded one.

The page: pick an invented person or bring a PDF, hear the roast with each word shown as it is said, see the payments behind it, the cap, and a picture to share.

A public address is prepared and not made yet: settings, a rehearsal on this computer, the steps for Railway and a check from outside are in `scripts/`. `/spend` shows what has been spent and the limits.

Next, in this order:
1. The public address itself.
2. A clip to share, beside the picture. Neither shows a salary, a balance or a person's name.
3. A way to leave a payment out before the roast is written.
4. Two milder voices besides the harsh one.

Known limits:
- No real bank or payment app PDF has been tried.
- Pictures of statements are switched off. Sarvam's Document AI page says uploads are kept for 45 days; its workspace page says everything is kept until the workspace's owner sets a period. Both were read on 25 December 2026.
- The six voices were found by measuring how far the pitch moves. One was then picked by ear, the Tamil advert voice on the 3:07 AM order, so the page opens in Tamil with that roast first. The eight recordings outside those six have not been judged by ear.
- Limits for each visitor are counted in memory, so a restart forgets them. The money ledger is a file and is kept.
- The steps for Railway have not been run against Railway yet.
- Somebody with many addresses can use up a day's money, and then everyone gets recordings and writing until the next day (05:30 in India).
