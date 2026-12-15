# DESIGN.md: default design rules (v3)

> Every interface (Figma and code) follows this file by default. To change a rule, change it here first.
> Sources: the UI/UX principles you gave + the conclusions of the four reviews in [design-review/REVIEW.md](design-review/REVIEW.md) + the "restraint" principle in [CHALLENGE_GOAL.md](CHALLENGE_GOAL.md).
> Direction (v3, 2026-12-14): **a grey frame, colour only carries meaning, one primary button per screen.**

## Version 3 in brief

**The trade-off, plainly.** Version 2 was playful on purpose: chunky 3D buttons, a bright colour for every kind of thing, a flame streak, full-screen celebrations and confetti. It was built to keep two people logging every day, one of whom finds it hard to stay focused. Version 3 gives some of that up. It is built to make one decision (what two people with opposite goals eat tonight) and its evidence easy to read: where each number came from, how rough it is, and who or what changed it. Colour that does not mean anything competes with the colour that does, so it goes.

- **Frame:** neutral greys. **Meaning colours:** primary action, success, warning, danger. **People:** one fixed colour each. Nothing else gets colour.
- **One primary button per screen.** Secondary actions such as Undo, Not now and "Why these numbers?" are quiet text buttons.
- **No 3D buttons, no confetti, no full-screen celebration on the demo path.** The small flame and day count in the header stay, in grey.
- **One plain system sans, two weights (400, 600), tabular numbers for every number.**
- **Light by default.** Dark mode follows the system setting and keeps the same rules. Every text colour pair passes WCAG AA (table in section 6).
- **What it costs:** less pull to come back every day. The real app (not the demo) keeps the large streak card and the once-a-day celebration for the two real users, restyled to these tokens; whether to keep them is an open question in [QUESTIONS.md](QUESTIONS.md).

---

## 1. Product-level rules

One of the two users finds it hard to stay focused, so the interface has to stay minimal. v3 adds one rule on top of that: the first screen is one decision (what to eat tonight), and its evidence must be readable at a glance.

- The first screen is **Tonight**: the question, the two people's inputs, three ranked options and the reasons. Chat, Today and Activity are the other three places.
- **One primary button per screen** (solid, in the primary colour). The rest are secondary buttons (thin grey border) or quiet text buttons. A decision point has at most 4 options.
- **Cheap and reversible: do it first, then offer Undo. Affects both people or several days: propose first** (see section 15).
- Flame: only the small flame and day count in the header stay, in grey. The demo has no large streak card, no full-screen celebration and no confetti, and the partner's row on Today shows no flame either.
- Remind proactively, but only once per thing (see section 10).

## 2. Affordances & Signifiers

- **Related things go in one container**: both people's portions sit in the same table, and the shopping list is grouped by supermarket aisle.
- Anything tappable must look tappable: a whole row is tappable → `›` on the right; buttons have a solid fill or a thin border; text buttons use the primary colour; disabled → lower opacity.
- In the top switcher, the current page is dark text + a 2px dark line underneath; the other pages use the secondary text colour. No pill outline.
- **Pressed state**: 1px down, 90ms. No "sinking chunky base".
- Keyboard focus: a 2px outline in the primary colour, always visible.
- No misleading controls: a radio circle means "select, then confirm", so options that take effect on one tap must not use circles.

## 3. Visual hierarchy

- Build hierarchy with **size, position and contrast**, not by adding boxes and colour.
- The most important thing is at the top and the largest; secondary information (time, source, range) is smaller and in the secondary colour.
- Section labels are 13px grey capitals ("OPTIONS", "INPUTS"); they only group things and do not weigh on the main title.
- Say each thing only once.

## 4. Grid and spacing

- **4-point grid**: spacing uses only 4 / 8 / 12 / 16 / 20 / 24 / 32.
- Left and right screen margins are 20 (32 at 1024px and above).
- **8 within a group, 24 between groups**.
- One column on phones; at 1024px and above, Tonight has three columns (inputs / options / detail).

