# Deploying the public demo

For James. Step by step: a new Vercel project from the `main` branch of this repository, with its own new database and its own capped Gemini key. Done on 16 Dec 2026: the demo is live at https://eat-well-train-well.vercel.app/demo (Vercel Hobby, a Neon Postgres database added from Vercel's Storage tab, and only `DEMO_MODE=1` set by hand). No Gemini key and no cron were added, so the model is off and the demo resets itself on the first visit each day. No key or secret is in this repository, and none should be.

**Keep the demo apart from the real app.** The demo signs visitors in with no password and "Reset demo" wipes the database. So it gets a new Vercel project and a new, empty database, never the real app's. (The reset refuses to run if it finds a person who is not a demo person, but do not rely on that.)

## 1. A new database

1. In Supabase, create a **new project** (for example `eat-well-demo`). Pick the region nearest London.
2. Project Settings → Database → Connection string → **Transaction pooler**. Copy it and put in the database password. This is `DATABASE_URL`.
3. Nothing else to do: the app creates its tables from `web/drizzle/` on first start, and the first visit to `/demo` seeds the made-up people.

## 2. A capped Gemini key (optional)

Without a key the demo still works: the fixed rules answer, and the grey demo bar says "AI model off (no key set): fixed rules only". With a key, photo logging and free text use Gemini.

1. In Google AI Studio (aistudio.google.com/apikey), create a key in a **separate Google Cloud project** used only for the demo. This is `GEMINI_API_KEY`.
2. In that Cloud project, set a **spending cap**: Billing → Budgets & alerts, a small monthly budget with an alert; and under APIs & Services → Generative Language API → Quotas, lower the requests per day. The app's own limits (step 3) are a second fence, not the only one.

## 3. A new Vercel project

1. Vercel → Add New → Project → import this repository.
2. **Root Directory:** `web`. Framework: Next.js (detected). Leave the build and install commands as they are.
3. Settings → Git → **Production Branch:** `main` (the default; it is the only branch).
4. Settings → Environment Variables, for Production:

| Name | Value | Notes |
|---|---|---|
| `DEMO_MODE` | `1` | Turns on `/demo`, the demo bar and the reset. |
| `DATABASE_URL` | the pooler string from step 1 | The demo's own database. |
| `CRON_SECRET` | a long random string | For example from `openssl rand -hex 32`. Protects `/api/cron/tick`. |
| `APP_URL` | the project's address, for example `https://eat-well-demo.vercel.app` | Set it after the first deploy shows the address, then redeploy. |
| `GEMINI_API_KEY` | the key from step 2 | Optional. Leave it out for rules only. |
| `DEMO_AI_PER_HOUR` | `10` | Model calls per visitor per hour (one address gets 3 times that). |
| `DEMO_AI_PER_DAY` | `300` | Model calls for the whole demo per day. |

Leave out the VAPID and WHOOP variables: the demo sends no reminders and connects no watch.

5. Deploy. Watch the build log end with the list of routes.

## 4. The cron call

The demo restores its starting data once a day (and also on the first `/demo` visit of a new day). In demo mode the tick sends no reminders. One call a day is enough.

- **Vercel Cron** (works on the Hobby plan, which allows one run a day): add `web/vercel.json` with
  ```json
  { "crons": [{ "path": "/api/cron/tick", "schedule": "0 4 * * *" }] }
  ```
  Vercel sends `Authorization: Bearer <CRON_SECRET>` by itself. (This file is not in the repository yet, because the real app uses an external cron. Add it only for the demo deployment.)
- **Or an external cron** (cron-job.org): once a day, `GET <APP_URL>/api/cron/tick` with the header `Authorization: Bearer <CRON_SECRET>`.

Test it once by hand:

```bash
curl -s -H "Authorization: Bearer $CRON_SECRET" https://eat-well-demo.vercel.app/api/cron/tick
# expect: {"ok":true,"demo":true}
```

## 5. Check the live demo in a private window

Use a private (incognito) window, so no old cookie or language choice gets in the way. Do it on a laptop and on a phone.

- [ ] `<APP_URL>/demo` opens the Tonight screen **without a login**, in English.
- [ ] The grey bar says "Demo with made-up people and data", shows Alex and Sam, and says whether the AI model is on.
- [ ] The question reads "What should Alex and Sam eat tonight?", with three options and their reasons.
- [ ] Option 1 is open on the right on a laptop (tap it on a phone): the panel shows both plates, Total and rough range. **Cook this** changes both people's numbers.
- [ ] **Undo** puts both numbers back.
- [ ] Activity shows the cook and the undo, with the time and "Alex".
- [ ] A logged meal opens "Why these numbers?"; **Correct** saves and adds a row to Activity.
- [ ] **Apply** on a proposal changes the target; **Undo** on its Activity row takes it back.
- [ ] **Reset demo** → Reset restores the starting numbers.
- [ ] **View as Sam** switches the person; **Chinese** switches the language, and **English** switches back.
- [ ] No Chinese characters anywhere in English mode.
- [ ] With a key: type "two eggs and toast" in Chat; it logs, and the bar shows calls left this hour.
- [ ] On the phone (or a 390 px wide window): the options come first, and the panel opens as a sheet.
- [ ] The cron call answers `{"ok":true,"demo":true}`, and a wrong secret gets 401.
- [ ] In Google Cloud, the budget alert and the quota are set.

Then put the link at the top of the README ("Start here").
