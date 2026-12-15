"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Avatar, Button } from "@/components/ui";
import { Flame } from "@/components/streak/Flame";
import { useT } from "@/components/I18n";
import { auth } from "@/lib/i18n/ui/auth";

type P = {
  name: string; initial: string; sex: "male" | "female"; goal: "gain" | "lose";
  birthYear: string; heightCm: string; startWeightKg: string; goalWeightKg: string;
  activity: "light" | "moderate" | "active"; excludes: string[]; soloExtras: string[]; password: string;
};

const EXCLUDES = ["seafood", "pork", "lamb", "venison"] as const;

const field = "mt-1 h-12 w-full rounded-lg border border-control bg-surface px-4 text-[16px] outline-none focus:border-primary focus:ring-1 focus:ring-primary";

function PersonForm({ p, set, color }: { p: P; set: (p: P) => void; color: "him" | "her" }) {
  const up = (k: keyof P) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set({ ...p, [k]: e.target.value });
  const s = useT(auth);
  const toggle = (k: "excludes" | "soloExtras", v: string) => set({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] });
  return (
    <fieldset className="tile p-4 pt-3" style={{ borderColor: `var(--${color})` }}>
      <legend className="flex items-center gap-2 px-1"><Avatar initial={p.initial || "?"} color={color} size={36} /><span className="font-black">{p.name || (color === "him" ? s.first : s.second)}</span></legend>
      <div className="grid grid-cols-3 gap-3">
        <label className="col-span-2"><span className="text-caption font-bold text-text-2">{s.name}</span><input className={field} value={p.name} onChange={up("name")} required /></label>
        <label><span className="text-caption font-bold text-text-2">{s.initial}</span><input className={field} value={p.initial} maxLength={2} onChange={up("initial")} required /></label>
        <label><span className="text-caption font-bold text-text-2">{s.sex}</span>
          <select className={field} value={p.sex} onChange={up("sex")}><option value="male">{s.male}</option><option value="female">{s.female}</option></select></label>
        <label><span className="text-caption font-bold text-text-2">{s.goal}</span>
          <select className={field} value={p.goal} onChange={up("goal")}><option value="gain">{s.gain}</option><option value="lose">{s.lose}</option></select></label>
        <label><span className="text-caption font-bold text-text-2">{s.birthYear}</span><input className={field} inputMode="numeric" value={p.birthYear} onChange={up("birthYear")} placeholder="1990" required /></label>
        <label><span className="text-caption font-bold text-text-2">{s.height}</span><input className={field} inputMode="decimal" value={p.heightCm} onChange={up("heightCm")} required /></label>
        <label><span className="text-caption font-bold text-text-2">{s.weightNow}</span><input className={field} inputMode="decimal" value={p.startWeightKg} onChange={up("startWeightKg")} required /></label>
        <label><span className="text-caption font-bold text-text-2">{s.weightGoal}</span><input className={field} inputMode="decimal" value={p.goalWeightKg} onChange={up("goalWeightKg")} required /></label>
        <label className="col-span-3"><span className="text-caption font-bold text-text-2">{s.activity}</span>
          <select className={field} value={p.activity} onChange={up("activity")}>
            <option value="light">{s.activityLevel.light}</option><option value="moderate">{s.activityLevel.moderate}</option><option value="active">{s.activityLevel.active}</option>
          </select></label>
      </div>
      <p className="mt-4 text-caption text-text-2">{s.excludesNote}</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {EXCLUDES.map((v) => (
          <button type="button" key={v} onClick={() => toggle("excludes", v)} aria-pressed={p.excludes.includes(v)}
            className={`press h-9 rounded-full border px-3.5 text-[15px] ${p.excludes.includes(v) ? "border-text bg-surface-2 font-semibold" : "border-control bg-surface"}`}>{s.excludes[v]}</button>
        ))}
      </div>
      <label className="mt-3 flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={p.soloExtras.includes("salmon")} onChange={() => toggle("soloExtras", "salmon")} />
        <span>{s.salmon}</span>
      </label>
      <label className="mt-2 block"><span className="text-caption font-bold text-text-2">{s.password}</span>
        <input className={field} type="password" autoComplete="new-password" value={p.password} onChange={up("password")} required minLength={4} /></label>
    </fieldset>
  );
}

export default function SetupPage() {
  const [a, setA] = useState<P>({ name: "", initial: "A", sex: "male", goal: "gain", birthYear: "", heightCm: "", startWeightKg: "", goalWeightKg: "", activity: "moderate", excludes: [], soloExtras: [], password: "" });
  const [b, setB] = useState<P>({ name: "", initial: "B", sex: "female", goal: "lose", birthYear: "", heightCm: "", startWeightKg: "", goalWeightKg: "", activity: "moderate", excludes: [], soloExtras: [], password: "" });
  const [meal, setMeal] = useState({ breakfast: "08:30", lunch: "12:30", dinner: "18:30" });
  const [shop, setShop] = useState<string>("6");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const s = useT(auth);

  useEffect(() => {
    api<{ needed: boolean }>("/api/setup").then((r) => { if (!r.needed) window.location.replace("/login"); }).catch(() => {});
  }, []);

  const toPerson = (p: P) => ({ ...p, name: p.name.trim(), initial: p.initial.trim(), birthYear: Number(p.birthYear), heightCm: Number(p.heightCm), startWeightKg: Number(p.startWeightKg), goalWeightKg: Number(p.goalWeightKg) });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await api("/api/setup", { body: { people: [toPerson(a), toPerson(b)], mealTimes: meal, shoppingDay: shop === "" ? null : Number(shop) } });
      window.location.replace("/");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="safe-top mx-auto max-w-[480px] px-5 pb-16 pt-10">
      <div className="flex items-center gap-3"><Flame size={40} state="lit" /><h1 className="text-[26px] font-black leading-8">{s.setupTitle}</h1></div>
      <p className="mt-2 font-bold text-text-2">{s.setupNote}</p>
      <form onSubmit={submit} className="mt-6 space-y-6">
        <PersonForm p={a} set={setA} color="him" />
        <PersonForm p={b} set={setB} color="her" />
        <fieldset className="tile p-4 pt-3">
          <legend className="px-1 font-black">{s.mealsAndShop}</legend>
          <div className="grid grid-cols-3 gap-3">
            {(["breakfast", "lunch", "dinner"] as const).map((k) => (
              <label key={k}><span className="text-caption font-bold text-text-2">{s.meal[k]}</span>
                <input type="time" className={`${field} px-2 text-center [&::-webkit-calendar-picker-indicator]:hidden`} value={meal[k]} onChange={(e) => setMeal({ ...meal, [k]: e.target.value })} /></label>
            ))}
            <label className="col-span-3"><span className="text-caption font-bold text-text-2">{s.shopDay}</span>
              <select className={field} value={shop} onChange={(e) => setShop(e.target.value)}>
                <option value="">{s.noFixedDay}</option>{s.weekdays.map((w, i) => <option key={i} value={i}>{w}</option>)}
              </select></label>
          </div>
        </fieldset>
        {err && <p className="text-caption text-danger" role="alert">{err}</p>}
        <Button variant="primary" size="lg" className="w-full" loading={busy}>{s.start}</Button>
      </form>
    </main>
  );
}
