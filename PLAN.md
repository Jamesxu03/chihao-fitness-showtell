# A fitness and food assistant for two people: plan (web version first)

> Updated: 2026-12-05
> Decision: build a **web app (PWA)** first. Open it in Safari and choose "Add to Home Screen" to use it; later, wrap the same code as an iOS app.
> For the competitor teardown and algorithm details, see [app-teardown-and-plan.md](app-teardown-and-plan.md).

---

## 0. Project goal

**Build a web app only for two people who share one kitchen: every day they know what to eat without having to think, and log what they ate and how they trained along the way, so that the person gaining muscle gains steadily and the person losing fat loses steadily.**

The first version (phases 1–3) counts as done when all of the following are met:

| # | Standard | How to check |
|---|---|---|
| 1 | Logging a meal takes no more than 10 seconds: take one photo or say one sentence, it is logged straight away and can be undone | Each of the two times it with a stopwatch, 5 tries each |
| 2 | Within 3 seconds of opening the Today page, two things are clear: how much is still to eat / can still be eaten, and what to cook for the next meal | Show it to the other person without explaining |
| 3 | "What's for dinner tonight" gives 3 options, and one tap splits the portions by the two people's goals; it uses only ingredients sold at Waitrose, automatically avoids the foods the person losing fat does not eat, and puts beef short ribs first | In 7 consecutive days of recommendations, not one dish breaks the food restrictions |
| 4 | One reminder at mealtimes, and 3 days before a Waitrose trip a list grouped by store section arrives automatically | The phone home-screen version receives push notifications |
| 5 | Both people really use it: for 4 consecutive weeks, each person has logs on at least 5 days a week | Count the days with logs |
| 6 | Weight moves towards the goal: about +0.25–0.5 kg a week for the person gaining muscle, about −0.25–0.75 kg a week for the person losing fat (judged on the 3-week weight trend, not single days) | The weight trend on the Today page |

**Not in the first version**: App Store release, social and sharing features, scraping the Waitrose website, direct connection to the watches and the Xiaomi scale (to be done in phase 5 and "Later").

The interface always follows [DESIGN.md](DESIGN.md).

---

## 1. The two users

| | Person gaining muscle | Person losing fat |
|---|---|---|
| Goal | Muscle gain | Fat loss |
| Foods avoided | None | Seafood, pork, lamb, venison |
| Extra | Can have salmon or pork on their own a few times a week | - |
| Watch | Garmin | WHOOP |
| Shared | Beef is what they eat most; one of the two finds it very hard to stay focused → the interface must be extremely simple | |
| Shopping | UK, mainly at **Waitrose**; their favourite is Waitrose beef short ribs | |

---

## 2. Five core features (in priority order)

1. **Recipe recommendations**
   - 2–3 options for each meal; one tap picks one.
   - Shared dishes are based on beef, chicken, eggs, soy products and vegetables by default, and automatically exclude the foods the person losing fat avoids.
   - "One pot, two plates": the same dish, with different portions for each person's goal (more rice and meat for the person gaining muscle, more vegetables and less oil for the person losing fat).
   - It can produce a 3-day or 7-day meal-prep plan, with a combined shopping list and prep steps.
   - Balanced nutrition: protein first, a minimum for fat, and the same dish not repeated too often within a week.
2. **Food logging**: photo, voice and typing all work, and can be mixed (a photo + saying "ate half the rice"). Rough estimates by default; give the grams if you want it accurate.
3. **Training**: similar to Hevy. Plan sessions in advance; during a session it shows last time's weight and reps and suggests what to do this time; one tap on "Done" per set.
4. **Watch data**: reads the recovery score and sleep from WHOOP, and sleep and training from Garmin (whether Body Battery is available needs testing). On days when condition is poor, it suggests lowering training intensity.
5. **Nudges and feedback**: enter the starting weight and the goal; a one-sentence reminder every day, and a summary every 3 days, every week and every month; tell the assistant your weight directly, or take a photo of the scale reading.
6. **Reminders**: at mealtimes it says "Time to eat. What did you have?"; 1 hour before the meal it reminds you what to cook tonight (and whether anything needs defrosting); 3 days before a Waitrose trip it gets the dishes for the coming days and the shopping list ready; a missed log is filled in the next day with one sentence. Each thing is reminded only once, and there are no push notifications after 22:00. See section 10 of [DESIGN.md](DESIGN.md) for details.
7. **Only ingredients sold at Waitrose**:
   - Recipes only pick ingredients from "our Waitrose shelf"; beef short ribs are set as the favourite and appear first in recommendations.
   - Where the shelf comes from: the products tagged Waitrose in Open Food Facts (about 2,900, including British Beef Short Ribs) + the ones you add yourselves (take a photo of a shelf label or a receipt to add them).
   - Nutrition data: where the product packaging has it, use the product data; fresh food (meat, vegetables, fruit) often has none, so use the generic data from CoFID, the UK's official food composition tables.
   - No scraping of the Waitrose website (it breaks its terms of use); prices and stock availability are not shown for now.
   - The shopping list is grouped by Waitrose section (meat, fruit and veg, chilled, dry goods) and combines both people's portions.

