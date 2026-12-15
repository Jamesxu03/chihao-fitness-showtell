# How AI was used to build this

This app is a solo project by James. AI did a lot of the typing, and some of the thinking. This page says where, with examples from this repository. Commit hashes link the claims to the history; everything quoted here is in the repository.

Three AI tools were involved:

| Tool | What it did |
|---|---|
| Claude Code (Claude Opus 5.5 and Claude Fable 5.2) | Wrote and changed the code, the tests and the documents; ran the four design reviews; did the recipe research. |
| Google Gemini, inside the app | Reads food photos, voice and free text into a list of foods and grams. The numbers come from the app's own food table, not from the model. |
| None | The Figma screens. James designed them himself. |

## 1. Four AI design reviews, and what James kept

Before building, James had Claude Code review the first Figma screens four times, each time with a different set of community review rules ([design-review/REVIEW.md](../design-review/REVIEW.md), 5 Dec 2026):

| Review | Rule set | Verdict, in short |
|---|---|---|
| A | pbakaus/impeccable | 27/40, the top of "acceptable" |
| B | jakubkrehel/skills | one contrast failure, one invisible control, radii that do not nest |
| C | Leonxlnx/taste-skill | clean but with no personality, "the default health app" |
| D | oil-ui with ui-ux-pro-max | the meal-logging flow had a logic error and many missing states |

The reviews disagreed in places, so the summary ends with four open choices. James decided. Where each decision is written down is [DESIGN.md](../DESIGN.md).

