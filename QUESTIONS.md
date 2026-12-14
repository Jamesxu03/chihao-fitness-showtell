# James's answers to QUESTIONS.md (14 Dec 2026)

## 1. Personal details
Rewrite them as neutral facts. Do not delete whole documents: they are part of the design process.
- ADHD: only one of the two real people (the partner, not James) has ADHD. James does not.
  Every place that says "both have ADHD" is wrong as well as personal. Do not name ADHD anywhere
  in the repository. Write instead: "one of the two users finds it hard to stay focused, so the
  interface must stay minimal". Where a rule was "made for ADHD", say "made for a user who is
  easily distracted".
- Relationship: replace "girlfriend" / "you / her" with "two people who share a kitchen",
  or "person 1 / person 2".
- Initials J and Y: replace with neutral labels, e.g. "the person gaining", "the person losing".
- Food exclusions, watches, training focus: keep as facts about "one person" and
  "the other person", with no names or initials.
- Code comment in web/src/lib/nutrition/foods.ts line 7: rewrite the same way.
- Test people in web/src/lib/__tests__/*.test.ts: replace birth years, heights and weights
  with clearly made-up round numbers. The same tests must still pass.
- design-review/screens/*.png: James will check them himself. Do not edit images.
- Git history: do not rewrite it. The repository stays private.

## 2. Demo people
- Person A: Alex, gaining muscle, no exclusions.
- Person B: Sam, losing fat, no pork and no seafood (including hidden seafood such as
  oyster sauce, fish sauce and anchovy).

## 3. Flame streak
Keep a small flame and day count in the header. Remove the large streak card from the demo path.

## 4. AI tools (for the README)
- Building the app: Claude Code (Claude Opus 5.5 and Claude Fable 5.2).
- Inside the app: Gemini, for reading food photos, voice and free text.
- The four design reviews: run with Claude Code, each using a different set of community
  review rules (pbakaus/impeccable, jakubkrehel/skills, Leonxlnx/taste-skill,
  oil-ui with ui-ux-pro-max). James decided which findings to follow.
- Recipe research: done with Claude Code, which searched the web and recorded which sources
  it could and could not open. James checked the result.
- Figma screens: designed by James himself. No AI design tool was used.

## 5. Deploying
Not now. Keep the limits at 10 model calls per visitor per hour and 300 per day.

## 6. Public repository
Keep it private. Reviewers get the demo link.

## 7. Real-life details on the demo
Keep all three: Waitrose, the short-ribs quick reply, and London time.

## 8. English name
"Eat well, train well". Use it as the home-screen name in English mode as well.