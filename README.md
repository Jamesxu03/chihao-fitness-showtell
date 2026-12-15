# Eat well, train well

## Start here (for a reviewer)

- **Demo:** `<demo link: added after James deploys, see DEPLOY.md>`. No login, English, made-up people.
- **Click first:** the demo opens on *Tonight*, "What should Alex and Sam eat tonight?". On a laptop option 1 is already open on the right (on a phone, tap it). Press **Cook this**, watch both people's numbers change, then press **Undo**. Then open **Activity** to see both on the record, and press **Why these numbers?** on any meal.
- **How AI was used to build it:** [docs/ai-process.md](docs/ai-process.md).
- **The three-minute pitch:** [docs/video-outline.md](docs/video-outline.md).
- **Screens at 1440 px and 390 px:** [docs/screens/](docs/screens/). **Design rules:** [DESIGN.md](DESIGN.md).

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
| 14 Dec 2026 | Answers | Applied James's answers to questions 9 to 12 in [QUESTIONS.md](QUESTIONS.md): ±40% stays for a generic-table match; ticking the shopping list stays act-then-undo and the shopping reminder keeps proposing the plan; the target rule now runs every Monday in the real app and only ever proposes; the log keeps naming Gemini. |
| 14 Dec 2026 | 5. Restrained look | New colour and type tokens: neutral greys for the frame, four meaning colours (primary action, success, warning, danger) and the two fixed person colours; nothing else has colour. A plain system font with two weights and tabular numbers everywhere. One primary button per screen; Undo, Not now and "Why these numbers?" are quiet text buttons. No 3D buttons and no pill-outlined tabs. The demo has no confetti, no full-screen streak celebration and no flame on the partner's row; the small header flame stays, in grey. Light by default; dark follows the system with the same rules. Every text colour pair checked against WCAG AA, and the failures fixed. [DESIGN.md](DESIGN.md) is now version 3 and says what was traded away. New tests check the demo path for confetti, 3D buttons and more than one primary button. |
| 14 Dec 2026 | 6. Ship and tell | Retook every screenshot in light mode at 1440 and 390 px from the production server in demo mode. Wrote [docs/ai-process.md](docs/ai-process.md), [docs/video-outline.md](docs/video-outline.md) and [DEPLOY.md](DEPLOY.md) (not deployed yet). This "Start here" and the table below. |
| 15 Dec 2026 | 7. English everywhere and polish | English is now the default language of the whole app, not only the demo (`DEFAULT_LANG=zh` brings back the Chinese default; the switch still offers Chinese). The login and first-setup pages, their error messages and the push notification title are translated. Every document in the repository is now in English. Interface: the demo bar is one row on a laptop and two on a phone, and spans the full width on every page; on a laptop the Tonight panel opens the top-ranked option by itself, so both plates and Cook this are on the first screen; option cards put the reasons that did not move the ranking on one grey line; after Cook this the panel shows each person's new number, what it was before dinner and Undo above the portion table, and no toast covers it; Today uses names instead of initials, shows whole meal names and has two columns on a laptop; ranges that go below zero read "−240 to 540 kcal"; the stray focus box on panel titles is gone; Settings in the demo no longer shows setup instructions for keys, tokens and passwords. The 17 screenshots in [docs/screens/](docs/screens/) were retaken from the production build, with the server clock set to 18:30 so the made-up day is seen at dinner time. |

## Does every Must item pass?

Checked on 14 Dec 2026 against [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md). Test names are from `web/src/lib/__tests__/`; screenshots are in [docs/screens/](docs/screens/).