---

## 3. Interface: only two pages

**Chat page (home)**: one input box, with 📷 and 🎤 buttons beside it.

| You say / send | The assistant replies |
|---|---|
| Lunch photo + "ate half the rice" | Card: "About 620 kcal · protein 38 g" [✓ Confirm] [Edit] |
| "What's for dinner tonight" | 3 dish cards, tap one → each person's portions |
| "Make next week's meal-prep plan" | 7-day menu + shopping list + Sunday prep steps |
| "Start leg day" | Training card: each set shows last time's result, tap ✓ to finish it |
| "72.3 today" | Logs the weight and replies with one sentence on the trend |
| "How was this week" | Weekly summary: how the eating went, how the training went, how far there is to go to the goal |

**Today page** (read-only, taken in at a glance): how much can still be eaten today · what's for dinner tonight · today's training · weight trend.

**Rules for a user who is easily distracted**
- No forms, no nested menus; every log is one sentence or one photo.
- The assistant speaks first: it pushes today's menu in the morning; if nothing is logged by mealtime it reminds once and does not keep nagging.
- No blame for missed logs. The streak uses a forgiving "flame" (one logged meal counts, it freezes automatically, and logs can be filled in later), see DESIGN.md §13.
- Every reply is short, with at most 3 options.
- Numbers (calories, portions, training weights) are calculated by fixed formulas and the food database; the AI is only responsible for understanding and talking, so the same meal will not come out as 500 today and 800 tomorrow.

---

## 4. Technical approach

| Part | Choice | Why |
|---|---|---|
| Web front end | Next.js (React), mobile first, PWA | Full screen once added to the Home Screen, and can be reused directly when wrapped as an app with Capacitor later |
| Deployment | Vercel (free tier) | One URL, both people can reach it, updates take effect automatically |
| Database + login + photo storage | Supabase (free tier) | Only your two accounts can log in |
| AI | Your **Gemini API** (reads photos, listens to voice, chats, calls tools) | The key is kept on the server only and is not exposed in the web page |
| Voice | Browser recording → sent straight to Gemini for recognition | Works better for Chinese than the browser's built-in recognition |
| Reminders | Web Push (supported on iOS 16.4 and above, once added to the Home Screen) | |
| Food database | Waitrose products (Open Food Facts) + UK CoFID generic nutrition data + your own regular dishes | Only recommends ingredients sold at Waitrose |
| Watches | WHOOP official API; Garmin personal data API (to be tested) | Both are pulled on the server and do not go through the phone |

**What the web version cannot do (to be added when it becomes an app)**: direct Bluetooth connection to the Xiaomi scale, reading Apple Health. Until then, weight is entered by saying it or taking a photo.

---

## 5. Development phases

| Phase | Content | What you can use once it is done |
|---|---|---|
| **1** | Login, two profiles (goal, foods avoided), Chat page, food logging (photo/voice/text), Today page | Log food by chatting every day and see calories and protein |
| **2** | Weight logging, calorie target adjusted automatically every week from the weight trend, daily/3-day/weekly feedback, mealtime reminders and filling in missed logs | Know how much to eat each day, and get reminded on time |
| **3** | Waitrose shelf, recipe recommendations (Waitrose ingredients only, beef short ribs first), one pot two plates, 3-day/7-day meal-prep plans, shopping reminder 3 days before a Waitrose trip with a list grouped by section | Know every day what to cook and what to buy at Waitrose |
| **4** | Training plans and logging, weight suggestions | Replaces Hevy |
| **5** | WHOOP and Garmin data, training adjusted to recovery, monthly report | Intensity drops automatically on days when condition is poor |
| Later | Wrap as an iOS app with Capacitor: Bluetooth scale, Apple Health | |

---

## 6. Things you need to do

| When | What |
|---|---|
| Before phase 1 starts | Have the Gemini API key ready (put it in the local config file, do not post it in the chat) |
| Before phase 1 goes live | Sign up for Supabase and Vercel (free tier); I will tell you where to click at each step |
| Phase 5 | Authorise WHOOP (the person wearing the WHOOP logs in once); generate a personal data API key in Garmin Connect |
| Always | Both people use it every day and tell me what is a hassle |

Local development needs no accounts at all: get it running on this computer first, and you can try it from your phone on the same Wi-Fi. Note: Safari only allows the microphone on HTTPS URLs, so voice input on the phone cannot be tested until it is deployed to Vercel; photos and typing can be tested locally.
