import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "./db";

/**
 * The activity log's writer. Every named action writes one row: who or what did it
 * (a person, a fixed rule or the model), what it did to which object, and before/after.
 * The log page (src/lib/activity.ts) turns rows into sentences in the reader's language.
 */
export type Actor = `person:${number}` | "rule" | "model";
export const personActor = (u: { id: number }): Actor => `person:${u.id}`;
/** The person's id in a "person:<id>" actor, else null. */
export const actorPerson = (a: string): number | null => (a.startsWith("person:") ? Number(a.slice(7)) || null : null);

export type EventRow = typeof schema.events.$inferSelect;
export type NewEvent = {
  actor: Actor;
  action: string;
  objectType: string;
  objectId: string | number;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  reversible?: boolean;
  undoOf?: number | null;
  at?: Date;
};

export async function record(e: NewEvent): Promise<EventRow> {
  const db = await getDb();
  const [row] = await db.insert(schema.events).values({
    actor: e.actor, action: e.action, objectType: e.objectType, objectId: String(e.objectId),
    before: e.before ?? null, after: e.after ?? null, reversible: e.reversible ?? false,
    undoOf: e.undoOf ?? null, ...(e.at ? { at: e.at } : {}),
  }).returning();
  return row;
}

/**
 * Mark the reversible rows on this object as undone (their change was taken back) and
 * return their ids, newest first. `actions` narrows which rows count.
 */
export async function markUndone(objectType: string, objectId: string | number, actions?: string[]): Promise<number[]> {
  const db = await getDb();
  const rows = await db.update(schema.events).set({ undoneAt: new Date() })
    .where(and(
      eq(schema.events.objectType, objectType), eq(schema.events.objectId, String(objectId)),
      eq(schema.events.reversible, true), isNull(schema.events.undoneAt),
      actions ? inArray(schema.events.action, actions) : sql`true`,
    )).returning({ id: schema.events.id });
  return rows.map((r) => r.id).sort((a, b) => b - a);
}

/** The change is back in place (e.g. a meal restored from its card): the log offers Undo again. */
export async function markRedone(objectType: string, objectId: string | number, actions: string[]) {
  const db = await getDb();
  const [last] = await db.select({ id: schema.events.id }).from(schema.events)
    .where(and(
      eq(schema.events.objectType, objectType), eq(schema.events.objectId, String(objectId)),
      inArray(schema.events.action, actions), isNotNull(schema.events.undoneAt),
    )).orderBy(desc(schema.events.id)).limit(1);
  if (last) await db.update(schema.events).set({ undoneAt: null }).where(eq(schema.events.id, last.id));
}

export async function markEventUndone(id: number) {
  const db = await getDb();
  await db.update(schema.events).set({ undoneAt: new Date() }).where(eq(schema.events.id, id));
}

export async function eventById(id: number): Promise<EventRow | null> {
  const db = await getDb();
  return (await db.select().from(schema.events).where(eq(schema.events.id, id)).limit(1))[0] ?? null;
}

export async function latestEvents(limit = 100): Promise<EventRow[]> {
  const db = await getDb();
  return db.select().from(schema.events).orderBy(desc(schema.events.at), desc(schema.events.id)).limit(limit);
}
