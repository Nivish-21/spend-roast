# Spend Roast

Give it a bank or UPI statement. It finds the embarrassing parts, roasts you out loud in Hinglish or Tamil in about fifteen seconds, and leaves you with one spending cap for next month.

Built for the Sarvam Year-End Hackathon, track 03, Save More Money. Started on 25 December 2026.

## How it works

1. Code reads the rows and works out the patterns: midnight food orders, the same shop on twenty days, five subscriptions, the savings that lost to the snacks.
2. Some things are never joked about. Medicine, hospitals, loans, school fees, religious giving, funerals and money sent to named people are removed before any joke is written.
3. Sarvam 105B writes the roast from those facts alone. It never sees the statement.
4. Code checks the roast. A number, shop, day or hour that is not in the facts gets the roast thrown away.
5. Sarvam's Bulbul v4 voice says it.
6. The cap comes from code, out of the person's own spending.

## Status

Day one. The people and statements in this repo are invented.

## Run the checks

Node 22 or newer.

    npm test
