# Questions for James

These are the items under "James decides" in [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md), plus facts that only James knows. Nothing here has been guessed. Answer inline and the next run picks them up.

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

## 2. Names of the two made-up demo people

Phase 1 needs two made-up people (one gaining, one losing, one with food exclusions). What should they be called?

## 3. The flame streak on the demo path

The flame and day count are in the header of every page. Should they stay on the demo path?

## 4. AI tools in the README

The root `README.md` lists Claude Code (Claude Opus 5.5 and Claude Fable 5.2, taken from the commit trailers) and Gemini. Please confirm, and add anything else that was used:
- Which tool ran the four design reviews in `design-review/REVIEW.md`?
- Was any AI used for the Figma screens or the recipe research in `recipes/recipe-research.md`?

## 5. Deploying the demo, keys and paid services

Not done, and not to be done without you: a demo deployment, its database, and a capped Gemini key.

## 6. Making the repository public

Not done. It depends on question 1.