## 5. Type

- System sans-serif (SF Pro / Segoe UI / Roboto, PingFang for Chinese). No rounded typeface.
- Two weights: Regular 400 and Semibold 600.
- Four sizes:

| Role | Size / line height | Weight | Letter spacing |
|---|---|---|---|
| Display (large numbers) | 48 / 56 | Semibold | −2% (numbers only) |
| Title | 22 / 28 | Semibold | 0 |
| Body | 16 / 24 | Regular; Semibold for emphasis | 0 |
| Caption | 13 / 18 | Regular | 0 |

- The main page title ("What should Alex and Sam eat tonight?") may use 26–30px.
- **Every number uses tabular figures**: `font-variant-numeric: tabular-nums` is set directly on `body`.
- Text in input fields is never smaller than 16px, otherwise iPhone zooms the page automatically.

## 6. Colour

**A grey frame + four meaning colours + the two people's colours. Nothing else gets colour.** The tokens are written in `web/src/app/globals.css`, and a test checks that these are the only ones.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` / `surface` | #FFFFFF | #111113 | Page and cards |
| `surface-2` | #F4F4F5 | #1C1C1F | Input area background, selected filter, the user's own messages |
| `line` | #E4E4E7 | #2E2E33 | Dividers (decoration only, never the only thing that marks out a control) |
| `control` | #8A8A94 | #71717A | Borders of input fields and secondary buttons |
| `text` / `text-2` | #18181B / #5C5C66 | #F4F4F5 / #A1A1AA | Body / secondary |
| `ink` | #18181B | #000000 | Toast, scrim |
| `primary` (+ hover, soft, on-primary) | #4338CA | #A5A0FF | The one primary button per screen, text buttons, focus |
| `success` (+ soft) | #157A3A | #4ADE80 | Done, "+" reasons, in good shape |
| `warning` (+ soft) | #B45309 | #FBBF24 | "−" reasons, over target, middling recovery |
| `danger` (+ soft) | #C81E1E | #F87171 | Only for errors and poor recovery |
| `him` / `her` (+ soft) | #2167C8 / #C2410C | #2F6FD0 / #C2410C | The two people: avatars and person markers. Same hues as v2, darkened until white text passes AA |

- Meals, protein, calories, flame, freeze, shopping and training **no longer have a colour of their own**.
- Over target: the number uses warning, with the line "Eat as normal tomorrow", and no red.
- People colours are used only on avatars, never on text or buttons.

**Contrast (WCAG AA, calculated on 2026-12-14 by a script using the WCAG formula)**

| Pair | Light | Dark | Required |
|---|---|---|---|
| text / bg | 17.7 | 17.2 | 4.5 |
| text-2 / bg | 6.6 | 7.4 | 4.5 |
| text-2 / surface-2 | 6.0 | 6.6 | 4.5 |
| on-primary / primary (primary button) | 7.9 | 8.2 | 4.5 |
| primary / bg (text button) | 7.9 | 8.2 | 4.5 |
| success / bg, success / success-soft | 5.4, 4.9 | 10.8, 9.1 | 4.5 |
| warning / bg, warning / warning-soft | 5.0, 4.6 | 11.3, 9.5 | 4.5 |
| danger / bg, danger / danger-soft | 5.7, 5.0 | 6.8, 6.2 | 4.5 |
| white text / him, white text / her (avatars) | 5.5, 5.2 | 4.9, 5.2 | 4.5 |
| control / bg (control borders) | 3.4 | 3.9 | 3 |

- Found before the change and fixed: text faded with `opacity-60/70` (undone entries, the other options once one is decided, a meal card after Undo) dropped to about 3.3:1, and now uses a grey background, or the secondary colour with a strikethrough; in dark mode the white tick on "Set done" was only 1.8:1 on light green, and is now a dark tick.

## 7. Dark mode

