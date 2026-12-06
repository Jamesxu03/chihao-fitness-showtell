"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Avatar, Button } from "@/components/ui";
import { Flame } from "@/components/streak/Flame";

type P = {
  name: string; initial: string; sex: "male" | "female"; goal: "gain" | "lose";
  birthYear: string; heightCm: string; startWeightKg: string; goalWeightKg: string;
  activity: "light" | "moderate" | "active"; excludes: string[]; soloExtras: string[]; password: string;
};

const EXCLUDES = [["seafood", "海鲜（含蚝油、鱼露）"], ["pork", "猪肉"], ["lamb", "羊肉"], ["venison", "鹿肉"]] as const;
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const field = "mt-1 h-12 w-full rounded-2xl border-2 border-line bg-surface-2 px-4 text-[16px] font-bold outline-none transition-colors focus:border-sky focus:bg-surface";

function PersonForm({ p, set, color }: { p: P; set: (p: P) => void; color: "him" | "her" }) {
  const up = (k: keyof P) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set({ ...p, [k]: e.target.value });
  const toggle = (k: "excludes" | "soloExtras", v: string) => set({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] });
  return (
    <fieldset className="tile p-4 pt-3" style={{ borderColor: `var(--${color})` }}>
      <legend className="flex items-center gap-2 px-1"><Avatar initial={p.initial || "?"} color={color} size={36} /><span className="font-black">{p.name || (color === "him" ? "第一个人" : "第二个人")}</span></legend>
      <div className="grid grid-cols-3 gap-3">
        <label className="col-span-2"><span className="text-caption font-bold text-text-2">名字</span><input className={field} value={p.name} onChange={up("name")} required /></label>
        <label><span className="text-caption font-bold text-text-2">首字母</span><input className={field} value={p.initial} maxLength={2} onChange={up("initial")} required /></label>
        <label><span className="text-caption font-bold text-text-2">性别</span>
          <select className={field} value={p.sex} onChange={up("sex")}><option value="male">男</option><option value="female">女</option></select></label>
        <label><span className="text-caption font-bold text-text-2">目标</span>
          <select className={field} value={p.goal} onChange={up("goal")}><option value="gain">增肌</option><option value="lose">减脂</option></select></label>
        <label><span className="text-caption font-bold text-text-2">出生年</span><input className={field} inputMode="numeric" value={p.birthYear} onChange={up("birthYear")} placeholder="1998" required /></label>
        <label><span className="text-caption font-bold text-text-2">身高 cm</span><input className={field} inputMode="decimal" value={p.heightCm} onChange={up("heightCm")} required /></label>
        <label><span className="text-caption font-bold text-text-2">现在 kg</span><input className={field} inputMode="decimal" value={p.startWeightKg} onChange={up("startWeightKg")} required /></label>
        <label><span className="text-caption font-bold text-text-2">目标 kg</span><input className={field} inputMode="decimal" value={p.goalWeightKg} onChange={up("goalWeightKg")} required /></label>
        <label className="col-span-3"><span className="text-caption font-bold text-text-2">平时活动量</span>
          <select className={field} value={p.activity} onChange={up("activity")}>
            <option value="light">偏少（每周练 1–2 次）</option><option value="moderate">中等（每周练 3–4 次）</option><option value="active">很多（每周练 5 次以上或天天走很多）</option>
          </select></label>
      </div>
      <p className="mt-4 text-caption text-text-2">不吃的（两人一起吃的菜都会避开）</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {EXCLUDES.map(([v, label]) => (
          <button type="button" key={v} onClick={() => toggle("excludes", v)} aria-pressed={p.excludes.includes(v)}
            style={{ ["--shade" as string]: p.excludes.includes(v) ? "var(--berry-shade)" : "var(--line)", ["--edge" as string]: "3px" }}
            className={`chunky h-9 rounded-full border-2 px-4 text-[15px] font-bold ${p.excludes.includes(v) ? "border-berry bg-berry text-white" : "border-line bg-surface"}`}>{label}</button>
        ))}
      </div>
      <label className="mt-3 flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={p.soloExtras.includes("salmon")} onChange={() => toggle("soloExtras", "salmon")} />
        <span>每周自己加几次三文鱼</span>
      </label>
      <label className="mt-2 block"><span className="text-caption font-bold text-text-2">密码（登录用，至少 4 位）</span>
        <input className={field} type="password" autoComplete="new-password" value={p.password} onChange={up("password")} required minLength={4} /></label>
    </fieldset>
  );
}

export default function SetupPage() {
  const [a, setA] = useState<P>({ name: "James", initial: "J", sex: "male", goal: "gain", birthYear: "", heightCm: "", startWeightKg: "", goalWeightKg: "", activity: "moderate", excludes: [], soloExtras: ["salmon"], password: "" });
  const [b, setB] = useState<P>({ name: "", initial: "Y", sex: "female", goal: "lose", birthYear: "", heightCm: "", startWeightKg: "", goalWeightKg: "", activity: "moderate", excludes: ["seafood", "pork", "lamb", "venison"], soloExtras: [], password: "" });
  const [meal, setMeal] = useState({ breakfast: "08:30", lunch: "12:30", dinner: "18:30" });
  const [shop, setShop] = useState<string>("6");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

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
      <div className="flex items-center gap-3"><Flame size={40} state="lit" /><h1 className="text-[26px] font-black leading-8">先填一下你们两个人</h1></div>
      <p className="mt-2 font-bold text-text-2">只用来算每天该吃多少。之后可以在设置里改。</p>
      <form onSubmit={submit} className="mt-6 space-y-6">
        <PersonForm p={a} set={setA} color="him" />
        <PersonForm p={b} set={setB} color="her" />
        <fieldset className="tile p-4 pt-3">
          <legend className="px-1 font-black">饭点和买菜</legend>
          <div className="grid grid-cols-3 gap-3">
            {(["breakfast", "lunch", "dinner"] as const).map((k) => (
              <label key={k}><span className="text-caption font-bold text-text-2">{{ breakfast: "早饭", lunch: "午饭", dinner: "晚饭" }[k]}</span>
                <input type="time" className={`${field} px-2 text-center [&::-webkit-calendar-picker-indicator]:hidden`} value={meal[k]} onChange={(e) => setMeal({ ...meal, [k]: e.target.value })} /></label>
            ))}
            <label className="col-span-3"><span className="text-caption font-bold text-text-2">一般哪天去 Waitrose</span>
              <select className={field} value={shop} onChange={(e) => setShop(e.target.value)}>
                <option value="">不固定</option>{WEEKDAYS.map((w, i) => <option key={i} value={i}>{w}</option>)}
              </select></label>
          </div>
        </fieldset>
        {err && <p className="text-caption text-danger" role="alert">{err}</p>}
        <Button variant="primary" size="lg" className="w-full" loading={busy}>开始用</Button>
      </form>
    </main>
  );
}
