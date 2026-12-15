# Eat well, train well

A private chat-first web app (PWA) for two people. It has two pages, Chat and Today. The interface is in English by default; Chinese is available from the language switch in Settings, or as the default with `DEFAULT_LANG=zh`.

## Run it on your computer

```bash
cp .env.example .env.local   # then put GEMINI_API_KEY in it
npm install
npm run dev
```

1. Open http://localhost:3000.
2. The first visit goes to /setup, where you create both people.
3. With no DATABASE_URL set, data is stored in `./data/pg` (PGlite).

Checks:

```bash
npx vitest run && npx eslint src && npx next build
```

## Demo mode

The public demo for the Product Design Show & Tell runs the same app with `DEMO_MODE=1`.

```bash
DEMO_MODE=1 PGLITE_DIR=./data/demo npm run dev   # its own database, never the real one
```

1. Open http://localhost:3000/demo. There is no login: it seeds two made-up people (`src/lib/demo/seed.ts`) and signs you in as the first.
2. The grey bar at the top says the data is made up. It has "View as" to switch between the two people, and "Reset demo" to restore the starting data for everyone.
3. The demo also resets itself on the first visit of each new day, and whenever `/api/cron/tick` runs. In demo mode the tick sends no reminders.
4. **Safety.** Reset refuses to run if the database has any person who is not a demo person. Still, give the demo its own database.
5. **Model limit.** Each visitor gets `DEMO_AI_PER_HOUR` model calls per hour (default 10; one address gets 3 times that), and the whole demo gets `DEMO_AI_PER_DAY` (default 300). Past the limit, or with no `GEMINI_API_KEY`, the fixed rules answer. The bar and the chat both say so.

## Put it online (Vercel + Supabase)

1. **Database.** Create a Supabase project. Copy its "Transaction pooler" connection string into `DATABASE_URL`. The local PGlite store does not persist on Vercel. Tables are created from `drizzle/` on first start.
2. **Gemini.** Create a key at aistudio.google.com/apikey and set `GEMINI_API_KEY`. It is used only on the server. Without it, photo logging and free-form chat fall back to the fixed phrases.
3. **Push reminders.**
   - Run `npx web-push generate-vapid-keys`.
   - Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT=mailto:...`.
   - On the iPhone, open the site in Safari, then Share → Add to Home Screen. Open the app from the home screen and go to Settings → Turn on notifications. iOS only allows push for home-screen apps.
4. **Cron.**
   - Set a random `CRON_SECRET`.
   - Vercel Hobby cron runs only once a day, so use an external cron, for example cron-job.org every 15 minutes.
   - The cron should call `GET <APP_URL>/api/cron/tick` with the header `Authorization: Bearer <CRON_SECRET>`.
   - This sends meal, dinner-prep, Waitrose shop and missed-log reminders. Nothing is sent between 22:00 and 07:30.
5. **APP_URL.** Set it to the public address, for example https://xxx.vercel.app.
6. **WHOOP.**
   - Create an app at developer.whoop.com with redirect `<APP_URL>/api/whoop/callback` and scopes for recovery, sleep and offline access.
   - Set `WHOOP_CLIENT_ID` and `WHOOP_CLIENT_SECRET`.
   - Then go to Settings → Connect WHOOP.
7. **Garmin / Apple Health / scale.** Settings shows an ingest URL and token. Use them in an iOS Shortcut that POSTs `{hrv, rhr, sleepHours, steps, weightKg}` once a day. Garmin can feed into Apple Health.

Food photos are stored in the database (`photos` table) and shrunk on the phone before upload.

## Training

- Say "Start workout" in chat. The chat shows a short card that opens the full-screen session at `/workout/[id]`.
- Each exercise has a table: Set / Previous / KG / Reps / ✓.
- Tap ✓ to finish a set and start the rest timer. The timer has −15 / +15 / Skip.
- Tap the "Previous" value to copy last time's set. Long-press a set number to delete it. "+ Add set" adds a set.
- When you finish, the chat card updates and next time's weights are set from the reps you actually did.
