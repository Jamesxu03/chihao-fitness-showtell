# Questions for James

These are the items under "James decides" in [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md), plus facts that only James knows. Nothing here has been guessed. Answer inline and the next run picks them up.

**Status, 14 Dec 2026 (after Phase 6):** questions 1 to 12 are answered and applied. Questions 13 and 14 are new from Phases 5 and 6 and open; each says what was done meanwhile, so nothing is waiting on them.

## 1. Personal details in the planning documents (Phase 0)

Should these be **removed**, **rewritten as made-up**, or **kept**, before anyone else sees the repository?

**`PLAN.md`**

| Line | Detail |
|---|---|
| 11, 22 | The two real people's initials, who is gaining and who is losing, and their weekly weight-change targets. |
| 32 | The relationship between the two people. |
| 35, 47 | One person's food exclusions. |
| 36 | The other person's solo extras. |
| 37, 125 | Which watch each person wears, and who signs in to it. |
| 38, 80 | **A health detail about the two people.** This is the most sensitive item. |
| 39 | Country (UK), main supermarket (Waitrose) and favourite product (short ribs). |

**`app-teardown-and-plan.md`**

| Line | Detail |
|---|---|
| 56–62 | The two people's goals and target rates, and the relationship between them. |
| 165–166 | Each person's training focus (gaining volume; strength while losing fat). |

**The same details also appear outside those two files.** They were not in scope for Phase 0, so they are listed here for the same decision:

| File | Detail |
|---|---|
| `DESIGN.md` line 10 | The same health detail, in a section title. |
| `recipes/recipe-research.md` lines 5, 32, 486 | The same health detail; favourite product; cuisine preference. |
| `web/src/lib/nutrition/foods.ts` line 7 | A comment naming one person's exclusions by initial. |
| `web/src/lib/recipes/data.ts` lines 2, 47, 59, 61, 194 | The two initials, "one person's portion", "your favourite short ribs". **The step and tip texts are shown on the demo path**, so a real initial appeared there. Phase 2 or 3 should make them neutral ("the lighter portion"). |
| `web/src/lib/time.ts` line 1, `web/src/lib/agent/index.ts` line 84 | The city they live in (London). |
| `web/src/lib/__tests__/*.test.ts` | Test people with the real initials, birth years, heights and weights. **Are these real numbers?** If so, they should be replaced with made-up ones. |
| `design-review/screens/*.png` | Screenshots of the first design. Please check that they show no real data. |
| Git history | Commit author `Jamesxu03`. The details above are also in every past commit, so editing the files does not remove them from history. If the repository goes public, deciding whether to rewrite the history (or publish a fresh copy) is also your call. |

**Answered (14 Dec 2026).** Rewrite them as neutral facts. Do not delete whole documents: they are part of the design process.
- **Health detail.** It applies to only one of the two real people, so "both" was wrong as well as personal. Do not name the condition anywhere in the repository. Write instead: "one of the two users finds it hard to stay focused, so the interface must stay minimal". Where a rule was made for it, say "made for a user who is easily distracted". (This entry is worded so that it does not name it either.)
- **Relationship.** Replace the relationship word and the "you / her" pronouns with "two people who share a kitchen", or "person 1 / person 2".
- **The two real initials.** Replace them with neutral labels in docs and code comments, for example "the person gaining" and "the person losing".
- **Food exclusions, watches, training focus.** Keep them as facts about "one person" and "the other person", with no names or initials.
- **Code comment in `web/src/lib/nutrition/foods.ts` line 7.** Rewrite it the same way.
- **Test people in `web/src/lib/__tests__/*.test.ts`.** Replace their birth years, heights and weights with clearly made-up round numbers. Keep the tests' meaning, so the same tests still pass.
- **`design-review/screens/*.png`.** James will check them himself. Do not edit images.
- **Git history.** Do not rewrite it. The repository stays private.

*Applied:* `PLAN.md`, `app-teardown-and-plan.md`, `DESIGN.md`, `design-review/REVIEW.md`, `recipes/recipe-research.md` and the code comments now say "the person gaining" / "the person losing" or "one person" / "the other person". The tests use made-up round numbers and neutral names. The setup form no longer comes pre-filled with a real name, initials or exclusions. The images and the history were not touched.

## 2. Names of the two made-up demo people (Phase 1)

The demo currently uses the placeholders **"Person A"** (initial A, gaining, no exclusions) and **"Person B"** (initial B, losing, no beef). "No beef" was picked because it is unlike the real exclusions and it visibly matters: it rules out 21 of the 32 dinners. They are set in one place: `DEMO_PEOPLE` in `web/src/lib/demo/seed.ts`. What names should they have?

**Answered (14 Dec 2026).**
- Person A: **Alex**, gaining muscle, no exclusions.
- Person B: **Sam**, losing fat, no pork and no seafood (fish, shellfish, and hidden seafood such as oyster sauce, fish sauce and anchovy).

Replace "no beef" with that. Update `DEMO_PEOPLE`, the seed data and the tests.

