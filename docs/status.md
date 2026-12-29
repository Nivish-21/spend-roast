# Status, 28 December 2026

Working, with tests: reading five statement layouts, finding the patterns, writing and checking a roast in Hinglish or Tamil, speaking it, timing its words, and counting what each call costs. The server answers a PDF with a roast, the payments that prove it and the voice, usually in three to thirteen seconds: it depends on how fast Sarvam writes.

Without a statement: five taps on ready answers, and the roast is "by your own confession". The help for getting a statement follows the help pages of Google Pay (read 28 December 2026) and PhonePe (its page as archived in October 2024; the live one could not be read). Sharing a PDF from another app straight to the page was left out: Chrome only offers that for a page that was installed as an app.

Limits for each visitor: 12 statements an hour, and 4 roasts an hour (6 a day) that cost money. After that, or when the money limit is reached, a real person still gets their roast in writing and the invented people play a recorded one.

The page: pick an invented person or bring a PDF, hear the roast with each word shown as it is said, see the payments behind it, the cap, and a picture to share. The 14 recorded roasts of the invented people also say in English what each line means. We wrote that English ourselves, and no Hindi or Tamil speaker has checked it. A new roast has none.

It is public at https://spend-roast-production.up.railway.app, on Railway in Singapore, one copy with a kept disk. The settings, a rehearsal on this computer, the steps and a check from outside are in `scripts/`. `/spend` shows what has been spent and the limits. On 25 December 2026 a PDF of an invented month went in there and the voice came back in 3.2 seconds.

The public page was brought up to date on 28 December, with the English lines and the small fixes of 26 December.

The steps in the README were tried on 28 December from a fresh copy without a key, on a Mac with Node 24: the install took 8 seconds, every test passed, the page opened, a recorded roast came back and `samples/kabir.pdf` got its roast in writing.

Next, in this order:
1. A clip to share, beside the picture. Neither shows a salary, a balance or a person's name.
2. A way to leave a payment out before the roast is written.
3. Two milder voices besides the harsh one.

Known limits:
- No real bank or payment app PDF has been tried.
- Pictures of statements are switched off. Sarvam's Document AI page says uploads are kept for 45 days; its workspace page says everything is kept until the workspace's owner sets a period. Both were read on 25 December 2026.
- The six voices were found by measuring how far the pitch moves. One was then picked by ear, the Tamil advert voice on the 3:07 AM order, so the page opens in Tamil with that roast first. The eight recordings outside those six have not been judged by ear.
- Back goes to the front page, and the last roast can be opened again from there. Loading the page anew forgets it, on purpose: nothing of a statement is kept on the device.
- Limits for each visitor are counted in memory, so a restart forgets them. The money ledger is a file and is kept.
- Railway starts a service in Amsterdam. Asking for Singapore only adds it, so the first deploy was refused for having two regions. The steps now take the other one away.
- Somebody with many addresses can use up a day's money, and then everyone gets recordings and writing until the next day (05:30 in India).
