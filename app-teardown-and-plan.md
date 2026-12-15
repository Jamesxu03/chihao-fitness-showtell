# Fitness and diet app teardown + a plan for a two-person app

> Date: 2026-12-05
> Method: functional teardown. The material comes from each company's public official documentation, help centre, blog, papers and App Store description. **No app was decompiled**: that would breach each company's terms of service, and it is not needed to understand the core mechanisms.
> None of the companies has fully published the details of its core algorithm; anything marked **[inference]** in this document is derived from public information and common industry practice.

---

## 0. Which app each feature borrows from

| Feature we want | Best reference app | What is most worth learning from it |
|---|---|---|
| Calorie and macro targets (muscle gain, fat loss) | **MacroFactor** | Works back to true expenditure (TDEE) from "weight trend + actual intake", and adjusts the targets automatically every week |
| Photo logging | **MacroFactor AI** (structure), **SnapCalorie** (portions) | The recognition result is matched to a food database before any number is given (the LLM is not allowed to report calories directly); photo + a text note; a reference object to estimate portions |
| Chinese food database | **Boohee** | More than 1 million entries of nutrition data, mainly Chinese foods |
| Recipe recommendations | **Eat This Much** | Works back from the daily macro targets to recipes and exact portions, then generates a shopping list |
| Strength training log | **Hevy** | Shows "what you did last time" next to each set, so logging is very fast |
| Progressive overload | **Alpha Progression** | Double progression + RIR, with a recommended weight and reps for each set |
| Recovery and readiness | **WHOOP / Bevel** | HRV, resting heart rate, sleep → recovery score → decides how hard to train today |

---

## 1. MacroFactor: the adaptive calorie algorithm (the core of the whole app)

### How it works (the officially published part)
- **Two inputs**: the intake you log, plus **trend weight** (not the daily reading on the scale).
- **Trend weight**: separates real change (signal) from daily water fluctuation (noise); days with no weigh-in are filled in by interpolation.
- **Core equation**: expenditure = intake − the energy equivalent of the weight change. The official example: eating 3000 kcal a day, with a weight change equivalent to a surplus of 200 kcal a day, gives expenditure ≈ 2800 kcal.
- **Cold start**: at the beginning a formula (similar to Mifflin-St Jeor × activity factor) gives an estimated TDEE; after 14–30 days of logging, the estimate is gradually taken over by real data.
- **"Does not judge adherence" (adherence-neutral)**: it only looks at how much you **actually** ate and how your weight **actually** changed. Even if you did not eat to plan, the calculated expenditure is still correct.
- **Weekly target adjustment**: the target rate is set as "a percentage of body weight per week", for example +0.25%/week for muscle gain. If weight drops faster than the set rate, it adds calories automatically.
- **Macro allocation order**: set **protein** first (scaled to body weight and goal), then guarantee a **fat minimum**, and give the rest to carbs; there is also a **calorie floor**, to prevent it going into crash-diet mode.
- V3 algorithm: identifies the real trend 1–5 days faster than V2 and is less affected by water-weight fluctuation (the exact maths is proprietary and has not been published).

### How we replicate it [inference: a version that can be used directly]
```
# 1) Trend weight: exponentially weighted moving average (the Hacker's Diet method)
trend[t] = trend[t-1] + α × (weight[t] − trend[t-1])      # α ≈ 0.1
On a day with no weigh-in: fill weight[t] by linear interpolation

# 2) Observed TDEE (rolling window N = 14~21 days)
TDEE_obs = mean(intake[window]) − (trend[end] − trend[start]) × 7700 / N   # 7700 kcal ≈ 1kg of body weight

# 3) Blend with the prior (the prior dominates at cold start; the more data, the more the observed value is trusted)
w = min(1, days logged / 21) × logging completeness
TDEE = w × TDEE_obs + (1 − w) × TDEE_prev
TDEE changes by at most ±150 kcal per week (damping)

# 4) Weekly target
target daily surplus/deficit = target rate (%/week) × body weight × 7700 / 7
target calories = TDEE + target daily surplus/deficit           # positive for muscle gain, negative for fat loss
```
Detail: the tissue gained when building muscle has a high proportion of lean mass, so its energy density per kg is below 7700. A coefficient of ~5500–6500 can be used as a correction for the person gaining muscle [inference].

