import { connection } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { allUsers, createSession, hashPassword, newIngestToken } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";
import { saveWeight } from "@/lib/agent/progress";
import { demoMode } from "@/lib/demo/mode";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { auth } from "@/lib/i18n/ui/auth";

const Person = z.object({
  name: z.string().trim().min(1).max(30),
  initial: z.string().trim().min(1).max(2),
  sex: z.enum(["male", "female"]),
  goal: z.enum(["gain", "lose"]),
  birthYear: z.number().int().min(1940).max(2015),
  heightCm: z.number().min(120).max(230),
  startWeightKg: z.number().min(30).max(250),
  goalWeightKg: z.number().min(30).max(250),
  activity: z.enum(["light", "moderate", "active"]),
  excludes: z.array(z.string()).max(20),
  soloExtras: z.array(z.string()).max(10),
  password: z.string().min(4).max(100),
});
const Body = z.object({
  people: z.array(Person).length(2),
  mealTimes: z.object({ breakfast: z.string(), lunch: z.string(), dinner: z.string() }),
  shoppingDay: z.number().int().min(0).max(6).nullable(),
});

/** Is first-run setup still needed? */
export async function GET() {
  await connection();
  return json({ needed: (await allUsers()).length === 0 });
}

/** First run only: create both people and sign in as the first. */
export async function POST(req: Request) {
  await connection();
  try {
    if (demoMode() || (await allUsers()).length > 0) return json({ error: "already set up" }, 409);
    const b = Body.parse(await req.json());
    const db = await getDb();
    const ids: number[] = [];
    for (const [i, p] of b.people.entries()) {
      const [u] = await db.insert(schema.users).values({
        name: p.name, initial: p.initial.toUpperCase(), color: i === 0 ? "him" : "her",
        goal: p.goal, sex: p.sex, birthYear: p.birthYear, heightCm: p.heightCm,
        startWeightKg: p.startWeightKg, goalWeightKg: p.goalWeightKg, activity: p.activity,
        excludes: p.excludes, soloExtras: p.soloExtras, passwordHash: hashPassword(p.password),
        settings: { mealTimes: b.mealTimes, shoppingDay: b.shoppingDay, quietAfter: "22:00", quietBefore: "07:30", ingestToken: newIngestToken() },
      }).returning();
      await saveWeight(u.id, p.startWeightKg, "setup");
      ids.push(u.id);
    }
    await createSession(ids[0]);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError) return json({ error: t(auth, await getLang()).checkForm, issues: e.issues }, 400);
    return errorResponse(e);
  }
}
