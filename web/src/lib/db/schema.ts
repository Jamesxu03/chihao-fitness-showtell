import {
  pgTable, text, integer, real, boolean, timestamp, jsonb, date, serial, uniqueIndex, index,
} from "drizzle-orm/pg-core";

/** One row per person. Only two people use this app. */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  initial: text("initial").notNull(),
  /** Fixed colour role from DESIGN.md: "him" (blue) or "her" (terracotta). */
  color: text("color").notNull(),
  goal: text("goal").notNull(), // "gain" | "lose"
  sex: text("sex").notNull(), // "male" | "female"
  birthYear: integer("birth_year").notNull(),
  heightCm: real("height_cm").notNull(),
  startWeightKg: real("start_weight_kg").notNull(),
  goalWeightKg: real("goal_weight_kg").notNull(),
  activity: text("activity").notNull().default("moderate"), // light | moderate | active
  /** Foods this person never eats, as food-category tags (seafood, pork, lamb, venison…). */
  excludes: jsonb("excludes").$type<string[]>().notNull().default([]),
  /** Foods only this person adds on their own (e.g. salmon a few times a week). */
  soloExtras: jsonb("solo_extras").$type<string[]>().notNull().default([]),
  passwordHash: text("password_hash").notNull(),
  settings: jsonb("settings").$type<UserSettings>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type UserSettings = {
  mealTimes: { breakfast: string; lunch: string; dinner: string };
  /** 0 = Sunday … 6 = Saturday; null = no regular shopping day. */
  shoppingDay: number | null;
  quietAfter: string; // "22:00"
  quietBefore: string; // "07:30"
  /** Per-user token for the iOS Shortcut that sends Apple Health (Garmin) data. */
  ingestToken: string;
  /** Failed sign-ins in the current 15-minute window, and when that window began (ISO). */
  loginTries?: number;
  loginWindow?: string;
  /** Set only on the made-up people of the public demo (DEMO_MODE). Reset refuses to touch anyone else. */
  demo?: { seededDay: string };
};

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export type CardPayload = { type: string; [k: string]: unknown };

/** Chat history. Assistant messages may carry a card (see src/lib/agent/cards.ts). */
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // "user" | "assistant"
  text: text("text"),
  photoPath: text("photo_path"),
  card: jsonb("card").$type<CardPayload>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("messages_user_idx").on(t.userId, t.createdAt)]);

export type LoggedItem = {
  foodId: string | null;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** "db" = matched in our food table; "generic" = category fallback, rough. */
  basis: "db" | "generic";
  /**
   * Where this item's numbers came from, when it differs from the log's own source:
   * "label" for a packaged product read off its label, "typed" after a person corrected it.
   * See src/lib/sources.ts and DESIGN.md (sources and rough ranges).
   */
  source?: "label" | "typed";
};