### Specific parameters for the two people (starting point, adjustable in the app)
| | Person gaining muscle | Person losing fat |
|---|---|---|
| Target rate | +0.25 ~ +0.5% of body weight/week | −0.5 ~ −1% of body weight/week |
| Protein | 1.6–2.2 g/kg | 1.6–2.2 g/kg (take the high end when losing fat, to protect muscle) |
| Fat minimum | ≥ 0.6 g/kg | ≥ 0.6 g/kg |
| Calorie floor | - | Not below the estimated BMR |
| Carbs | All remaining calories go to carbs | All remaining calories go to carbs |

---

## 2. Estimating calories from photos: four technical routes

| Route | Example | How it works | Pros | Cons |
|---|---|---|---|---|
| A. Traditional CV + food database | Boohee (early) [inference] | Object detection (e.g. Faster R-CNN) identifies what the dish is → matched to the food database → the user picks the portion | The data is under control, strong Chinese food database | Poor at recognising mixed dishes and home cooking; portions depend on the user |
| B. Pure multimodal LLM | Cal AI and similar [inference] | The photo is handed to a large vision model, which outputs calories and macros directly | Fastest to build, can "recognise" anything | The numbers are "made up", with large and unstable errors |
| C. **LLM recognition + grounding in a food database** | **MacroFactor AI** | The LLM is only responsible for breaking the meal down into **ingredients + grams**, and the nutrition data comes from a research-grade food database; the result can be expanded and edited item by item | The numbers have a source, can be edited, can be audited | A food database and matching logic have to be maintained |
| D. Depth and 3D portion estimation | SnapCalorie / academia | Uses depth information (LiDAR or monocular depth) to estimate volume → converted to weight | Most accurate portions | Hard to implement; fails on reflective and transparent things (soup, tableware) |

### Key data (why portion size is the core difficulty)
- A 2025 study: looking at the image alone, GPT-4o had a calorie error of about **51%**; when told the weight of each ingredient, the error fell to about **29%**. Things that cannot be seen, such as oil and sauces, are never estimated well.
- The paper on the Nutrition5k dataset also shows that depth information significantly improves portion estimation.
- **Conclusion: recognising "what it is" is no longer hard; the hard part is "how much there is".**

### Our approach: route C, plus two enhancements that are only possible for personal use
```
Take a photo (optionally with one sentence: "less oil, ate half the rice")
  → the multimodal LLM outputs structured JSON: [{ingredient, estimated grams, cooking method, confidence}]
  → each ingredient is matched to the food database (China Food Composition Tables / USDA FoodData Central / Open Food Facts)
  → cooking-method compensation: stir-fries have oil added automatically (e.g. +5~10 g per portion, adjustable)
  → "Plate" page: edit the grams item by item → save
  → edit history → personal memory
```
**Two personal-use enhancements (hard for commercial apps to do):**
1. **Personal portion memory**: remembers "our bowl filled with rice = 230 g" and "the light salad from the place we often order from = 420 kcal". When the same bowl or the same shop is photographed, it is applied directly.
2. **Regular-dish templates**: for dishes cooked at home, log once as "total ingredients in the pot ÷ number of portions"; after that a photo only needs the number of portions confirmed. This is more accurate than any of routes A–D.

Optional: weigh once on kitchen scales while cooking, then reuse the figure long term.

---

## 3. Recipe recommendations: the Eat This Much approach, plus what makes ours different

### How Eat This Much works
- Input: calorie and macro targets, preferences and foods avoided, budget, daily schedule; different targets can be set for different days.
- Output: a meal plan for a day or a week, with **exact portions** and a shopping list; the curated recipe library has about 5000 recipes.
- The algorithm is not public. The industry usually sees it as a **knapsack or integer programming problem**: choose dishes under a calorie constraint so that the macro deviation is minimised [inference]. Its development blog has mentioned using "recipe complexity" to match user preferences.
- **Obvious weakness**: the macros are calculated for **one person**, which is awkward for a household using it together. We happen to be two people sharing one kitchen, with opposite goals.

