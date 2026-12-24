# Lessons

- As measured on 25 December 2026: Sarvam 105B with thinking on used its whole 4,096 token allowance (the starter plan's cap that day) and answered nothing. With thinking off and a JSON schema it answered in about half a second, for about two paise.
- In a Hindi voice, "app" is heard as "आप". Say "food app" or the shop's name.
- "DR" in "UPI/DR/" is a debit, not a doctor. Broken assumption: a short word means one thing. Guarded by the SBI test.
- A list of banned words always misses some. Broken assumption: we can list what a model might invent. English words now have to come from the facts or a list of everyday words. Guarded by the attack tests in test/check.test.js.
- Text we do not recognise is not a shop. Broken assumption: the leftover words in a bank narration name the payee. Guarded by the transfer test in test/statement.test.js.
- A fix for one bank broke another. Broken assumption: a line that opens a payment belongs to the row below. Nothing on the page says whose it is, so both readings are now scored over the whole file. Guarded by the SBI and ICICI layout tests.
- "Store" and "Mart" do not say what is sold. A drug store got in that way. Only names that say they sell a treat may be joked about. Guarded by the list in test/facts.test.js.
- Trimming a name before checking it hides what it was: "Amazon Pay ICICI Credit Card" became "Amazon". The off-limits check now runs first, on the whole text. Guarded by the card bill test in test/statement.test.js.
- Test months made only of UPI payments stayed green while real mixes failed. The reader is now tested on 300 random months with cash, interest and fund debits in them.
- A word on the shop list can be a person: "Darshini" is a tea shop and a name. Guarded by the names test in test/facts.test.js, thousands of combinations of Indian names.
- Say only what the statement proves. "You saved ₹500" is false for anyone who also saves elsewhere; "an investment of ₹500" is always true. "Hotel" can be a night's stay. A refund cancels its purchase. Guarded by the last four tests in test/facts.test.js.
- Four checks in a row found a shop guessed wrongly from one loose word. The guess was the fault, not the list. A shop now has to be known by name or carry a phrase with a single meaning. Everything else is left out of the roast.
- Off-limits checks run first, always. Putting investments ahead of them let a loan and school fees through.
- Test data that is too tidy hides faults: a made-up bank code passed where HDFC and SBI codes failed. The refund test now uses the real code shapes.
- A missing shop name was read aloud as "null". Broken assumption: every fact has a name. A fact with a hole now throws, and the last check refuses the word. Guarded by the test that runs every shop through every joke.
- A brand's name inside a longer name is often somebody else (Bhavani Technologies held Ola's "ani tech"). A brand now counts only when the rest of the payee is company words. Guarded by the company names test and the list of near misses in test/facts.test.js.