*Applied:* `DEMO_PEOPLE` now holds Alex (initial A) and Sam (initial S). Sam's exclusions are the `pork` and `seafood` tags; in the food table the `seafood` tag also covers oyster sauce, fish sauce, Worcestershire sauce (anchovy) and kimchi. Every recipe in the library already avoids both, so tonight still has three options.

## 3. The flame streak on the demo path

The flame and day count are in the header of every page, and the Today page opens with a large streak card. On the demo they read "14 days", because the made-up history is 14 days long. Should they stay on the demo path? (Must item 10 already rules out confetti and 3D buttons; the flame itself is your call.)

**Answered (14 Dec 2026).** Keep a small flame and day count in the header. Remove the large streak card from the demo path.

*Applied:* the header keeps the small flame and day count. The Today page no longer shows the large streak card in the demo.

## 4. AI tools in the README

The root `README.md` lists Claude Code (Claude Opus 5.5 and Claude Fable 5.2, taken from the commit trailers) and Gemini. Please confirm, and add anything else that was used:
- Which tool ran the four design reviews in `design-review/REVIEW.md`?
- Was any AI used for the Figma screens or the recipe research in `recipes/recipe-research.md`?

**Answered (14 Dec 2026).**
- **Building the app:** Claude Code (Claude Opus 5.5 and Claude Fable 5.2).
- **Inside the app:** Gemini, for reading food photos, voice and free text.
- **The four design reviews** in `design-review/REVIEW.md`: run with Claude Code, each using a different set of community review rules: pbakaus/impeccable, jakubkrehel/skills, Leonxlnx/taste-skill, and oil-ui with ui-ux-pro-max. James then decided which findings to follow.
- **Recipe research** in `recipes/recipe-research.md`: done with Claude Code, which searched the web and recorded which sources it could and could not open. James checked the result.
- **Figma screens:** designed by James himself. No AI design tool was used.

*Applied:* the "AI tools" section of the root `README.md` says this.

## 5. Deploying the demo, keys and paid services

Not done, and not to be done without you:
- A new Vercel project with its own database for the demo (`DEMO_MODE=1`, `DATABASE_URL`, `CRON_SECRET`).
- A separate, capped Gemini key for the demo. Without a key the demo works on the fixed rules only and says so on screen.
- The per-visitor model limit defaults to 10 calls per hour per visitor and 300 per day for the whole demo (`DEMO_AI_PER_HOUR`, `DEMO_AI_PER_DAY`). Are those the numbers you want against the key's cap?
- A scheduler that calls `/api/cron/tick`. The demo resets itself once a day there, and also on the first `/demo` visit of a new day.

**Answered (14 Dec 2026).** Not now. Keep the limits at 10 model calls per visitor per hour and 300 per day.

*Applied:* nothing deployed, no key added. The defaults stay at 10 per hour and 300 per day.

## 6. Making the repository public

Not done. It depends on question 1.

**Answered (14 Dec 2026).** Keep it private. Reviewers get the demo link.

## 7. Real-life details that the English demo still shows (Phase 2, 14 Dec 2026)

Phase 2 translated the demo path but did not change *what* it says. Three items from your personal-details list in question 1 still appear on the demo screens, in both languages. Should each one stay as it is, or be made generic for the demo only?

| Detail | Where a reviewer sees it | Generic option |
|---|---|---|
| **Waitrose** (your main supermarket) | Today (the line about how many items on the Waitrose list are left), the shopping list card, the help text, recipe sources ("Waitrose"), product names on the shelf. | "the supermarket" in the interface text. The recipe source links to waitrose.com would stay, because they credit the recipe. |
| **Short ribs** (your favourite product) | A quick reply under the chat ("Short ribs"), and 17 of the 49 recipes. The text no longer says "your favourite" (I removed that). | Replace that quick reply with "Something quick". The recipes would stay. |
| **London** | It's not shown as text, but every day and time in the demo is London time. | Leave it. The demo needs one time zone, and it doesn't identify anyone. |

**Answered (14 Dec 2026).** Keep all three: Waitrose, the short-ribs quick reply, and London time.

## 8. The app's English name

The interface needs a name in English mode, and Chinese characters cannot appear there. I used **"Eat well, train well"**, the translation in the README, as the browser tab title. The home-screen name in `public/manifest.webmanifest` is still the Chinese name. Keep this name, or choose another?

**Answered (14 Dec 2026).** "Eat well, train well". Use it as the home-screen name in English mode as well.

*Applied:* in English mode the page links an English manifest whose home-screen name is "Eat well, train well". Chinese mode keeps the Chinese name.

## 9. The rough range for a generic-table match (Phase 4, 14 Dec 2026)

Your examples gave ranges for product label (±5%), recipe (±10%), typed (±20%) and photo estimate (±30%). The fifth source, a food that matched nothing and fell back to a generic table entry ("a mixed dish"), had no number. I used **±40%**, wider than a photo, because both the food and the amount are guesses. Keep ±40%, or choose another? It is one line: `RANGE.table` in `web/src/lib/sources.ts`, and the table in DESIGN.md section 14.

