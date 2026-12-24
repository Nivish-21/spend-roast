# Status, 25 December 2026

Works, with tests: reading five statement layouts, finding the patterns, writing and checking a roast in Hinglish or Tamil, speaking it, counting the spend.

Next, in this order:
1. The page: pick one of three invented people or drop a PDF, hear the roast, see the rows that prove it, see the cap. The server uses `readSafely` (src/reader.js), then `roast` (src/roast.js), then `speak` with `keep: false` for a real person and `keep: true` for the three invented ones.
2. Limits for each visitor, and the recorded clips when the spend limit is reached.
3. Sarvam document reading, for scans and screenshots (after the 45-day notice and a tick) and for the three invented people.
4. Share card and clip. Never the salary, a balance or a person's name.
5. The page should let people leave a payment out before the roast.
6. Friend and Aunty heat levels.

Known limits: no real bank PDF tried. Password-locked PDFs have code and no test. Nobody has heard the voices yet; they were picked by how far the pitch moves.