- Follows the system setting (`prefers-color-scheme`); there is no separate switch. Light is the default, and all screenshots are light.
- Same rules as light: grey frame, four meaning colours, the two people's colours; cards and background are the same colour, told apart by `line`, not by shadow.

## 8. Shadows, icons, buttons

- **Cards**: white background + 1px `line` border, corner radius 12 (`tile`). Selected card: dark border.
- **Shadows**: ordinary cards have no shadow. Only **things that float** (toast, bottom sheet) get a soft shadow.
- **Icons**: 24px, 2px stroke; 18 or 16 in small places.
- **Buttons** (`web/src/components/ui.tsx`):
  - **Primary button**: solid primary, white text, corner radius 8, height 44–48. One per screen; its class name includes `btn-primary`, and a test counts them.
  - **Secondary button**: white background + 1px `control` border.
  - **Text button**: text in the primary colour, no border and no fill, touch target still 44 high. Undo, Not now, "Why these numbers?" and Correct are all this kind.
  - Filters and quick replies: pills with a 1px border; selected = dark border + grey fill.
  - No 3D chunky base, no coloured outlines.
- Minimum touch target is 44×44.

## 9. Feedback, states, micro-interactions

**Every action gets a response**, and, as in v2, every state has to be drawn:

| Component | States |
|---|---|
| Button | Default / pressed / disabled / loading |
| Input field | Default / focused (primary outline) / error (danger outline + a one-line message) |
| Composer | Idle / typing (the microphone becomes "Send") / recording (red dot, timer, live text, ✕ / ✓) |
| Meal card | AI estimating / logged + Undo / failed + retry |
| Message | Sending / delivered / not sent · retry |

- Motion is restrained: ease-out only, 160–300ms; things appear by fading in while moving up 6px. No spring bounce, no flickering, no confetti.
- After logging, a dark toast "Logged · Undo" appears at the bottom and disappears after 10 seconds.
- When "Reduce Motion" is on, all animation is switched off.

## 10. Reminders (proactive, but restrained)

| When | Reminder (push + a message in the chat) |
|---|---|
| Each mealtime (adjustable, default 8:30 / 12:30 / 18:30) | "Time for lunch. What are you having? A photo is enough" |
| 1 hour before a mealtime | "Tomato and potato beef stew tonight? Have the short ribs defrosted yet" |
| 3 days before the Waitrose shop | Proposes a plan for the next 3 days; the list only exists after "Apply" is pressed |
| The morning of the Waitrose shop | The shopping list (grouped by supermarket aisle) |
| Every Monday morning | The target rule: when weight and plan do not match, it proposes a new daily target (see section 15) |
| The morning after a missed log | "Nothing logged last night. Add it in one sentence?" (Add it / Skip) |
| 21:00, today not lit yet and flame > 0 | "The 5-day flame is still lit. Say what you ate today to keep it going." (4 lines in rotation) |

- At most one reminder per thing, no chasing. No push notifications after 22:00.
- **Back off when ignored**: after 3 days in a row with nothing logged, only the lunch reminder stays; after 7 days in a row with nothing logged, every reminder about logging stops, and they resume at the next log.
- The demo sends no reminders.

## 11. Text on photos

- Text never sits directly on a photo: put a linear gradient (0 → 60% ink black at the bottom) or a progressive blur underneath it.
- Only use photos the two of you took yourselves: a dish that has been cooked once gets a thumbnail automatically; no stock photos and no AI-generated images.

## 12. Copy

- Use names or initials, not pronouns such as "you", "he" or "she".
- The person gaining muscle sees "Left to eat"; the person losing fat sees "Can still eat".
- Write a full sentence and avoid joining fragments with "·"; Chinese copy uses full-width punctuation.
- A number with no known source is not shown; a number with a source has the source and the rough range written next to it (section 14).

## 13. The flame (streak)