| # | Must item | Pass? | Evidence |
|---|---|---|---|
| 1 | Open door: `/demo` with no login, made-up people and data, Reset demo | Pass on a local production build; the live link waits for James to deploy | `demo-english.test.tsx` (the door signs in and sets English); `demo.test.ts` "seeds two made-up people with opposite goals and 14 days of data", "reset restores the starting numbers…", "refuses to touch a database with a real person in it"; the demo bar in every screenshot |
| 2 | English: no Chinese on the demo path; a switch keeps Chinese | Pass | `demo-english.test.tsx` "no response on the demo path has a Chinese character", "no page or card on the demo path renders a Chinese character", "the language switch keeps Chinese"; the screenshot script also checks the page text |
| 3 | Tonight: the question, each person's calories, protein, exclusions and recovery, three ranked options with reasons | Pass | `tonight.test.ts` "asks the question with both names, shows each person's inputs and three ranked options with reasons"; `tonight-1440.png`, `tonight-390.png`, `tonight-390-inputs.png` |
| 4 | Detail panel with the two-person table; Cook this writes back to both and to the log; Undo reverses it | Pass | `tonight.test.ts` "Cook this writes both plates back; Undo reverses all of it"; `trust.test.ts` "Cook this writes an event for both plates…"; `demo-english.test.tsx` "Tonight's panel: the whole portion table, Total included, comes before Cook this"; `tonight-detail-*.png`, `tonight-cooked-*.png` |
| 5 | Every calorie and protein number shows a source and a rough range; the rule is in DESIGN.md | Pass | `demo-english.test.tsx` "every calorie number on Tonight, Today, the log and the Why panel carries a source and a rough range"; `trust.test.ts` "rough ranges…"; DESIGN.md section 14 |
| 6 | Why panel: what was recognised, rule or model, a correction that is recorded | Pass | `trust.test.ts` "the Why panel shows the items, their table match and the path; a correction changes the totals and is recorded"; `why-*.png`, `why-correct-*.png` |
| 7 | Two levels of autonomy: logging acts with undo; plan, targets and shopping are proposed and applied only after a yes | Pass | `trust.test.ts` "logging a meal writes an event; undo…", "a proposal changes nothing until it is applied…", "Not now leaves everything as it was"; `demo-english.test.tsx` "the week's plan and the shopping list, proposed first"; `proposal-*.png` |
| 8 | Activity log: time, actor, object, change; undo on reversible entries | Pass | `trust.test.ts` "the demo opens with a log that is not empty…", "Cook this can also be undone from the activity log, by the other person"; `demo-english.test.tsx` "the activity log, the Why panel and a proposal"; `activity-*.png` |
| 9 | Tonight, detail panel, Why panel and activity log usable at 1440 and 390 px | Pass | The 17 screenshots in `docs/screens/` at both widths; the screenshot script checks for sideways overflow at each step; `demo-english.test.tsx` "Tonight on a phone: options first…" |
| 10 | Restrained look: greys, four meaning colours, two person colours; no confetti or 3D buttons; DESIGN.md says why | Pass | `demo-english.test.tsx` "the demo path has no confetti, no 3D buttons and at most one primary button per screen", "the colour tokens are neutral greys, four meaning colours and two person colours", "the demo never shows the full-screen streak celebration"; DESIGN.md version 3 |
| 11 | Checks pass in `web/`: `npx vitest run`, `npx eslint src`, `npx next build` | Pass | Run on 14 Dec 2026 at the end of Phase 6, with `npx tsc --noEmit` too; output in the Phase 6 run's summary |
| 12 | Screenshots of the four screens in item 9, at both widths, in `docs/screens/` | Pass | `tonight-*`, `tonight-detail-*`, `why-*`, `activity-*` at 1440 and 390, all light mode |
| 13 | Honest README: English, an existing solo project first built on 6 Dec 2026, what changed and when, which AI tools | Pass | This file: "Authorship and history", "What changed for the challenge", "AI tools used" |

Open questions for James are in [QUESTIONS.md](QUESTIONS.md) (13 and 14); none of them blocks a Must item.

## AI tools used

| Tool | Used for |
|---|---|
| Claude Code (Claude Opus 5.5 and Claude Fable 5.2) | Building the app: writing and changing the code, the tests and the documents, both for the original app and for the challenge work. |
| Google Gemini (inside the app, called from the server) | Reading food photos, voice and free text: turning them into a list of foods and grams, and classifying unclear messages. Nutrition numbers come from the app's own food table, not from the model. |
| Claude Code, with four sets of community review rules | The four design reviews in [design-review/REVIEW.md](design-review/REVIEW.md). Each review of the first Figma screens used a different rule set: pbakaus/impeccable, jakubkrehel/skills, Leonxlnx/taste-skill, and oil-ui with ui-ux-pro-max. James then decided which findings to follow. |
| Claude Code, searching the web | The recipe research in [recipes/recipe-research.md](recipes/recipe-research.md). It recorded which sources it could and could not open. James checked the result. |
| None | The Figma screens. James designed them himself; no AI design tool was used. |

## Demo

Run the app with `DEMO_MODE=1` on its own database and open `/demo`. No login is needed, and every person and number there is made up. See [`web/README.md`](web/README.md#demo-mode). To put it online, follow [DEPLOY.md](DEPLOY.md).
