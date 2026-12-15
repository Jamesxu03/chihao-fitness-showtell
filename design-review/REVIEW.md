# Figma screen review summary (2026-12-05)

What was reviewed: 4 screens for iPhone 14 Pro (the screenshots in `screens/`); the iPhone 16 Pro version has the same layout.
Four reviews, each using one source of rules:

| Review | Rule source | Conclusion |
|---|---|---|
| A | pbakaus/impeccable (critique + 64 "AI look" anti-patterns) | 27/40, the top of the "acceptable" band |
| B | jakubkrehel/skills (better-ui / typography / colors / layout / accessibility) | 1 contrast failure, 1 control that cannot be seen, corner radii not nested |
| C | Leonxlnx/taste-skill (visual direction) | Clean but with no personality, "the default health app" |
| D | oil-ui + ui-ux-pro-max (flows and states) | The food-logging flow has a logic error, and many states are missing |

The letters in brackets = which reviews raised the same issue.

---

## 1. Must fix (logic errors, or several reviews agree)

1. **Food logging: "Logged" appears before confirmation (A, D).** The card is still asking "That's right / Change it" while the line below already says "It's logged"; tapping "That's right" twice logs it twice.
   → Change to log straight away + undo: "✓ Logged · about 620 kcal" + an "Undo" (10 seconds) → after that it becomes a small "Edit". The assistant's reply is sent only after the save succeeds.
2. **The Today page has two large solid buttons competing (A, B, C, D).** The green "See portions and steps" and the black "Log it".
   → Change the bottom to the same input bar as the Chat page (📷 / Say something / 🎤), make the whole "Next up" card tappable and remove the button inside it. The whole app has only one way to "speak".
3. **The circles (radio buttons) on the recipe options are misleading (A, B, C, D).** A circle suggests "choose, then confirm", but in fact one tap sends it.
   → Remove the circles, make the whole row tappable and add a › on the right; after a tap the list collapses to the selected row, and no echo bubble such as "The first one" is sent.
4. **Colours and pronouns such as "you" flip when they follow the phone (A, B, C, D).** On the other person's phone, "you" turns blue.
   → Tie the colour to the person, not the pronoun: the person gaining muscle is always blue and the person losing fat is always coral; in text, use names or initials instead of pronouns.
5. **"Can still eat" is wrong for the person gaining muscle (C, D).** The goal when gaining muscle is to eat enough, not to eat less.
   → The person gaining muscle sees "Still need to eat 1,830 kcal today", and the person losing fat sees "Can still eat … kcal today".
6. **The progress bar and the number point in opposite directions (A, B, D).** The big number is "remaining", but the progress bar draws "25% eaten".
   → Add a line "Eaten 620 / 2,450" under the progress bar, or change the progress bar to draw "remaining".
7. **Tap targets are too small (A, B, C, D).** Quick replies are about 40px, the avatar is 36px, and "Details: 3 items ›" is only one line of text high.
   → Everything tappable is at least 44px high; the avatar is 36 visually with a 44 tap area; "Details" becomes a full 44px row.
8. **Contrast (B, A).** Secondary text #6B6B6B on the grey background #ECEAE4 is only 4.43:1 (fails); the radio circle and the input border #E3E0D9 are only 1.2–1.3:1 (almost invisible); the coral #E0705A of the person losing fat is only 3.17:1 when used as text.
   → Change secondary text to #636363; use #87847E for the input stroke; use #B04A33 when the colour of the person losing fat is used as text.

## 2. Should fix (to make it cleaner and more "these two people's")

9. **Cards nested inside cards (A, C).** The two small blue/pink boxes in the portion card sit inside a white card. → Change to one flat "portions for two" table: two columns, the header is the two people's names (each in their own colour), the rows are rice / beef / kcal, with one thin line in the middle. This is the most recognisable thing in the whole product, and three reviews said to keep it and make it bigger.
10. **Too many small labels joined with "·" (A, C).** "Next up · 18:30", "Lunch · beef rice", "Legs · 50 min · recovery 72%". → Write them as sentences: "Cook tomato and potato beef stew at 18:30", "Beef rice, about 620 kcal", "Leg day, 50 min".
11. **"Recovery 72%" has no source (A, C).** → Write "You're in good shape, train as planned", or wait until real watch data is connected before showing it.
12. **Green is used in too many places (B, C).** Your chat bubbles, the buttons and the selected state are all green. → Change your bubbles to a light grey background + dark text, and keep green (or the primary colour) only for things where "pressing makes something happen".
13. **Too many font sizes, too close together (A, B).** 15 / 16 / 17 differ by only 1px. → Keep only 4 levels: 56 big number / 24 heading / 16 body (bold for emphasis) / 13 caption. Use tabular figures (tabular-nums) for numbers.
14. **Corner radii are not nested (B).** The card radius is 20 and the pill buttons inside it have a radius of 22–24, so the inner radius is larger than the outer one. → Buttons inside cards get radius 12 and cards get radius 28; standalone buttons stay as pills.
15. **Too many choices on one screen (A, D).** The "What to eat" screen has 9 tappable things. → Do not show "Make a 3-day prep plan / shopping list" before a dish is chosen; "Prep 2 extra portions" becomes a toggle in the portion card and is no longer asked separately.
16. **The top bar is transparent, and content scrolling up runs into it (A, D).** → Give the top bar a translucent blurred background, with a thin line appearing after scrolling.
17. **Spacing does not group things (B).** 8px within the same group, 24px between different messages.

## 3. States not drawn yet that must exist (mainly D)

In priority order:
1. The three states of the meal card: logging / logged + undo / failed + retry
2. The AI is looking at the photo: "Looking at the photo… → Estimating portions…" + a placeholder card
3. Recording: red dot, timer, waveform, live text, ✕ cancel / ✓ send; the prompt shown when the microphone has not been authorised
4. Keyboard up: the input bar sits on top of the keyboard, quick replies are hidden, the microphone becomes "Send" when there is text, and Return does not send while choosing characters in pinyin input
5. Training card (current exercise, which set, a large "Set done" button, automatic rest timer) and weight card (prefilled with 72.3, ±0.1, one "Log" button)
6. The cases for the Today page: not started yet, 18:30 has passed and nothing was cooked, nothing logged yesterday ("Fill it in with one sentence?"), over the target (neutral grey, not red), and the view from the side of the person losing fat

## 4. Directions for you to decide (the reviews disagree)

| Question | Option A | Option B |
|---|---|---|
| Primary colour | Keep the green #1F7A5A, used only for tappable things (the view of A and B) | "The dinner table at home": drop the brand green, use ink black for buttons, and let colour come only from the two people's colours and the food photos (the view of C) |
| Background | Keep the off-white #F5F4F0 (flagged by A as "the cream colour AI often uses") | Change to the iOS system grey #F2F2F7, or C's paper colour #F4F1EA + white card #FFFDF8 |
| Dark mode | Do it later | Settle the dark palette now (cooking and logging in the evening mostly happen in dim light, suggested by A) |
| Photos | Recipes are text only for now | Use only photos you take yourselves: a dish that has been cooked once automatically gets a thumbnail (suggested by C, no stock images and no AI images) |

## 5. What all four reviews said to keep

- On the Today page, one big number + one specific suggestion ("Eat more meat at dinner")
- The chat input bar: camera / text / microphone
- The side-by-side portions of "One pot, two plates" (the product's most distinctive feature)
- Flat cards, no shadows
- Short, friendly options such as "That's right / Change it" (but to be changed to "log straight away + undo")
