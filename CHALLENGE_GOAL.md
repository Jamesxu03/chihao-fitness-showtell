# Challenge goal

This file sets the goal for adapting "Eat well, train well" for a Product Design Show & Tell challenge.
The first three commits on `main` are the original app as it stood on 6 Dec 2026. Everything done for the challenge is the diff from the third commit to the newest one (`git diff c612fe2 HEAD`).

The steps are in [CHALLENGE_PLAN.md](CHALLENGE_PLAN.md).

## The goal, in one sentence

A reviewer who has never seen this app opens one link, with no login, in English, and in under a minute:

1. understands one hard decision: what two people with opposite goals should eat tonight;
2. sees what data the AI used and how sure it is;
3. makes the call with one action that writes back;
4. can undo it.

## Principles: decision first, evidence shown, every step reversible

These are borrowed from how Palantir's products think. Borrow the way of thinking. Do not copy the look, the name or the logo.

| Principle | In this app |
|---|---|
| Objects, links, actions | Person, Meal, Recipe, Product, Reading and Plan are the nouns. Every change is a named action. |
| Decision first | The first screen is the decision (tonight's dinner), not a dashboard. |
| AI proposes, with evidence | Every suggestion lists the reasons behind it. The first reason is pair fit: how close one pot leaves each person to their own target. |
| Say what was used | Each input is labelled "Used in ranking" or "Context only". No rule is hidden. |
| Show the trade-off | When no option fits both people, the screen says so and shows who each option leaves short. |
| Autonomy follows reversibility | Cheap and reversible: act, then offer undo. Affects both people or several days: propose, then wait for a yes. |
| Every number has a source | Calories and protein show where they came from and a rough range. |
| Everything is on the record | An activity log shows who or what did each thing, and offers undo. |
| Restraint | Grey frame. Colour only carries meaning. One primary action per screen. |

## Must (done means all of these pass)

1. **Open door.** `/demo` opens without login. It uses made-up people and made-up data. A "Reset demo" control restores the starting state.
2. **English.** No Chinese text appears on the demo path in English mode. A language switch keeps Chinese available.
3. **Tonight screen.** It shows:
   - the question;
   - each person's remaining calories and protein, their exclusions and their recovery state;
   - three ranked options, each with its reasons.
4. **Action and undo.** Picking an option opens a detail panel with the portion table for both people. "Cook this" writes back: both people's numbers change and the activity log gains an entry. Undo reverses all of it.
5. **Sources and ranges.** Every calorie and protein number on the demo path shows its source (photo estimate, typed, recipe, product label or generic table) and a rough range. The range rule is written down in `DESIGN.md`.
6. **Why panel.** A logged meal can be opened to show what the AI recognised, which path handled it (fixed rule or model), and lets the person correct it. The correction is recorded.
7. **Two levels of autonomy.**
   - Logging a meal acts at once and offers undo.
   - Changing the week's plan, a person's targets or the shopping list is proposed first and applied only after a yes.
8. **Activity log.** Lists every action with time, actor (a person, a rule or the model), the object and the change. Reversible entries offer undo.
9. **Works on a laptop and a phone.** Tonight, the detail panel, the Why panel and the activity log are usable at 1440 px and 390 px wide.
10. **One clear look.** The playful look from the Figma page "Tonight · 1440 · Final". Cool greys, four meaning colours and the two fixed person colours, one pressable primary button per screen, no confetti, and no motion under reduced motion. `DESIGN.md` section 17 says what changed and why. (The restrained look it replaced is version 3 in `DESIGN.md`.)
11. **Checks pass.** In `web/`: `npx vitest run`, `npx eslint src` and `npx next build`.
12. **Evidence.** Screenshots of the four screens in item 9, at both widths, are saved in `docs/screens/`.
13. **Honest README.** The root `README.md` is in English and states:
    - this is an existing solo project, first built on 6 Dec 2026;
    - what was changed for the challenge, and when;
    - which AI tools were used, and for what.

## Stretch (only after every Must passes)

- Sample food photos on the demo page, so a reviewer can try photo logging without their own photo.
- A "what changed my mind" note on the Tonight screen when recovery data or leftovers moved the ranking.
- `docs/ai-process.md`: the prompts, the four AI design reviews, and where the AI was wrong.
- A three-minute video outline in `docs/video-outline.md`.

## James decides (stop and ask; do not guess)

- The names of the two made-up demo people.
- Whether the flame streak stays on the demo path.
- Making this repository public.
- Deploying, and anything that needs a key, a secret or a paid service.
- Removing or rewriting the personal details in `PLAN.md` and `app-teardown-and-plan.md` before anyone else sees the repository.

## Never

- Show real data about either real person.
- Use Palantir's name, logo or product names in the interface.
- Invent a confidence figure. Use the written range rule, and label it as a rough range.
- Commit a key or a secret.

## Goal text for Claude Code

Paste this after `/goal`. It is the Must list in a form that can be checked.

```text
Every "Must" item in CHALLENGE_GOAL.md passes on `main`: (1) /demo opens with no login, uses made-up people and data, and has a working Reset demo control; (2) in English mode no Chinese text appears on the demo path, and a language switch keeps Chinese; (3) the Tonight screen shows the question, each person's remaining calories and protein, exclusions and recovery state, and three ranked options with reasons; (4) picking an option opens a detail panel with the two-person portion table, "Cook this" updates both people's numbers and the activity log, and Undo reverses it; (5) every calorie and protein number on the demo path shows a source and a rough range, and the range rule is written in DESIGN.md; (6) a logged meal opens a Why panel showing what was recognised and whether a rule or the model handled it, and a correction there is recorded; (7) logging a meal acts at once with undo, while changes to the week's plan, targets or shopping list are proposed and applied only after a yes; (8) the activity log lists each action with time, actor, object and change, with undo on reversible entries; (9) Tonight, the detail panel, the Why panel and the activity log work at 1440 px and 390 px, with screenshots of each at both widths saved in docs/screens/; (10) the demo path uses neutral greys, four meaning colours and two person colours, with no confetti or 3D buttons, and DESIGN.md explains why; (11) in web/, `npx vitest run`, `npx eslint src` and `npx next build` all pass with their output shown; (12) the root README.md is in English and states that this is an existing solo project first built on 6 Dec 2026, what changed for the challenge, and which AI tools were used. Stop and ask instead of guessing on anything listed under "James decides".
```