**Accepted** (the summary's "must change" list, all eight):

- Logging said "logged" before the person had confirmed, and two taps logged twice (A, D). Now a meal is logged at once and offers Undo. This became the app's first autonomy rule, and later the act-then-undo half of the challenge's "two levels of autonomy".
- Two solid buttons fought on the Today page (all four). Now one primary button per screen. Version 3 of DESIGN.md enforces it with a test.
- Radio circles on recipe options suggested "pick, then confirm" when a tap acted at once (all four). Now whole rows with a `›`.
- Colours and "you" followed the phone, so the same person turned a different colour on the other phone (all four). Now each person has one fixed colour, and text uses names.
- "Can still eat" is wrong for the person gaining (C, D). Now "left to eat" for the person gaining and "can still eat" for the person losing.
- The bar and the big number pointed opposite ways (A, B, D), tap targets were under 44 px (all four), and three colour pairs failed contrast (B, A). All fixed.

**Accepted from "should change":** one flat two-person portion table instead of cards inside a card (A, C), which three reviews called the most distinctive part of the product and which is now the centre of the Tonight panel; sentences instead of "·"-joined fragments; no "recovery 72%" without a source (A, C), which grew into the rule that every number shows its source; four type sizes and tabular numbers; nested radii; a translucent top bar; grouped spacing; only the users' own photos (C); a dark palette from the start (A).

**Rejected, or decided differently:**

- Review C's "ink-black buttons, no brand green". Version 2 went the other way, bright and playful. Version 3 (Phase 5 of the challenge) now has a single indigo primary on a grey frame.
- All three background proposals (keep the off-white, iOS grey, or C's paper colour). The page stayed white ("v1 history" in DESIGN.md).
- "Too much green; make your own chat bubble grey" (B, C). Rejected in version 2, which kept a light-green bubble. Version 3 adopted it: the bubble is grey now.

## 2. Recipe research, and what the AI could not open

[recipes/recipe-research.md](../recipes/recipe-research.md) (5 Dec 2026) was done with Claude Code searching the web. James checked the result. The document starts with its own rules: every URL was really found or opened, numbers are copied only from the source, and anything the AI estimated is marked as an estimate. Then it says, under the heading "which sources opened and which did not (honestly)":

- **Opened in full:** RecipeTin Eats, Pinch of Yum, Skinnytaste, Korean Bapsang, Tiger (the rice-cooker maker), Andy Cooks, BBC Good Food's Middle East site, By Andrea Janssen, a Seattle Times archive, and smzdm.
- **Search snippets only:** Waitrose recipe pages (the connection was refused, so the document asks for every Waitrose number to be checked on the site), Xiaohongshu (needs a login; it did not log in or get round it), and Reddit (does not allow fetching).
- **Could not open:** Xiachufang (sent to a captcha, which it did not try to get round), Zhihu (an empty page), BBC Good Food UK (blocks crawlers), and Delicious magazine, Just One Cookbook and Eating Bird Food (403).

Each recipe also records how far its source could be trusted (`"source_access": "full | snippet_only | blocked"`), and where it could only see a snippet it says so next to the recipe, for example "page not opened, exact URL not verified". The same habit shows in the app: every calorie number says where it came from and how rough it is.

## 3. Building the challenge version in rounds, from a written goal

The challenge work (14 Dec 2026, on a branch called `challenge`, since merged into `main`) was done with Claude Code in rounds. Three files steer it:

- [CHALLENGE_GOAL.md](../CHALLENGE_GOAL.md): the goal in one sentence, the principles (decision first, evidence shown, every step reversible; borrowed thinking, not a borrowed look), a numbered **Must** list that defines done, a **James decides** list ("stop and ask; do not guess"), and a **Never** list (no real data, no invented confidence figures, no keys in commits). Its last section is the goal text pasted into Claude Code's `/goal`.
- [CHALLENGE_PLAN.md](../CHALLENGE_PLAN.md): the order of work in phases 0 to 6, each with "done when", and what to cut if time runs short.
- [QUESTIONS.md](../QUESTIONS.md): the run writes down what only James can decide, says what it did meanwhile so nothing waits, and stops. James answers inline ("Answer inline and the next run picks them up"), and the next run writes the answer under the question, marks it answered and makes the code match.

A round looks like this in the history:

1. A phase lands as a few small commits with plain messages, for example the Tonight screen: `c011d51` (return the reasons `score()` already used), `fb79529` and `17eecba` (cook and undo, with a test), `d56e649` (the screen), `3389631` (screenshots).
2. The run lists new questions. By the end of Phase 2 there were eight; Phase 4 added four, Phase 5 one and Phase 6 one.
3. James answers. In `acff426` and `19c1c68` the answers are written in and applied. Some answers changed the product: the demo people became Alex and Sam (`ced2ab4`), the large streak card left the demo (`48238ef`), and the target rule now runs weekly but only ever proposes (`19c1c68`).
4. A test guards what was agreed. The English demo test walks the whole demo path through the real API routes and fails on any Chinese character. Later phases added checks for sources and ranges, for one primary button per screen, and for no confetti.

Every round ends with the same checks in `web/`: `npx tsc --noEmit`, `npx vitest run`, `npx eslint src` and `npx next build`.

## 4. Where the AI was wrong or went off track

| What went wrong | How it showed | Fixed in |
|---|---|---|
| **Helper agents cut off half way.** Phase 2 (English) was split across helper agents that stopped before they finished. | Their partial work went in as one 51-file commit with the message "phase 2" (`a80d91b`). One edit had put a comment in the middle of a line in `actions.ts` (`name: f?.zh ?? i.food, // stored in Chinese, shown localised grams: i.grams, …`), which commented out the rest of the object, so the file no longer parsed. The English demo test's setup was also unfinished. | `6428f9b`, two minutes later: "Fix the syntax error in actions.ts and the English demo test setup". Later runs were asked to work in the foreground, without helper agents. |
| **Two runs started in the same folder at once.** While the Phase 2 repair run was working, James started the same prompt again from a second terminal. | The second run noticed the first one (another process with the same prompt, files changing under it, and a commit landing seconds after it started), stopped before editing anything, and asked which run to keep. James kept the first. Nothing was overwritten. | No fix was needed: the second run made no changes. Since then every run starts by checking `git status` and stops if it finds changes it did not make. The round-3 run used that rule: it stopped when James edited QUESTIONS.md by hand mid-run, and the next run applied his answers. |
| **A personal detail stated wrongly.** Phase 0 listed a health detail as applying to "both" people. | James: it applies to only one, so "both" was wrong as well as personal (QUESTIONS.md, question 1). | `10808ac`, `a3b1883`, `bc51869`: the detail is no longer named anywhere, and docs, code comments and test people were made neutral. |
| **Real initials on the demo path.** AI-written recipe steps and tips used one real person's initial and "your favourite". | Found while listing personal details (QUESTIONS.md, question 1). | `c08297a`: the steps and tips are neutral. |
| **The Cook this button hid the table.** The first Tonight panel kept Cook this stuck in view (`8e19bfc`), over the portion table. | At some window heights the Total row was hidden behind the button; James asked for the whole table above it. | `2d59c40`: the whole table comes first and the button sits under it. A test now checks that order. |
| **A rule described as running when it did not.** DESIGN.md called the target rule "weekly" (`f7e355d`), but it ran only when the demo was seeded. | The wording did not match the code. | `0d780f3` changed DESIGN.md and QUESTIONS.md to say it ran only in the demo; after James's answer, `19c1c68` made it run weekly. |
| **Phase 5's first pass.** The new card style sat outside Tailwind's layers, so a selected option card showed no selected border. Grey text dimmed with opacity fell to about 3.3:1, below WCAG AA. | Seen on the first round of light-mode screenshots. | `f8658ba`: the styles moved into the components layer, the dimming became grey fills and strike-through, and the screenshots were retaken. |
| **A background task against instructions.** In the Phase 5 and 6 run, the brief said to work only in the foreground, but the run started the screenshot server as a background task. | It is not in the history; it is recorded here so the list is complete. | Stopped at once. The server now starts, serves the screenshots and stops inside one foreground command. |

| **A ranking that did not use the numbers on the screen.** The AI-written `score()` ranked dinners on time, favourites and tags. It never read either person's remaining calories or protein, and it gave short-rib dishes a hidden +3. | James asked what the first reason behind the ranking was. On the made-up day short ribs ranked first, yet they left Sam 74 g short of protein, the worst of the 32 dinners both could eat. The screen said "ranked from the inputs shown", which was not true. | 15 Dec 2026: pair fit is now the first reason (DESIGN.md, section 16); each input is labelled "Used in ranking" or "Context only"; the +3 is gone and the preference is a saved favourite that anyone can see. |

What these have in common: the AI was fast and mostly right, and the mistakes were the kind a written goal, a test or a screenshot catches. That is why the goal has a checkable Must list, why the demo path has a test that renders every screen, and why every phase ends with screenshots in [docs/screens/](screens/).