### Our core difference: "One pot, two plates"
The same dish is cooked together, but **split into different portions for each person's goal**. For example, tomato beef rice: the portion for the person gaining muscle has more rice and more meat; the portion for the person losing fat has more vegetables, less rice and less oil.

### Recommendation algorithm [design]
```
1. Work out each person's remaining macro budget for this meal today = daily target − already eaten − reserve for later meals

2. Candidate generation (hard filters)
   Recipe library → filter out: foods avoided, allergies, over the time limit (weekdays ≤ 30 minutes), eaten in the last 7 days,
           key ingredients not in the fridge (optional "fridge mode")

3. Portion solving (this step is deterministic maths and is not handed to the LLM)
   Each dish is split into "adjustable components": staple / protein / vegetables / oil
   For each person separately, solve a small bounded least-squares or linear programming problem:
       min  Σ w_k × (macro_k − target_k)²      k ∈ {protein, carbs, fat, calories}
       s.t. the grams of each component stay within a sensible range (rice 0~300 g, oil ≥ 3 g …)
   → gives each person's grams for each component

4. Scoring and ranking
   score = macro fit × 0.4 + preference score × 0.35 + variety × 0.15 + time and money saved × 0.1
   Preference score: learned from the two people's 👍/👎, "did you actually cook it" and "did you finish it" (start with a simple weighted average, move to a model once there is more data)

5. Give 3 options per meal, which must be "acceptable to both":
   take the lower of the two people's preference scores (to avoid one person loving it and the other hating it)
   a "Swap" button; a solo mode is also possible (each eats their own)

6. When the recipe library is not enough: have the LLM generate new recipes within the constraints →
   it must output "ingredients + grams + steps" → matched to the food database to calculate nutrition → added to the library
   The LLM is responsible for creativity; the nutrition numbers are calculated from the food database
```

### Interactions that "give us options"
- Morning push of the day's meal plan: pick 1 of 3 for each meal, and each can be locked or swapped.
- At the weekend, generate next week's menu and a **combined shopping list** (the two people's portions added together).
- Before eating: once a dish is picked → portion cards for the two people are generated automatically ("Person gaining muscle: rice 220 g, beef 150 g; person losing fat: rice 80 g, beef 100 g, extra broccoli").
- After eating: one tap on "Ate as planned", or take a photo to log the difference.

---

## 4. Training log: Hevy + Alpha Progression

### What is worth learning from Hevy (the logging experience)
- Each set has a **PREVIOUS** column beside it, showing last time's weight, reps and RPE, so nothing has to be recalled.
- "Last time" can be defined in two ways: the last time this exercise was done, or the last time **within this routine**.
- Training plans (routines) can be synced to Apple Watch; there is a rest timer between sets.
- The paid Hevy Trainer: generates plans automatically and adjusts working weights.

### Alpha Progression's progression logic (the public part)
- **Double progression**: first add reps within the rep range, then add weight once the top is reached.
- The recommendation for each set combines: past performance, the sets already completed in this session, the plan's targets, and the weight increments the equipment allows; RIR is an input.

### Our implementation rules [design, can be written directly as code]
```
Settings per exercise: rep range [lo, hi] (e.g. 8–12), target RIR (e.g. 1–2)
Recommendation for the next session:
  all working sets reach hi and RIR ≥ target      → add weight (upper body +2.5 kg, lower body +5 kg), reps back to lo
  between lo and hi                               → same weight, target reps +1
  a set below lo in 2 consecutive sessions        → reduce weight by 10% (deload)
  low recovery score (see section 5)              → for this session target RIR +1, sets −1
```
- **Person gaining muscle**: muscle gain comes first, and volume (10–20 sets per muscle group per week) is the main variable.
- **Person losing fat**: **keep strength training** during the fat-loss phase to protect muscle, with moderate volume; add a daily step target as well, which is easier to stick to than adding cardio.

