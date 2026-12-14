# 吃好练好 (Eat well, train well)

A chat-first food, training and grocery app for two people who share dinners but want opposite things: one is trying to gain muscle, the other to lose fat. The app's key move is to split one pot two ways, giving each person a portion that fits their own targets.

The app itself is in [`web/`](web/) (Next.js, Postgres through Drizzle, Gemini for recognising photos and free text). [`web/README.md`](web/README.md) explains how to run it.

## Authorship and history

- **This is an existing solo project.** I first built it on **6 Dec 2026** for private use by two people. The first three commits on `main` (6 Dec 2026) are that original app, with its interface in Chinese.
- **All commits are by James**, made from two computers, so they carry three author names: Jamesxu03, internjames and James.
- **The Product Design Show & Tell challenge work starts on 14 Dec 2026** and lives only on the `challenge` branch. Everything done for the challenge is the diff `main...challenge`. The goal and the order of work are in [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md) and [CHALLENGE_PLAN.md](CHALLENGE_PLAN.md).

## What changed for the challenge

| Date | Phase | Change |
|---|---|---|
| 14 Dec 2026 | Plan | Wrote down the challenge goal and the plan. |
| 14 Dec 2026 | 0. Safe to show | Scanned the git history for keys and secrets (none found). Listed the personal details in the planning documents for review. Wrote this README. |
| 14 Dec 2026 | 1. Open door | Added a no-login `/demo` with two made-up people and 14 days of made-up meals, weights and wearable readings, plus leftovers, a week's plan and a product shelf. Added a "Reset demo" control (it also runs once a day), a "view as" switch between the two people, and a per-visitor limit on model calls. Past the limit, the fixed rules answer, and the screen says so. |
| 14 Dec 2026 | 2. English | Added an English interface next to the Chinese one, with a language switch in the demo bar and in settings. `/demo` opens in English. Gave all 49 recipes and the food table English names, steps and tips, and made the recipe text neutral (no real initials or favourites). Common English phrases work on the fixed rules ("what's for dinner", "two eggs and toast", "72.3 today"), and the model is told which language to answer in. A test walks the demo path through the real API routes, renders every page and card, and fails on any Chinese character. |

Later phases (the Tonight decision screen, sources and ranges, the activity log, a more restrained look) are planned in [CHALLENGE_PLAN.md](CHALLENGE_PLAN.md). Rows are added to this table as each one lands.

## AI tools used

| Tool | Used for |
|---|---|
| Claude Code (Claude Opus 5.5 and Claude Fable 5.2, as recorded in the commit trailers) | Writing and changing the code, the tests and the documents, both for the original app and for the challenge work. |
| Google Gemini (inside the app, called from the server) | Turning a meal photo or a free-text message into a list of foods and grams, and classifying unclear messages. Nutrition numbers come from the app's own food table, not from the model. |
| AI design reviews ([design-review/REVIEW.md](design-review/REVIEW.md)) | Four reviews of the first Figma screens, each run against a different published rule set. |

## Demo

Run the app with `DEMO_MODE=1` on its own database and open `/demo`. No login is needed, and every person and number there is made up. See [`web/README.md`](web/README.md#demo-mode).
