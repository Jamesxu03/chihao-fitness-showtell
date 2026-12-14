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
| 14 Dec 2026 | 3. Tonight | Made the first screen the decision: "What should Alex and Sam eat tonight?", each person's remaining calories and protein, exclusions and recovery, and three ranked options with the reasons behind each. Picking one opens the two-person portion table; "Cook this" logs both plates and Undo takes them back. |
| 14 Dec 2026 | Answers | Applied James's answers in [QUESTIONS.md](QUESTIONS.md): personal details in the documents rewritten as neutral facts, made-up test people, the demo people Alex and Sam, only the small flame on the demo, this AI tools section and the English home-screen name. On a phone the Tonight options now come before the inputs, and at 1440 px the whole portion table sits above the Cook this button. |
| 14 Dec 2026 | 4. Trust | Every change is written to an events table (time, who or what did it, before and after) and shown on a new Activity page, newest first, with Undo on the rows that can be taken back. Every calorie and protein number now shows its source (photo estimate, typed, recipe, product label or generic table) and a rough range from a rule by source, written in [DESIGN.md](DESIGN.md); totals add up their parts' ranges. A logged meal opens a "Why these numbers?" panel with the foods, grams, the food table match and whether a fixed rule or the model read it, and each item can be corrected. Changes to the week's plan, a person's targets or the shopping list are proposed first with Apply and Not now; logging still acts at once with Undo. The demo starts with a few made-up past events. Screenshots are in [docs/screens/](docs/screens/). |

Later phases (a more restrained look) are planned in [CHALLENGE_PLAN.md](CHALLENGE_PLAN.md). Rows are added to this table as each one lands.

## AI tools used

| Tool | Used for |
|---|---|
| Claude Code (Claude Opus 5.5 and Claude Fable 5.2) | Building the app: writing and changing the code, the tests and the documents, both for the original app and for the challenge work. |
| Google Gemini (inside the app, called from the server) | Reading food photos, voice and free text: turning them into a list of foods and grams, and classifying unclear messages. Nutrition numbers come from the app's own food table, not from the model. |
| Claude Code, with four sets of community review rules | The four design reviews in [design-review/REVIEW.md](design-review/REVIEW.md). Each review of the first Figma screens used a different rule set: pbakaus/impeccable, jakubkrehel/skills, Leonxlnx/taste-skill, and oil-ui with ui-ux-pro-max. James then decided which findings to follow. |
| Claude Code, searching the web | The recipe research in [recipes/recipe-research.md](recipes/recipe-research.md). It recorded which sources it could and could not open. James checked the result. |
| None | The Figma screens. James designed them himself; no AI design tool was used. |

## Demo

Run the app with `DEMO_MODE=1` on its own database and open `/demo`. No login is needed, and every person and number there is made up. See [`web/README.md`](web/README.md#demo-mode).