---

## 5. Recovery and wearables: how to connect WHOOP / Garmin readings

### Data channels (public information as of late 2026; it changes, so check again before use)
| Source | How to connect | What is available | Notes |
|---|---|---|---|
| **WHOOP** | Official Developer API (OAuth 2.0; scopes such as `read:recovery`, `read:sleep`, `read:workout`; `offline` must be added to get a refresh token) | Recovery score, HRV, resting heart rate, SpO2, skin temperature, sleep, Strain | The account needs an **active membership**, otherwise authorisation succeeds but empty data is returned; an app for personal use can stay in test mode indefinitely |
| **Garmin** | ① Personal API Key (generated in Garmin Connect, reads only your own data, pull mode); ② or Garmin → Apple Health → our app | Activities, sleep, heart rate, health data (JSON / FIT) | The status of the developer programme kept changing in 2026, so go by the official site; accounts in the China region may not be eligible |
| **Apple Health (HealthKit)** | Native iOS reading | Weight, steps, active energy, heart rate, HRV (Apple Watch), workouts | **The most stable hub**, recommended as the default channel |

### How the readings are used (key design decisions)
1. **Do not add "exercise calories" back into the food budget** (MacroFactor's approach). The expenditure estimated by a watch has a large error, and adaptive TDEE already counts exercise expenditure through the weight change. Adding it back would count it twice.
2. **The readings are used to adjust training intensity**:
   ```
   readiness = f(today's HRV vs the personal 7-day/30-day baseline, resting heart rate deviation, sleep duration)
   WHOOP users use its recovery score directly; Garmin uses HRV status or Body Battery
   green → as planned; amber → RIR +1; red → fewer sets or switch to an easy day
   ```
3. **Optional**: the person gaining muscle does carb cycling across training days and rest days (+carbs on training days, −carbs on rest days, weekly total unchanged).

---

## 6. Technical approach (personal use by two people, the simpler the better)

| Layer | Recommendation | Reason |
|---|---|---|
| Client | **Native iOS SwiftUI** (if both people use an iPhone) | HealthKit, the camera and Apple Watch all work best natively; as it is only for two people, install via TestFlight or personal signing |
| Alternative | Expo / React Native | Only choose this if someone uses Android |
| Back end | **Supabase** (Postgres + Auth + Storage + Edge Functions) | No operations work; Edge Functions hold the LLM calls and the WHOOP OAuth callback |
| AI | Multimodal LLM API, with structured JSON output enforced | Recognises photos, generates recipes; nutrition numbers are always calculated from the food database |
| Food database | USDA FoodData Central (public domain) + Open Food Facts (ODbL) + China Food Composition Tables (confirm the licence before use) + our own regular dishes | Coverage of Chinese food is key |

### Data model (first draft)
```
users(id, name, sex, birth_year, height_cm, goal: bulk|cut|maintain, rate_pct_per_week)
weigh_ins(user_id, date, kg)
foods(id, name, source, per100g: kcal/protein/carb/fat/fiber)
user_portions(user_id, label, food_id|recipe_id, grams)        -- personal portion memory
meal_logs(id, user_id, ts, meal_type, photo_url, note)
meal_items(meal_log_id, food_id, grams, confidence, edited)
recipes(id, name, components[{food_id, role: staple|protein|veg|oil, min_g, max_g}], steps, minutes, tags)
recipe_feedback(user_id, recipe_id, rating, cooked, finished, ts)
meal_plans(date, meal_type, recipe_id, portions_json{user_id: {food_id: grams}})
daily_targets(user_id, week_start, kcal, protein, carb, fat, tdee_est)
exercises(id, name, muscle_group, increment_kg)
workouts(id, user_id, ts, routine_id) / sets(workout_id, exercise_id, kg, reps, rir)
wearable_daily(user_id, date, source, hrv, rhr, sleep_min, recovery_score)
```

---

## 7. Development roadmap (ordered by value)

| Phase | Content | Done when |
|---|---|---|
| **P1 Foundation** (about 2 weeks) | Two accounts, manual food logging (searching the food database), weigh-ins, trend weight, adaptive TDEE, weekly targets | Used for 2 consecutive weeks, and the TDEE curve starts to converge |
| **P2 Photos** | Photo → the LLM breaks it into ingredients → matched to the food database → editable plate → personal portion memory | One log takes ≤ 15 seconds; regular dishes need no edits |
| **P3 One pot, two plates** | Recipe library, portion solver, 1 of 3 per meal, shopping list, learning from feedback | Most dinners in a week use the recommendations, and both people give 👍 |
| **P4 Training** | Hevy-style logging + PREVIOUS column + double-progression recommendations | No need to think "what did I do last time" during a session |
| **P5 Wearables** | HealthKit → WHOOP API → Garmin; readiness adjusts training | Intensity drops automatically on low-recovery days |

---

## Sources
- MacroFactor: [Expenditure algorithm](https://help.macrofactorapp.com/dashboard/expenditure), [V3 algorithm](https://macrofactor.com/expenditure-v3/), [Algorithms and philosophy](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/), [Accuracy](https://macrofactor.com/algorithm-accuracy/), [Adjustments for weight gain and weight loss](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal), [Coached mode](https://help.macrofactorapp.com/en/articles/34-what-are-the-different-program-options-in-coached-mode), [AI photo logging](https://macrofactor.com/ai-food-logging/), [AI logging help page](https://help.macrofactorapp.com/en/articles/258-ai-food-logging)
- Photo estimation research: [Nutrition5k](https://arxiv.org/pdf/2103.03375), [Portion estimation by 3D object scaling](https://arxiv.org/html/2404.12257v2), [Survey of portion estimation](https://arxiv.org/html/2602.05078), [Multimodal LLM nutrition assessment (Virginia Tech)](https://vtechworks.lib.vt.edu/items/b67c2a61-f283-41ba-9602-9798306b9529), [LMM nutrition benchmark](https://arxiv.org/html/2507.07048v2), [SnappyMeal](https://arxiv.org/pdf/2511.03907)
- Boohee: [App Store (Hong Kong)](https://apps.apple.com/hk/app/id457856023), [Explainer on how photo calorie recognition works (third party)](https://aicoding.csdn.net/6a69c3ce10ee7a33f2940886.html)
- Cal AI: [App Store](https://apps.apple.com/us/app/-/id6480417616)
- Eat This Much: [App Store](https://apps.apple.com/us/app/eat-this-much-meal-planner/id981637806), [Development blog](https://devblog.eatthismuch.com/tagged/meal%20planning), [Third-party review](https://plantoeat.com/?p=38866)
- Hevy: [Previous values feature](https://help.hevyapp.com/hc/en-us/articles/36011896355479-How-to-Use-Previous-Workout-Values-to-Improve-Performance-in-Hevy), [Workout tracking](https://www.hevyapp.com/features/track-workouts/)
- Alpha Progression: [Double progression](https://alphaprogression.com/en/glossary/double-progression), [User guide](https://alphaprogression.com/en/blog/alpha-progression-guide)
- Bevel: [App Store](https://apps.apple.com/us/app/6456176249), [Yahoo review](https://tech.yahoo.com/wearables/articles/bevel-sort-makes-apple-watch-230000160.html)
- WHOOP API: [Developer documentation](https://developer.whoop.com/docs/introduction), [OAuth](https://developer.whoop.com/docs/developing/oauth), [API reference](https://developer.whoop.com/api/), [Note on the membership restriction (third party)](https://openwearables.io/blog/whoop-api-recovery-strain-sleep-data-for-developers)
- Garmin: [Developer programme overview](https://developer.garmin.com/gc-developer-program/overview), [Health API](https://developer.garmin.com/gc-developer-program/health-api), [Personal API (third party)](https://the5krunner.com/2026/10/22/garmin-personal-api/), [Report on the programme pause (third party)](https://tryterra.co/blog/garmin-connect-developer-program-pause)
