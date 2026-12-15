# Challenge plan

The goal and the checks are in [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md). This file is the order of work.

Read first: `web/AGENTS.md` (this Next.js version differs from older ones), `DESIGN.md`, `design-review/REVIEW.md`.

## How the app is built today

| Area | Where | Note |
|---|---|---|
| Pages | `web/src/app/` | Chat (`page.tsx`), `today/`, `workout/[id]/`, `settings/`, `setup/`, `login/` |
| Intent routing | `web/src/lib/agent/route.ts` | Fixed rules first; anything unclear goes to Gemini |
| Meal logging | `web/src/lib/agent/food.ts` | Rule parser, then Gemini for unknown dishes and photos |
| Dinner ranking | `web/src/lib/recipes/suggest.ts`, `fit.ts` | `score()` adds and subtracts points and returns the reasons. Since 15 Dec 2026 the first reason is pair fit (`fit.ts`), from both people's remaining calories and protein |
| Actions | `web/src/lib/agent/actions.ts` | `runAction()` already has `food.undo`, `portion.cook`, `plan.pick` |
| Today data | `web/src/lib/today.ts` | Per-person remaining calories, protein, weight trend, readiness |
| Data | `web/src/lib/db/schema.ts` | One household per database. `food_logs.source` and `wearable_daily.source` already exist |
| Login | `web/src/lib/auth.ts`, `web/src/proxy.ts` | Every page redirects to `/login` |
| Text | Components and `lib/` | Chinese strings are written inline; `<html lang="zh-CN">` |

Two facts shape the plan:

- **One household per database.** Tables such as `meal_plans` and `cooked` have no household column. So the demo gets its own deployment and its own database, shared by all visitors, with a reset. Do not try to isolate each visitor.
- **The reasons already exist.** `score()` knows why a recipe ranks where it does. The work is to return those reasons and show them, not to invent them.

## Phase 0. Make the copy safe to show

1. Scan the history for keys (none were found on 14 Dec 2026; check again before going public).
2. List the personal details in `PLAN.md` and `app-teardown-and-plan.md`. Ask James whether to remove or rewrite them.
3. Write the root `README.md` in English with the authorship statement.

Done when: the README exists and the list of personal details is in front of James.

## Phase 1. Open door (`/demo`)

1. Add `DEMO_MODE`. When it is on, `/demo` creates a session for the first demo person without a password. Everything else behaves as normal.
2. Write `web/src/lib/demo/seed.ts`: two made-up people (one gaining, one losing, one with food exclusions), 14 days of meals, weights and wearable readings, a plan for the week, and a shelf of products.
3. Add "Reset demo" (wipe, then seed). Also reset on a schedule.
4. Protect the model: a per-visitor rate limit, and the fixed-rule path when the limit is hit or no key is set. Say so in the interface when the fallback is in use.
5. Add a "view as" switch between the two people. The opposite goals are the point of the demo.

Done when: a private browser window reaches the Tonight screen from `/demo` in one click, and Reset restores the starting numbers.

## Phase 2. English

1. Add `web/src/lib/i18n/` with `en` and `zh` dictionaries and a `t()` helper. The language comes from a cookie. `/demo` sets English.
2. Move the strings on the demo path first: Tonight, detail panel, meal card, Why panel, activity log, chat input, quick replies.
3. Add English names for recipes (`recipes/data.ts`) and foods (`nutrition/foods.ts`).
4. Extend the fixed rules in `route.ts` and the meal parser so common English phrases work ("what's for dinner", "two eggs and toast", "72.3 today").
5. Tell Gemini which language to answer in.
6. Add a test that renders the demo path in English and fails on any Chinese character.

Done when: that test passes.

## Phase 3. The Tonight screen

This replaces the read-only Today page as the first screen.

1. **Question.** "What should A and B eat tonight?"
2. **Inputs strip.** For each person: remaining calories and protein, exclusions, recovery state. For the household: leftovers and what is on the shelf. Each item opens its object.
3. **Three options.** Change `suggest()` to return the reasons with each recipe, for example "ready by 19:40", "not cooked in the last 7 days", "fits B's lower-calorie target". Show what each option does to each person's day.
4. **Detail panel.** A side panel at 1024 px and wider, a bottom sheet below that. It holds the two-person portion table, which the design reviews called the most distinctive part of the product.
5. **Cook this.** One primary button. It calls the existing `portion.cook` action, then shows a confirmation with Undo.
6. **Layout.** Three columns on a laptop (inputs, options, detail); one column on a phone.

Done when: Must items 3, 4 and 9 pass.

## Phase 4. Trust

1. **Events table.** Add `events` to the schema: time, actor (`person:<id>`, `rule` or `model`), action, object, before, after, reversible. Write an event inside `runAction()` and inside `logFood()`.
2. **Activity log page.** Newest first, with undo on reversible entries.
3. **Sources and ranges.** Carry the source on every nutrition number. Add a range rule by source and write it in `DESIGN.md`. Label it "rough range". Never present it as measured accuracy.
4. **Why panel.** For a logged meal: the items and grams recognised, the table each one matched, and whether a rule or the model handled it. Editing an item writes an event.
5. **Two levels of autonomy.** Keep act-then-undo for meal logging. For the week's plan, targets and the shopping list, show the proposed change as a before-and-after and apply it only after a yes.

Done when: Must items 5, 6, 7 and 8 pass.

## Phase 5. Restrained look

1. Rewrite the colour and type tokens in `web/src/app/globals.css`: neutral greys, four meaning colours, two person colours, tabular numbers.
2. Remove the 3D buttons and the celebration animation from the demo path.
3. Check contrast against WCAG AA.
4. Update `DESIGN.md` to version 3. State the trade-off plainly: the playful version was built to keep two people with short attention logging every day; this version is built to make one decision and its evidence easy to read.

Done when: Must item 10 passes.

## Phase 6. Ship and tell

1. Run the three checks in `web/`.
2. Save the screenshots in `docs/screens/`.
3. Stretch: `docs/ai-process.md` and `docs/video-outline.md`.
4. James deploys the copy as a new Vercel project with its own database and its own capped Gemini key.

## If time runs short

Do the phases in this order and stop where time ends: 1, 2 (demo path only), 3, then from phase 4 only sources and ranges plus the Why panel, then 5. A reviewer who cannot get in, or cannot read the screen, sees none of the rest.

## A note on the three-hour limit

The challenge allows an existing solo project if that is stated. This plan is more than three hours of work. Keep the commits on this branch small and dated, so the README can say exactly what was done for the challenge and how long it took.