*Meanwhile:* ±40%.

**Answered (14 Dec 2026).** Keep ±40% for a food that only matched a generic table entry.

*Applied:* no change needed. `RANGE.table` stays 0.4, and DESIGN.md section 14 says so.

## 10. Which changes act at once, and which are proposed (Phase 4, 14 Dec 2026)

Following your rule, these now **act at once and offer Undo**: logging a meal, Cook this, giving a meal to the other person, favouriting a recipe, and **ticking an item on the shopping list** (cheap, one tap to take back). These are **proposed first**: a new week's plan, a person's daily target, and **adding items** to the shopping list.

Two consequences to confirm:
- **Ticking a shopping item acts at once.** It changes the shared list, but it only marks an item as bought. Keep it act-then-undo, or make it a proposal?
- **The shopping-day reminder no longer makes the plan by itself.** Three days before the shop it used to write the next plan and send the list; now it sends a plan proposal, and the list comes after Apply. The same goes for "plan the week" in chat. This also changes the app for the two real users, not only the demo. Keep it, or let the reminder still make the plan on its own?

*Meanwhile:* as described above.

**Answered (14 Dec 2026).**
- Ticking a shopping item stays act-then-undo: it is cheap and reversible.
- The shopping-day reminder keeps proposing the plan instead of making it, in the real app too: a plan affects both people and several days.

*Applied:* no change needed; the code already works this way. DESIGN.md section 15 says both.

## 11. The weekly target rule (Phase 4, 14 Dec 2026)

A target proposal needs a rule that proposes it. I wrote a simple one (DESIGN.md section 15): fit a straight line to the last 21 days of weigh-ins (at least 6 weigh-ins over 10 or more days), compare it with the planned rate, and propose up to ±150 kcal a day, never below 1,500 kcal (male) or 1,200 kcal (female), and only when the change is at least 50 kcal. For now it runs only when the demo is seeded; nothing runs it each week in the real app yet. Are these numbers right for the two of you, should it run weekly (for example from the Monday reminder), or should a person, not a rule, be the only one who proposes target changes?

To give the demo one target proposal, Alex's made-up weight now rises more slowly (about 0.1 kg a week against a planned 0.3 kg), so the rule proposes 2,720 → 2,870 kcal. Sam's made-up weight is on plan, so Sam gets no proposal.

*Meanwhile:* the rule as written, and the slower made-up gain for Alex.

**Answered (14 Dec 2026).** Keep the numbers. The target rule runs weekly in the real app, and it only ever proposes. A target never changes without a person pressing Apply.

*Applied:* a new Monday reminder (`targets` in `web/src/lib/reminders/due.ts`, sent from `tick.ts`) runs the rule for each person and, when it has something to propose, posts the proposal card in the chat with one line saying nothing changes until Apply. When weight is on plan it sends nothing. The demo still runs the rule once when it is seeded (the demo's tick sends no reminders). DESIGN.md section 15 says this.

## 12. "Gemini" by name in the activity log (Phase 4, 14 Dec 2026)

Your example sentence was "Gemini read a photo as chicken rice, about 620 kcal", so the log and the Why panel name the model: "Gemini, the model, read the photo". The actor column says "Model". If the app ever switches model, these lines would say the wrong name. Keep "Gemini", or write "the model" only?

*Meanwhile:* "Gemini" in the sentence, "Model" as the actor.

**Answered (14 Dec 2026).** Name the model ("Gemini") in the log and the Why panel. Saying which model did what is the point of the log.

*Applied:* no change needed; the log and the Why panel already say "Gemini", and the actor column says "Model".

## 13. The streak celebration in the real app (Phase 5, 14 Dec 2026)

Phase 5 removed the full-screen streak celebration, the confetti and the flame on the partner's row **from the demo path**, as asked. The real app, used by the two of you, still has three of the playful pieces from version 2, restyled in the version 3 greys:
- the large streak card at the top of Today (your answer to question 3 kept it out of the demo only);
- the once-a-day full-screen flame after the first log, with confetti on milestone days;
- the confetti when a workout is finished.

Should the real app keep them (they were built to keep you both logging), or follow the demo and drop them too? The switch is one flag each: `demo` in `/api/streak` and in the workout view.

*Meanwhile:* kept in the real app, never shown in the demo. The sparkles around the flame were removed everywhere, because their animation is gone from the stylesheet.

## 14. The two runs in one folder, for docs/ai-process.md (Phase 6, 14 Dec 2026)

You asked for [docs/ai-process.md](docs/ai-process.md) to include "two runs started in the same folder at once", with the commit that fixed it. The history does not show which commits came from which run, and I did not want to guess. Which commit, if any, cleaned up after it, and what went wrong (for example, one run overwriting the other's edit)?

*Meanwhile:* the page says it happened, says the history does not mark it, and points here.

**Answered (James, 14 Dec 2026):** no commit cleaned up after it, because nothing needed cleaning up. The second run saw the first one still working, stopped before editing anything and asked which to keep; James kept the first. docs/ai-process.md now says this.