- The counting rules have not changed: a day is lit once any meal is logged or one workout is finished that day; every 7 days in a row earns 1 freeze, up to 2; a late log lights yesterday as well; the days when both people are lit are counted separately as "Together for N days".
- **Header**: small flame + day count, in grey (lit = dark grey, not lit = light grey), no animation.
- **In the demo**: only the small flame in the header. No large streak card, no full-screen celebration, no confetti, and no flame on the partner's row on Today.
- **In the real app** (the two real users): the large streak card on Today and the full-screen moment the first time each day is lit both stay, in the v3 colours and type, without sparkles; the confetti on milestone days and when a workout is finished appears only in the real app. Whether to remove these too: see question 13 in QUESTIONS.md.

## History

**v2 (2026-12-06, the playful version)**: white background, with colour on buttons, icons, progress bars and celebrations; it took Duolingo's playfulness as a reference, but not its mascot or its palette. The main rules:
- The rounded typeface Nunito, Bold for body, Black for titles and numbers; Display 56 / Title 24.
- A set of bright colours, each solid colour paired with a darker `shade` that made the 4px chunky base of the 3D buttons: green = primary action/done, orange = flame/calories, sky blue = navigation/rest/freeze, grape purple = protein/dinner, berry red and sunny yellow = foods to avoid and breakfast; the user's messages were light green bubbles, and chat cards had an even lighter green background.
- Cards had a 2px border and corner radius 20, and tappable cards had the chunky base too; the current page was a pill with a sky blue outline + light blue fill; buttons "sank" when pressed.
- A spring curve `cubic-bezier(.34,1.56,.64,1)`, list items sliding up one by one, a flickering flame, rolling numbers, ticks that drew themselves.
- A full-screen celebration the first time each day was lit; sparkles and confetti on milestones and when a workout was finished.
- Why it changed: v2 was there to make two people want to open the app and log every day; v3 is there to make one decision and its evidence readable at a glance (see "Version 3 in brief" above).

**v1**: a paper-coloured background, a green background and solid dark green bubbles were all rejected; the background has always been white.

## 14. Where numbers come from, and their rough range

Next to every calorie and protein number, small grey text gives the source and the rough range, for example: "photo estimate · rough range 430–820 kcal, 21–40 g protein".

