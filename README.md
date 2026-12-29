# Spend Roast

Give it a bank or UPI statement. It finds the embarrassing parts, roasts you out loud in Hinglish or Tamil in about twenty seconds, and leaves you with one spending cap for next month.

**Try it: https://spend-roast-production.up.railway.app** Tap Kabir with the sound on: it takes about twenty seconds. No statement at hand? Tap "No statement? Confess.": five taps, no file and no login. To see it read a statement, tap "Roast my statement" and give it your own month as a PDF, or [this invented one](https://github.com/Nivish-21/spend-roast/raw/main/samples/kabir.pdf).

**Watch it (80 seconds, Tamil and Hinglish, English subtitles): https://youtu.be/CHSaCNfC6yI**

![Three moments of one roast on a phone: a line in Tamil with its English below, the yearly figure on a black card, and the cap of ₹8,100](docs/page.png)

The English under each line belongs to the recorded roasts of Kabir, Divya and Imran.

Built for the Sarvam Year-End Hackathon, track 03, Save More Money. All of it was written from 25 December 2026 onwards.

> Swiggy-ல 3:07 AM-க்கு order. அந்த நேரத்துல உனக்காக முழிச்சிருந்தது ஒரே ஒரு ஆள் தான். அவருக்கும் அதுக்கு காசு குடுக்கணும்.
>
> *An order to Swiggy at 3:07 AM. Only one person was awake for you at that hour. And even they had to be paid.*

## What each Sarvam product does here

| Product | Its job | Where |
|---|---|---|
| Sarvam 105B | Writes the roast from one or two facts | `src/writer.js` |
| Bulbul v4 Flash | Says it out loud, in Hinglish or Tamil | `src/voice.js` |
| Document AI | Read the statements of the three invented people off pictures of the pages | `src/sarvam.js` (`parsePages`), `src/scan.js`, `scripts/read-samples.js` |

## How it works

1. **The statement is read by our own code, in memory** (`src/statement.js`). It is modelled on the published column lists of HDFC, SBI, ICICI, PhonePe and Google Pay statements, and has not been tried on a real one yet. Bank rows are proved against the running balance. A row that does not add up is left out, and its page is named.
2. **Code finds the patterns** (`src/facts.js`): orders after midnight, the same tea stall on 23 days, five subscriptions, the ₹500 invested beside the ₹16,331 eaten. Each one keeps the rows that prove it.
3. **Some things are never joked about** (`src/shops.js`). A shop is used only when it is known by name, or when its name can mean one treat and nothing else. Medicine, hospitals, loans, insurance, school fees, religious giving, funerals, betting and money sent to people are taken out before anything is written.
4. **Sarvam 105B writes the roast** (`src/writer.js`). It gets one or two facts and one comic idea, and never the statement. The ideas in `src/ideas.js` were written beforehand, so the model builds on them and does not invent the joke from nothing.
5. **Code checks every line** (`src/check.js`). Every word has to come from the joke, the facts or a list of everyday words, and every number has to be the right one in the right place. Otherwise the roast is thrown away. If three tries fail, the idea is said as it stands with the person's own figures.
6. **Bulbul v4 Flash says it** (`src/voice.js`). Sarvam sends no word timings, so `public/timing.js` finds the pauses in the sound and works out when each word is said.
7. **The cap comes from code**: half of what the biggest avoidable habit cost, for next month.

The demo runs on what Document AI read off the three invented statements. All 278 payments came back right to the paisa. A test compares them on every run.

## Without a statement

Few people will fetch a bank statement to be laughed at, so there is a second way in. Five questions with ready answers (`public/questions.js`), each one a plain figure: 34 orders a month, ₹480 each, the latest at 3:07 AM. `src/confess.js` turns them into the same facts a statement gives, and the same check, writer, voice and cap follow. The page says that it is by your own confession and shows the sum.

- There are 1,280 possible confessions, and a test puts every joke each of them can get through the check.
- A roast that was spoken before is played again when every word of it is true of the new answers. Otherwise a new one is written and spoken, and kept for the next person with the same habit. What is kept is the roast, its sound and the voice's name.

## What happens to a statement

- The PDF is read in our server's memory and dropped when the answer is sent. It is not written to disk or to a log, and neither is its password.
- Sarvam gets one or two facts, such as "Placed 34 food orders", and the finished roast to speak. It never gets the statement, a person's name, a salary or a balance. A test reads everything that is sent and checks this.
- Pictures of statements would have to go to Sarvam whole. The server's half of that is written and switched off until it is settled how long Sarvam keeps them. The page has no way to choose a picture yet.

## What it will not claim

- HDFC, SBI and ICICI statements print a date and no time, so a roast from one of them never mentions the hour.
- The three people in `samples/` are invented. So are the test statements in `test/look-alikes.js`, which are built from published descriptions of the five layouts. No real bank PDF has been tried yet.

## Run it

Node 22.13 or newer.

    npm install
    npm test
    npm start

Then open http://localhost:4173. The tests need no key and call nothing, and the recorded roasts play without one. To write and speak new ones, set `SARVAM_API_KEY` in the environment.

No statement at hand? `samples/kabir.pdf` is one, for an invented person at an invented bank.

Other settings:

| Setting | What it does |
|---|---|
| `SPEND_LIMIT_RS`, `DAY_LIMIT_RS` | The most to spend at Sarvam in all (50 rupees unless you change it) and in one day |
| `DATA_DIR` | Where the spending ledger is kept. It has to survive a restart |
| `VISITOR_HEADER` | The header your host writes the visitor's address in, such as `x-real-ip`. Leave it out when nothing stands in front of the server |
| `SCANS_KEPT_DAYS` | How many days Sarvam keeps a picture, as set in your Sarvam account, for the sentences about pictures. They stay closed either way until the page has a way to choose one |
| `PORT`, `HOST` | Where it listens |

## Who can spend the money

- The most a call can cost is written in the ledger before it is sent, and corrected when its price is known (`src/sarvam.js`). A crash can only leave too much counted. If the ledger cannot be read or written, nothing is sent.
- One visitor gets 4 roasts an hour and 6 a day that cost money, and 12 statements an hour (`src/limits.js`).
- When the money or the turns run out, a real statement is still roasted, in writing, and the invented people play a recording.
- `/spend` shows what has been spent and these limits, from the server's own count.
- `test/hostile.test.js` plays ten days of an attack from hundreds of addresses against the real limits, with a stand-in for Sarvam that adds up what it would have charged.

## Put it on a server

It is one Node process and one small file, so the host has to keep a disk between restarts and run a single copy. `scripts/production.json` holds the settings.

    node scripts/rehearse.js                    # the last commit with those settings, on this computer, without a key
    node scripts/deploy.js                      # prints the steps for Railway and does nothing
    node scripts/check-live.js https://address  # tries a running one from outside, for free

## Not built yet

A clip to share beside the picture, and the two milder voices.
