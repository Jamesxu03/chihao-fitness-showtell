# Three-minute pitch: outline

A pitch, not a feature tour. One problem, how it was broken down, how the AI is kept honest, then the demo clicked through in order. Timings are rough. Screenshots are in [docs/screens/](screens/); record the demo itself from the live link in a private window, light mode, English.

| Time | Section | Screenshot |
|---|---|---|
| 0:00–0:30 | 1. Why this problem | `tonight-1440.png` |
| 0:30–1:00 | 2. How it was broken down | `tonight-1440.png`, then `tonight-390-inputs.png` |
| 1:00–1:50 | 3. Where AI helps, and its short leash | `why-1440.png`, `proposal-1440.png`, `activity-1440.png` |
| 1:50–2:40 | 4. The demo, clicked through | `tonight-detail-1440.png`, `tonight-cooked-1440.png`, `tonight-conflict-1440.png`, `why-correct-1440.png`, `activity-390.png` |
| 2:40–3:00 | 5. What comes next | `tonight-390.png` |

## 1. Why this problem is worth solving (0:00–0:30)

*On screen:* `tonight-1440.png`, the question at the top.

- Two people, one kitchen, opposite goals: Alex is trying to gain muscle, Sam to lose fat, and Sam doesn't eat pork or seafood.
- Every evening the same hard decision: what do we cook, and how much does each of us eat from the same pot?
- Calorie apps are built for one person and a diary. This is built for one decision, made by two people, at 6 pm.
- Say plainly: this is an existing solo project, first built on 6 Dec 2026 for two real people; the demo uses made-up people and data.

## 2. How it was broken down (0:30–1:00)

*On screen:* `tonight-1440.png` (three columns), then `tonight-390-inputs.png` (the same on a phone).

- **Objects:** people, meals, recipes, readings (weight, recovery), the shelf and the plan. The left column is the inputs: each person's calories and protein left, exclusions, recovery, plus favourites, what was cooked this week, leftovers and the shelf. Each one opens, and each one is labelled "Used in ranking" or "Context only". Recovery, leftovers and the shelf are context only, and the screen says so.
- **Actions:** cook and log. Every change is a named action that writes back and can be taken back.
- **Ranked options with reasons:** three dinners. The first reason is always the **pair fit**, a score out of 100: split this pot two ways, and how close does each person end the day to their own target? "Pair fit 100: both end the day on target", or "Pair fit 97: Sam ends 18 g short of protein". Then the smaller reasons (a saved favourite, cooked this week, ready in time). The reasons add up to the score; nothing is hidden.
- Worth one honest sentence: the first version of this ranking, written by the AI, did not use either person's numbers and carried a hidden bonus for one dish. It looked right on the screen. Checking the top option against the numbers found it (see [ai-process.md](ai-process.md)).
- The decision comes first. Not a dashboard.

## 3. Where AI helps, and where it is kept on a short leash (1:00–1:50)

*On screen:* `why-1440.png`, then `proposal-1440.png`, then `activity-1440.png`.

- **What the model does:** Gemini reads a food photo, a voice note or a sentence into foods and grams. That's all. The calories come from the app's own food table.
- **Sources and rough ranges:** every calorie and protein number says where it came from (photo estimate, typed, recipe, product label, generic table) and a rough range from a written rule: ±5% for a label up to ±40% for a generic table entry. It is labelled "rough range", never "confidence".
- **The Why panel** (`why-1440.png`): what was recognised, which table row each food matched, and whether a fixed rule or the model handled it. Any item can be corrected, and the correction goes on the record.
- **Two levels of autonomy:**
  - cheap and reversible acts at once and offers Undo: logging a meal, Cook this, ticking the shopping list;
  - anything that affects both people or several days is proposed, with before and after, and waits for Apply (`proposal-1440.png`): the week's plan, a person's daily target, adding to the shopping list. A rule proposes a new target once a week; a target never changes without a person pressing Apply.
- **The activity log** (`activity-1440.png`): every change with time, who or what did it (a person, a fixed rule or the model, named "Gemini"), the object and the change. Undo on the ones that can be taken back.

## 4. The demo path, clicked through (1:50–2:40)

Click in this order. Say one sentence per step.

1. Open the demo link in a private window. No login, English, the Tonight screen. (`tonight-1440.png`)
2. Point at the grey bar: made-up people, "View as" Alex or Sam, Reset demo.
3. Click option 1. The panel opens with the two-person portion table from one pot, Total and rough range included. (`tonight-detail-1440.png`)
4. Press **Cook this**, the one primary button on the screen. Both people's numbers change; the panel shows each new number, what it was before dinner, and Undo. (`tonight-cooked-1440.png`)
5. Press **Undo**. Both numbers go back.
6. Set "View as" to Sam, open **Chat** and type `a croissant and a latte`. Go back to Tonight: "No option fits both tonight". The three options are now the trade-off: the best all-round, the closest for Alex, the closest for Sam, each saying who ends short and by how much. The app does not pick a winner it cannot defend. (`tonight-conflict-1440.png`)
7. Click Alex in the inputs, then a logged meal: the Why panel. Press **Correct** on one item and change the grams. (`why-correct-1440.png`)
8. Open **Activity**. The cook, the undo, the snack and the correction are all there, with who did each. Press **Apply** on the target proposal, then **Undo** on its row.
9. Narrow the window, or show the phone recording: the same path at 390 px, options first. (`activity-390.png`)

Nine steps in 50 seconds is tight. If it runs over, cut step 7 (section 3 already shows the Why panel) before cutting step 6.

## 5. What comes next with more time (2:40–3:00)

*On screen:* `tonight-390.png`.

- Sample food photos on the demo page, so a reviewer can try photo logging without their own photo.
- Let recovery and leftovers move the ranking, with a "what changed my mind" note when they do. Today they are shown as context only, and labelled that way.
- Pair fit for the week's plan, not only for tonight.
- Check the rough-range rule against weighed meals, and tighten it where the evidence allows.
- Let the household set the rule's limits, and see why a proposal was or wasn't made in a week.
- Close: one decision, its evidence, and an undo. That is the whole idea.