export const foodLogs = pgTable("food_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** Local date (Europe/London) the meal belongs to. */
  day: date("day").notNull(),
  meal: text("meal").notNull(), // breakfast | lunch | dinner | snack
  title: text("title").notNull(),
  items: jsonb("items").$type<LoggedItem[]>().notNull(),
  kcal: real("kcal").notNull(),
  protein: real("protein").notNull(),
  carbs: real("carbs").notNull(),
  fat: real("fat").notNull(),
  source: text("source").notNull(), // photo | text | voice | recipe | label
  /** Which path recognised the items: "rule" (fixed rules, the recipe split) or "model" (Gemini). Older logs lack it. */
  handledBy: text("handled_by"),
  /** What the person said or typed, as given, for the Why panel. */
  said: text("said"),
  photoPath: text("photo_path"),
  recipeId: text("recipe_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (t) => [index("food_logs_user_day_idx").on(t.userId, t.day)]);

export const weights = pgTable("weights", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  kg: real("kg").notNull(),
  source: text("source").notNull().default("chat"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("weights_user_day_uq").on(t.userId, t.day)]);

/** Weekly calorie / macro targets, recomputed from the weight trend. */
export const targets = pgTable("targets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  weekStart: date("week_start").notNull(),
  tdee: real("tdee").notNull(),
  kcal: real("kcal").notNull(),
  protein: real("protein").notNull(),
  carbs: real("carbs").notNull(),
  fat: real("fat").notNull(),
  note: text("note"),
}, (t) => [uniqueIndex("targets_user_week_uq").on(t.userId, t.weekStart)]);

/** A shared plan of dinners for the next N days plus the merged Waitrose list. */
export const mealPlans = pgTable("meal_plans", {
  id: serial("id").primaryKey(),
  startDay: date("start_day").notNull(),
  days: jsonb("days").$type<PlanDay[]>().notNull(),
  shopping: jsonb("shopping").$type<ShoppingItem[]>().notNull(),
  shopDay: date("shop_day"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One planned day. `recipeId` is dinner (older plans only have dinner). */
export type PlanDay = {
  day: string; recipeId: string; cooked?: boolean;
  breakfast?: string | null;
  lunch?: string | null;
  /** Lunch is last night's dinner, cooked with extra portions. */
  lunchLeftover?: boolean;
};
export type ShoppingItem = {
  key: string;
  name: string;
  waitrose: string;
  section: string;
  grams: number;
  display: string;
  forUserId: number | null;
  checked: boolean;
};

export const workouts = pgTable("workouts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  templateId: text("template_id").notNull(),
  title: text("title").notNull(),
  exercises: jsonb("exercises").$type<WorkoutExercise[]>().notNull(),
  status: text("status").notNull().default("active"), // active | done | skipped
  adjusted: text("adjusted"),
  restUntil: timestamp("rest_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export type WorkoutSet = { kg: number; reps: number; done: boolean; actualReps?: number; rir?: number };
export type WorkoutExercise = {
  exerciseId: string;
  name: string;
  hint: string;
  repRange: [number, number];
  restSec: number;
  sets: WorkoutSet[];
};

export const wearableDaily = pgTable("wearable_daily", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  source: text("source").notNull(), // whoop | apple_health | manual
  recovery: real("recovery"), // WHOOP recovery %, 0–100
  hrv: real("hrv"), // ms
  rhr: real("rhr"), // bpm
  sleepHours: real("sleep_hours"),
  strain: real("strain"),
  steps: integer("steps"),
}, (t) => [uniqueIndex("wearable_user_day_src_uq").on(t.userId, t.day, t.source)]);

export const oauthTokens = pgTable("oauth_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}, (t) => [uniqueIndex("oauth_user_provider_uq").on(t.userId, t.provider)]);

export const pushSubs = pgTable("push_subs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull(),
  keys: jsonb("keys").$type<{ p256dh: string; auth: string }>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("push_endpoint_uq").on(t.endpoint)]);

/** Each reminder is sent at most once: unique (user, key). */
export const remindersSent = pgTable("reminders_sent", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("reminders_user_key_uq").on(t.userId, t.key)]);

/** Waitrose products the couple can buy (seeded + Open Food Facts import + added by them). */
export const products = pgTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  section: text("section").notNull(),
  foodId: text("food_id"),
  offCode: text("off_code"),
  kcal: real("kcal"),
  protein: real("protein"),
  carbs: real("carbs"),
  fat: real("fat"),
  favourite: boolean("favourite").notNull().default(false),
  source: text("source").notNull().default("seed"),
});

/** A dinner they decided to cook (from the portion card). Tracks leftovers for tomorrow. */
export const cooked = pgTable("cooked", {
  id: serial("id").primaryKey(),
  recipeId: text("recipe_id").notNull(),
  day: date("day").notNull(),
  split: jsonb("split").$type<unknown>().notNull(),
  leftoverServings: integer("leftover_servings").notNull().default(0),
  leftoverUntil: date("leftover_until"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const favourites = pgTable("favourites", {
  recipeId: text("recipe_id").primaryKey(),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per model call in demo mode, for the per-visitor and daily limits. Survives a demo reset. */
export const aiCalls = pgTable("ai_calls", {
  id: serial("id").primaryKey(),
  /** sha256 of the session token ("anon" without one). */
  visitor: text("visitor").notNull(),
  /** Client address from the proxy headers, when there is one. */
  ip: text("ip"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("ai_calls_visitor_idx").on(t.visitor, t.createdAt),
  index("ai_calls_ip_idx").on(t.ip, t.createdAt),
  index("ai_calls_created_idx").on(t.createdAt),
]);

/**
 * The activity log: one row per action, by a person, a fixed rule or the model.
 * `before` and `after` hold what changed, language-neutral; the log page writes the sentence.
 * A reversible row can be undone from the log; undoing writes its own row (`undoOf`).
 */
export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  /** "person:<id>", "rule" or "model". */
  actor: text("actor").notNull(),
  /** e.g. "food.log", "portion.cook", "food.correct", "proposal.apply". */
  action: text("action").notNull(),
  objectType: text("object_type").notNull(), // meal | dinner | plan | targets | shopping | recipe | workout | proposal
  objectId: text("object_id").notNull(),
  before: jsonb("before").$type<Record<string, unknown> | null>(),
  after: jsonb("after").$type<Record<string, unknown> | null>(),
  reversible: boolean("reversible").notNull().default(false),
  /** Set when this row's change was taken back (from the log or from its card). */
  undoneAt: timestamp("undone_at", { withTimezone: true }),
  /** On an undo row: the row it undid. */
  undoOf: integer("undo_of"),
}, (t) => [index("events_at_idx").on(t.at), index("events_object_idx").on(t.objectType, t.objectId)]);

/**
 * Changes that affect both people or several days wait for a yes: the week's plan,
 * a person's targets, the shopping list. Nothing changes until "Apply".
 */
export const proposals = pgTable("proposals", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Who proposed it: "rule", "model" or "person:<id>". */
  actor: text("actor").notNull(),
  kind: text("kind").notNull(), // plan | targets | shopping
  /** Whose targets, for kind "targets". */
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  before: jsonb("before").$type<Record<string, unknown>>().notNull(),
  after: jsonb("after").$type<Record<string, unknown>>().notNull(),
  status: text("status").notNull().default("open"), // open | applied | dismissed | undone
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decidedBy: text("decided_by"),
  /** The event that applied it, so undo can find it. */
  eventId: integer("event_id"),
}, (t) => [index("proposals_status_idx").on(t.status, t.createdAt)]);

/** Meal photos, downscaled on the phone (~150 KB), stored as base64 so it works on serverless hosts too. */
export const photos = pgTable("photos", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mime: text("mime").notNull(),
  data: text("data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
