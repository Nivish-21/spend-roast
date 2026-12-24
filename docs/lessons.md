# Lessons

- Sarvam 105B with thinking on uses its whole 4,096 token allowance (the starter plan's cap) and answers nothing. Thinking off with a JSON schema answers in about half a second for about two paise.
- In a Hindi voice, "app" is heard as "आप". Say "food app" or the shop's name.
- "DR" in "UPI/DR/" is a debit, not a doctor. Broken assumption: a short word means one thing. Guarded by the SBI test.
- A list of banned words always misses some. Broken assumption: we can list what a model might invent. English words now have to come from the facts or a list of everyday words. Guarded by the attack tests in test/check.test.js.
- Text we do not recognise is not a shop. Broken assumption: the leftover words in a bank narration name the payee. Guarded by the transfer test in test/statement.test.js.
