# Questions for James

These are the items under "James decides" in [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md), plus facts that only James knows. Nothing here has been guessed. Answer inline and the next run picks them up.

**Status, 14 Dec 2026 (end of Phase 2):** no answers yet, so nothing below has been applied. Every question is still open. Phase 3 can start without them; questions 2 (names) and 3 (flame) matter most for the Tonight screen.

## 1. Personal details in the planning documents (Phase 0)

Should these be **removed**, **rewritten as made-up**, or **kept**, before anyone else sees the repository?

**`PLAN.md`**

| Line | Detail |
|---|---|
| 11, 22 | The two real people's initials (J, Y), who is gaining and who is losing, and their weekly weight-change targets. |
| 32 | The relationship between the two people. |
| 35, 47 | Y's food exclusions (seafood, pork, lamb, venison). |
| 36 | J's solo extras (salmon and pork a few times a week). |
| 37, 125 | Which watch each person wears (Garmin, WHOOP), and that Y signs in to WHOOP. |
| 38, 80 | **Both people have ADHD.** This is health information and the most sensitive item. |
| 39 | Country (UK), main supermarket (Waitrose) and favourite product (short ribs). |

**`app-teardown-and-plan.md`**

| Line | Detail |
|---|---|
| 56–62 | The two people's goals and target rates, and the relationship ("你 / 女朋友"). |
| 165–166 | Each person's training focus (gaining volume; strength while losing fat). |

**The same details also appear outside those two files.** They were not in scope for Phase 0, so they are listed here for the same decision:

| File | Detail |
|---|---|
| `DESIGN.md` line 10 | "Rules made for ADHD". |
| `recipes/recipe-research.md` lines 5, 32, 486 | ADHD; favourite product; cuisine preference. |
| `web/src/lib/nutrition/foods.ts` line 7 | Comment: "Y excludes seafood, pork, lamb, venison". |
| `web/src/lib/recipes/data.ts` lines 2, 47, 59, 61, 194 | "J + Y", "Y's portion", "your favourite short ribs". **The step and tip texts are shown on the demo path**, so the real initial Y appears there. Phase 2 or 3 should make them neutral ("the lighter portion"). |
| `web/src/lib/time.ts` line 1, `web/src/lib/agent/index.ts` line 84 | The city they live in (London). |
| `web/src/lib/__tests__/*.test.ts` | Test people J and Y with birth years, heights and weights. **Are these real numbers?** If so, they should be replaced with made-up ones. |
| `design-review/screens/*.png` | Screenshots of the first design. Please check that they show no real data. |
| Git history | Commit author `Jamesxu03`. The details above are also in every past commit, so editing the files does not remove them from history. If the repository goes public, deciding whether to rewrite the history (or publish a fresh copy) is also your call. |

## 2. Names of the two made-up demo people (Phase 1)

The demo currently uses the placeholders **"Person A"** (initial A, gaining, no exclusions) and **"Person B"** (initial B, losing, no beef). "No beef" was picked because it is unlike the real exclusions and it visibly matters: it rules out 21 of the 32 dinners. They are set in one place: `DEMO_PEOPLE` in `web/src/lib/demo/seed.ts`. What names should they have?

## 3. The flame streak on the demo path

The flame and day count are in the header of every page, and the Today page opens with a large streak card. On the demo they read "14 days", because the made-up history is 14 days long. Should they stay on the demo path? (Must item 10 already rules out confetti and 3D buttons; the flame itself is your call.)

## 4. AI tools in the README

The root `README.md` lists Claude Code (Claude Opus 5.5 and Claude Fable 5.2, taken from the commit trailers) and Gemini. Please confirm, and add anything else that was used:
- Which tool ran the four design reviews in `design-review/REVIEW.md`?
- Was any AI used for the Figma screens or the recipe research in `recipes/recipe-research.md`?

## 5. Deploying the demo, keys and paid services

Not done, and not to be done without you:
- A new Vercel project with its own database for the demo (`DEMO_MODE=1`, `DATABASE_URL`, `CRON_SECRET`).
- A separate, capped Gemini key for the demo. Without a key the demo works on the fixed rules only and says so on screen.
- The per-visitor model limit defaults to 10 calls per hour per visitor and 300 per day for the whole demo (`DEMO_AI_PER_HOUR`, `DEMO_AI_PER_DAY`). Are those the numbers you want against the key's cap?
- A scheduler that calls `/api/cron/tick`. The demo resets itself once a day there, and also on the first `/demo` visit of a new day.

## 6. Making the repository public

Not done. It depends on question 1.

## 7. Real-life details that the English demo still shows (Phase 2, 14 Dec 2026)

Phase 2 translated the demo path but did not change *what* it says. Three items from your personal-details list in question 1 still appear on the demo screens, in both languages. Should each one stay as it is, or be made generic for the demo only?

| Detail | Where a reviewer sees it | Generic option |
|---|---|---|
| **Waitrose** (your main supermarket) | Today (the line about how many items on the Waitrose list are left), the shopping list card, the help text, recipe sources ("Waitrose"), product names on the shelf. | "the supermarket" in the interface text. The recipe source links to waitrose.com would stay, because they credit the recipe. |
| **Short ribs** (your favourite product) | A quick reply under the chat ("Short ribs" / 牛小排), and 17 of the 49 recipes. The text no longer says "your favourite" (I removed that). | Replace that quick reply with "Something quick". The recipes would stay. |
| **London** | It's not shown as text, but every day and time in the demo is London time. | Leave it. The demo needs one time zone, and it doesn't identify anyone. |

## 8. The app's English name

The interface needs a name in English mode, and Chinese characters cannot appear there. I used **"Eat well, train well"**, the translation in the README, as the browser tab title. The home-screen name in `public/manifest.webmanifest` is still 吃好练好. Keep this name, or choose another?