| Source | Label | Rough range |
|---|---|---|
| The nutrition label on the pack | product label | ±5% |
| A recipe (worked out from the recipe's grams) | recipe | ±10% |
| Typed or spoken | typed | ±20% |
| Photo estimate | photo estimate | ±30% |
| A general entry in the generic food table (such as "a portion of rice") | generic table | ±40% |

- This is a **rule of thumb** set by source, not a measured accuracy. The interface only says "rough range", never "accuracy", "confidence" or a percentage of certainty.
- **Totals**: the range widths of the items are added together (not the square root of the sum of squares), so the range of a total is wider than that of any one item; when there is more than one kind of source it says "mixed sources".
- **What is left** = target − the range already eaten, so what is left has a range too.
- On display, calories are rounded to 10 and protein to 1 g. The lower bound of the eaten range never goes below 0; the lower bound of "what is left" can be negative (the person may already be over), and is shown with a true minus sign "−".
- The rule is written in `RANGE` in `web/src/lib/sources.ts`; a change there applies everywhere.
- A corrected item ("Correct" in the Why panel) takes the source "typed", and its range is calculated at ±20%.

## 15. Two levels of autonomy

- **Cheap and reversible: do it first, then offer Undo.** Logging a meal, "Cook this", sharing a meal with the other person, favouriting, ticking items off the shopping list. It takes effect straight away, "Undo" is offered at once (in a toast, or for "Cook this" in the panel next to both new numbers), and it can also be undone on the Activity page.
- **Affects both people or several days: propose first, and wait for a "yes".** The plan for the week, a person's daily target, adding things to the shopping list. The proposal card states "Now" and "After" clearly, with two buttons, "Apply" and "Not now". Nothing changes until "Apply" is pressed; once applied, an entry that can be undone is written to the log.
- The card says who proposed it: a person, a fixed rule, or the model.
- Ticking items off the shopping list is still "do it first, then offer Undo"; the reminder before the Waitrose shop only proposes a plan and does not set it directly (the same in the real app), because a plan affects both people and several days.
- The target rule (runs once every Monday in the real app; for the demo data it runs once at initialisation). It only proposes, and a target never changes until someone presses "Apply": it fits a straight line to the weigh-ins of the last 21 days (at least 6 weigh-ins, spanning 10 days or more) and compares it with the target rate; it changes a daily target by at most ±150 kcal, never goes below 1,500 (men) / 1,200 (women) kcal, and proposes nothing when the difference is under 50 kcal.
- Every change goes onto the Activity page: the time, who (person / fixed rule / model), what changed, and before and after. An undo is itself written as an entry.

## 16. Pair fit: the first reason behind tonight's ranking

One pot is split into two plates. Pair fit says how close those two plates leave each person to their own day's target. It is the first reason behind the ranking on Tonight, and the only one with a score of its own.

**The rule**, in `web/src/lib/recipes/fit.ts`:

| | Counts as on target | Past that |
|---|---|---|
| Calories, on the side that works against the goal (short for the person gaining, over for the person losing) | within 10% of the day's target | each 1% of the target costs 2 points |
| Calories, on the other side | within 20% of the day's target | each 1% costs 1 point |
| Protein, when short | within 10% of the day's target | each 1% costs 1 point |
| Protein, when over | always | nothing |

- **Pair fit = 100 less both people's points**, never below 0. It reads 100 only when both people are on target for calories and protein; any miss reads 99 or less.
- **Why 10%**: a recipe number is itself only ±10% (section 14), so a finer line would claim more than the numbers know. **Why 20% on the other side**: a plate leaves about 150 kcal for a snack, and for the person losing a little under is the goal, not a miss.
- The plates are the ones the portion table shows, and the totals are the ones "Cook this" will log. The fit, the table and the log cannot disagree.

**In the ranking** (`web/src/lib/recipes/suggest.ts`):

- An option that fits both and can be ready tonight always ranks above one that does not.
- After that the reasons add up as points. Pair fit is worth 1 point per 5 fit points (100 fit = 20 points). The others are small: a saved favourite +2, one pot +0.5, a weekend batch cook +1, cooked in the last 7 days −2.5 each time, too long for tonight −8 (−12 for a slow cooker), a lot of hands-on work on a weekday −1.
- A random tenth of a point at most breaks exact ties. That is half a fit point, so chance never decides between options that differ.
- Variety (a different main protein or cooking method) never costs fit: a look-alike dish is passed over only for one that fits at least as well.
- No dish has a hidden head start. Before 15 Dec 2026 short-rib dishes got +3 that nobody could see. A preference is now a saved favourite, shown in the inputs. If a favourite is not among the three, a line under the options says what its fit is.

**Used in ranking, or context only.** Every input row on Tonight carries one of two labels, with a filled or an empty square (shape, not colour):

| Input | Label |
|---|---|
| Each person's calories and protein left, and their goal | Used in ranking |
| Each person's exclusions | Used in ranking: filters the options |
| Favourites; dishes cooked in the last 7 days; the time | Used in ranking |
| Recovery; leftovers; the shelf | Context only |

**When nothing fits both.** If none of the three options is on target for both people, the screen says "No option fits both tonight" in the warning colour and shows the trade-off instead of a quiet ranking: the best all-round option, the one closest for the first person, and the one closest for the second, each with a sentence saying who it leaves off target and by how much ("Alex ends 498 kcal short"). The person still decides; Cook this stays on all three.

Pair fit applies to tonight's dinner (the Tonight screen and "what's for dinner tonight?" in Chat). A week's plan has no "today so far", so it ranks on the other reasons only.

## 17. The playful look (branch `duolingo-ui`, 15 Dec 2026)

This branch replaces the restrained look of version 3 with the design drawn in Figma on the page "Tonight · 1440 · Final". Sections 5, 6, 8 and 9 above describe version 3; where they disagree with this section, this section holds on this branch. The branch `english-polish` keeps version 3.

**What changed**

- **Type.** Nunito, a rounded face, served by the app itself (`next/font`), in weights 700 to 900. Chinese keeps the system font.
- **Colour.** Cool greys, indigo `#5045d9` for the one action, and the two person colours (Alex `#245aa3`, Sam `#a44621`), each with a soft tint. Tokens are in `web/src/app/globals.css`. Every text pair passes WCAG AA; the lowest is Sam's colour on its tint, 5.5:1.
- **The viewer's side first.** `tonightFor()` returns `viewerId`. The viewer's day is the large coloured block and the viewer's plate is the coloured block on each card. The partner is one grey line. The three options and their order are the same for both people.
- **Few words, large numbers.** A card shows the dish, the time, pair fit and the viewer's plate. Everything else moved into four sheets: Daily details, How we ranked, Two plates and Dinner logged.
- **One pressable button.** Cook this has a solid lower edge and sinks when pressed. It is still the only primary button on the screen.
- **Icons.** Five clay icons (pot, flame, dumbbell, stopwatch, chef's hat), built from the Figma file's own layers in `web/public/clay` so that one layer can move.

**What stayed**

Every number keeps its source and its rough range (now inside Daily details and Two plates, with the same wording as before). The inputs are still marked "Used in ranking" or "Context only". The reasons behind the order, the pair-fit rule and the favourite that was left out are in How we ranked. Cook this can be undone, from the sheet and from the bar. The conflict strip appears when no option fits both.

**Motion**

| What | How | Why |
|---|---|---|
| Arrival | Sections rise 14 px and fade in, 60 ms apart | Shows the reading order once |
| Picking a card | The indigo frame slides to the card; its tick draws; the stopwatch hand turns once; the bar's photo and name change | One thing moved, so one thing moves |
| View as | The thumb slides; the colours cross-fade; the numbers roll. No page reload | Shows it is the same decision seen from the other side |
| Cook this | The button sinks; the hat bobs while logging; the sheet springs in; the numbers behind it roll to the new day | The result of the action is visible at once |
| Icons at rest | Steam rises from the pot; the flame flickers | Small signs of life, away from the numbers |

Rules: only `transform` and `opacity` move, apart from the 14 px range dot, the line drawn through an undone row and the line drawn on the weight chart. Presses answer within 90 ms. Things that arrive use the curve `cubic-bezier(0.23, 1, 0.32, 1)` or a spring with a bounce of 0.2 or less. Under `prefers-reduced-motion` no icon moves, nothing slides and numbers change at once. There is no sound and no confetti.

**Click feedback (added 15 Dec 2026)**

Every control answers a press, and every action shows its result where the eye already is.

| Control | While pressed | After |
|---|---|---|
| Primary button (Cook this, Apply) | Sinks 4 px into its lower edge in 70 ms; its icon squashes | Springs back with a small overshoot. While it works it keeps its width and shows a spinner or a moving icon |
| Secondary button (Undo in the log, the second Apply) | Sinks 2 px into a grey lower edge | Springs back |
| Quiet buttons, chips, header links | Shrink to 96% in 80 ms | Spring back. A wide row dips 1 px and tints instead, because scaling moves it too far |
| Dinner card | Dips 2 px | The indigo frame slides to it, the tick draws, the stopwatch hand turns |
| Cook this | as primary; the hat bobs while logging | "Dinner logged!" springs in, the tick draws, ten small dots burst around it |
| Apply (a proposal) | as primary | The buttons give way to a green tick, "Applied" and a burst; after 0.9 s the card folds away and the new row arrives in the log with a glow that fades |
| Not now | shrinks | "Not now. Nothing changed." then the card folds away |
| Undo (log) | sinks; its arrow winds back while the server works | A line is drawn through the sentence, "Undone" pops in, and the undo arrives as its own row |
| Undo (toast) | shrinks | A thin line on the toast runs out over the 10 s the action is offered |
| Filter chips (Activity) | shrink | The soft pill slides to the chosen chip and the list fades to the new set |
| Close (sheets) | shrinks | The cross turns a quarter under the pointer |
| "Why these numbers?" | shrinks | Its arrow steps forward; the panel rises |

How it is built:

- `usePressFeedback` (in `web/src/components/press.ts`, mounted once in the Shell) marks the pressed control with `data-down` for at least 120 ms. CSS `:active` ends when the finger lifts, so without this a fast click shows almost nothing. A press from the keyboard gets the same mark.
- Going down is quick and uses ease-out; letting go uses a spring. The two springs are CSS `linear()` curves in `globals.css` (`--spring`, `--spring-bouncy`).
- The burst (`Sparks` in `ui.tsx`) is 8 to 10 dots within about 30 px of the tick. It is not confetti: nothing covers the screen, and it only follows Cook this and Apply.
- Under `prefers-reduced-motion` a pressed control dims instead of moving, the burst is not shown, and results appear at once.

Sources for these choices: Chrome's guidance on natural interactions (a press scale of about 0.97 over 150 ms, feedback that does not change layout), Emil Kowalski's "7 practical animation tips" (scale buttons on press, ease-out, never ease-in for interface motion), and Josh Comeau's "Building a magical 3D button" (a hard lower edge that the face sinks into). Duolingo's own values are not published; the lower edge follows that general technique.

**Activity (added 15 Dec 2026)**

- The page opens with one sentence in large type, as Tonight does: "Every change, and who made it."
- The log is grouped by day. Each row leads with the sentence in bold; time, actor and object sit under it in grey. A rail joins the actor marks. A person is their avatar, a fixed rule is a grey cog, the model is an indigo spark; the words "Fixed rule" and "Model" are always next to the mark.
- Five filters (All, People, Fixed rules, Model, Can undo), each with the number of rows it keeps. "Model" answers "what did the AI do?" in one press.
- "Waiting for a yes" stays in its own column and keeps one primary button. When nothing is waiting it says so.

**Icons (added 15 Dec 2026)**

Three icons were drawn in code in the same manner as the five from Figma, so every place in the header has one: a speech bubble (Chat), a sun (Today) and a clipboard (Activity). Their layers are in `web/public/clay` (`chat-*`, `sun-*`, `log-*`). They are not in the Figma file yet. On arrival and under the pointer the dots hop, the rays turn, and the rows are ticked off. Any icon inside a pressed control squashes and springs back.

**Weight chart on Today (added 15 Dec 2026)**

- Weigh-ins are small grey dots placed by date. The dark line is a straight fit through the last three weeks. The latest weigh-in is a larger dot in the person's colour with its value; the first value and the two end dates are labelled; there is nothing else on the axes.
- One function (`lineFit` in `web/src/lib/targets/line.ts`) gives the line on the chart, the "kg a week" next to it, the weeks to the goal, and the rate the weekly target rule acts on. Before, Today used the smoothed trend, which lags, and showed Sam −0.1 kg a week while the rule worked from −0.5.
- Pointing at the chart reads off any weigh-in. A line under the chart says what it is drawn from, and a table for screen readers holds every value.

**Differences from the Figma file, on purpose**

- The header also holds Chat, Today and Activity, as quiet links next to the page name, because the app has four places. Each has an icon drawn for this branch (see Icons above).
- A slim strip above the header keeps the demo notice, the language switch, Settings and Reset.
- "View as" keeps Alex and Sam in a fixed order and slides the thumb, instead of moving the chosen name to the front.
- The sheets say "rough range" where the file says "estimated", to follow section 14.
- "How we ranked" says "Fixed rules, no AI" where the file says "AI off", because the model can be on for chat while the ranking never uses it.
- A recipe without a photograph shows the pot on a grey tile. Only the three dishes in the file have photographs.
