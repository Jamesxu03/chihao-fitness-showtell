/**
 * Cards the assistant puts in chat. Stored as JSON on the message, rendered by
 * src/components/cards/*. Each card is self-contained so it renders without
 * extra requests; actions update the card in place.
 */
import type { LoggedItem, ShoppingItem, WorkoutExercise } from "../db/schema";
import type { Equipment, Slot, Tag } from "../recipes/data";
import type { MealShare } from "./share";
import type { MealKey } from "../i18n/words";
import type { Est, Est2 } from "../sources";

/** `name` is shown in text; cards saved before it was added fall back to the initial. */
export type PersonRef = { userId: number; initial: string; name?: string; color: "him" | "her"; goal: "gain" | "lose" };
/** How a person is named in a sentence: by name, never by pronoun (DESIGN.md). */
export const shownName = (p: { initial: string; name?: string }) => p.name ?? p.initial;

export type FoodLogCard = {
  type: "food_log";
  logId: number;
  person: PersonRef;
  partner: PersonRef | null;
  title: string;
  /** Localised label ("Lunch" / "午饭"); `mealKey` is the language-neutral key. Older cards lack it. */
  meal: string;
  mealKey?: MealKey;
  items: LoggedItem[];
  kcal: number;
  protein: number;
  /** Calories left for the day after this meal (can be negative). */
  remaining: number;
  rough: boolean;
  photo: string | null;
  status: "saved" | "undone";
  /** The whole plate or table as recognised, before splitting between people. Older cards lack it. */
  whole?: LoggedItem[];
  wholeKcal?: number;
  share?: MealShare;
  /** The partner's half of a shared meal, when it was logged for them too. */
  partnerLog?: { logId: number; kcal: number; protein: number; remaining: number } | null;
};

export type RecipeOption = {
  id: string;
  name: string;
  meta: string;
  minutes: number;
  equipment: Equipment;
  tags: Tag[];
  /** e.g. "A 加一块三文鱼" (a solo extra for one person) — only when the recipe allows it. */
  extra?: string;
};

export type RecipeOptionsCard = {
  type: "recipe_options";
  options: RecipeOption[];
  equipment: Equipment | null;
  tag: Tag | null;
  shown: string[];
  tonight: boolean;
  picked: string | null;
  /** Missing on older cards = dinner. */
  meal?: Slot;
};

export type PortionCard = {
  type: "portion";
  recipeId: string;
  name: string;
  meta: string;
  plates: { userId: number; initial: string; color: "him" | "her"; goal: "gain" | "lose"; kcal: number; protein: number }[];
  rows: { label: string; grams: number[] }[];
  cook: { name: string; amount: string }[];
  steps: string[];
  tip: string | null;
  source: { label: string; url?: string };
  extraLunches: boolean;
  salmon: { userId: number; initial: string; on: boolean } | null;
  status: "planned" | "cooking" | "logged";
  cookedId: number | null;
  /** The food logs this card wrote for each person, so undo can take them back out. */
  logIds?: number[];
  /** What each plate holds, so "吃完了，记下来" logs exactly this. */
  plateItems: { userId: number; items: { food: string; grams: number }[] }[];
  tonight: boolean;
  meal?: Slot;
};

export type PlanCard = {
  type: "plan";
  planId: number;
  days: {
    day: string; label: string; recipeId: string; name: string; note: string;
    breakfast?: { recipeId: string; name: string } | null;
    lunch?: { recipeId: string; name: string; note: string } | null;
  }[];
  shopDay: string | null;
};

export type ShoppingCard = {
  type: "shopping";
  planId: number;
  title: string;
  items: ShoppingItem[];
};

export type WeightCard = {
  type: "weight";
  person: PersonRef;
  kg: number;
  day: string;
  trendKg: number | null;
  /** kg per week over the last 3 weeks of trend, null if too little data. */
  rate: number | null;
  startKg: number;
  goalKg: number;
  points: { day: string; kg: number; trend: number }[];
  line: string;
};

export type SummaryCard = {
  type: "summary";
  period: "day" | "3day" | "week" | "month";
  title: string;
  people: {
    person: PersonRef;
    daysLogged: number;
    days: number;
    avgKcal: number | null;
    targetKcal: number;
    avgProtein: number | null;
    targetProtein: number;
    weightChange: number | null;
    rate: number | null;
    weeksToGoal: number | null;
    line: string;
    /** Sources and rough ranges of the averages. Older cards lack it. */
    avgEst?: Est2 | null;
  }[];
  next: string;
};

export type StatusCard = {
  type: "status";
  person: PersonRef;
  eaten: number;
  target: number;
  remaining: number;
  protein: number;
  proteinTarget: number;
  /** Sources and rough ranges (older cards lack them). */
  est?: { eaten: Est2; left: { kcal: Est; protein: Est } };
  /** `meal` is the localised label, `key` the language-neutral one (older cards lack it). */
  meals: { meal: string; key?: MealKey; title: string; kcal: number; logId?: number; est?: Est2 }[];
};

export type WorkoutCard = {
  type: "workout";
  workoutId: number;
  person: PersonRef;
  title: string;
  minutes: number;
  readiness: string | null;
  adjusted: string | null;
  exercises: WorkoutExercise[];
  restUntil: string | null;
  status: "active" | "done" | "skipped";
  summary: string | null;
};

export type ConnectCard = {
  type: "connect";
  what: "push" | "whoop" | "health";
  text: string;
};

/** A proposed change, as the screen shows it: what, why, and before → after, in the reader's language. */
export type ProposalView = {
  id: number; kind: "plan" | "targets" | "shopping"; actor: string;
  /** "Proposed by a fixed rule" / "Proposed by Alex". */
  by: string;
  status: "open" | "applied" | "dismissed" | "undone" | string;
  /** The event that applied it, for Undo. */
  eventId: number | null;
  title: string; why: string; rows: { label: string; before: string; after: string }[];
};

/** A change that waits for a yes (the week's plan, targets, the shopping list). */
export type ProposalCard = { type: "proposal"; proposalId: number; lang: "en" | "zh"; view: ProposalView };

export type Card =
  | FoodLogCard | RecipeOptionsCard | PortionCard | PlanCard | ShoppingCard
  | WeightCard | SummaryCard | StatusCard | WorkoutCard | ConnectCard | ProposalCard;

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  text: string | null;
  photo: string | null;
  card: Card | null;
  createdAt: string;
};
