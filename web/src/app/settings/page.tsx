"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, enablePush } from "@/lib/client";
import { Avatar, Button, Check, ToastProvider, useToast } from "@/components/ui";

type Me = {
  me: {
    userId: number; initial: string; color: "him" | "her"; goal: "gain" | "lose"; name: string; heightCm: number;
    goalWeightKg: number; activity: string; excludes: string[]; soloExtras: string[];
    settings: { mealTimes: { breakfast: string; lunch: string; dinner: string }; shoppingDay: number | null; ingestToken: string };
  };
  partner: { initial: string; name: string } | null;
  ai: boolean;
  push: { configured: boolean; publicKey: string | null; subscribed: boolean };
  whoop: { configured: boolean; connected: boolean };
};

const field = "mt-1 h-12 w-full rounded-xl border border-control bg-surface px-4 text-[16px] outline-none focus:border-2 focus:border-primary";
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const EXCLUDES = [["seafood", "海鲜"], ["pork", "猪肉"], ["lamb", "羊肉"], ["venison", "鹿肉"]] as const;

function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-6 scroll-mt-20">
      <h2 className="mb-2 text-caption text-text-2">{title}</h2>
      <div className="rounded-[28px] border border-line p-4">{children}</div>
    </section>
  );
}

/** Change password: needs the current one; signs out other devices. */
function PasswordForm() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toast = useToast();
  async function change(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 6) return setErr("新密码至少 6 位");
    setBusy(true); setErr("");
    try {
      await api("/api/me", { method: "PATCH", body: { currentPassword: cur, password: next } });
      setCur(""); setNext("");
      toast({ text: "✓ 密码改好了，其他设备要重新登录" });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={change} className="space-y-3">
      <label className="block"><span className="text-caption text-text-2">现在的密码</span>
        <input className={field} type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></label>
      <label className="block"><span className="text-caption text-text-2">新密码（至少 6 位，别用生日）</span>
        <input className={field} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={6} /></label>
      {err && <p className="text-caption text-danger" role="alert">{err}</p>}
      <Button type="submit" loading={busy}>改密码</Button>
    </form>
  );
}

function SettingsInner() {
  const [d, setD] = useState<Me | null>(null);
  const [form, setForm] = useState<{ name: string; goalWeightKg: string; heightCm: string; activity: string; goal: string; excludes: string[]; salmon: boolean; meal: Me["me"]["settings"]["mealTimes"]; shop: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushState, setPushState] = useState("");
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));
  const toast = useToast();

  const load = () => api<Me>("/api/me").then((r) => {
    setD(r);
    setForm({
      name: r.me.name, goalWeightKg: String(r.me.goalWeightKg), heightCm: String(r.me.heightCm), activity: r.me.activity, goal: r.me.goal,
      excludes: r.me.excludes, salmon: r.me.soloExtras.includes("salmon"), meal: r.me.settings.mealTimes,
      shop: r.me.settings.shoppingDay == null ? "" : String(r.me.settings.shoppingDay),
    });
  });
  useEffect(() => {
    load();
    const q = new URLSearchParams(window.location.search).get("whoop");
    if (q) setTimeout(() => toast({ text: q === "ok" ? "WHOOP 连上了" : "WHOOP 没连上，再试一次" }), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!d || !form) return <main className="px-5 pt-6"><div className="skeleton h-40 w-full rounded-[28px]" /></main>;

  async function save() {
    setSaving(true);
    try {
      await api("/api/me", {
        method: "PATCH",
        body: {
          name: form!.name, goalWeightKg: Number(form!.goalWeightKg), heightCm: Number(form!.heightCm), activity: form!.activity, goal: form!.goal,
          excludes: form!.excludes, soloExtras: form!.salmon ? ["salmon"] : [], mealTimes: form!.meal, shoppingDay: form!.shop === "" ? null : Number(form!.shop),
        },
      });
      toast({ text: "✓ 保存了" });
      await load();
    } catch (e) {
      toast({ text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function push() {
    if (!d!.push.publicKey) return;
    const r = await enablePush(d!.push.publicKey);
    setPushState(r === "ok" ? "" : r === "denied" ? "通知被拒绝了，可以在 iPhone 设置里打开。" : "先在 Safari 里点「分享 → 添加到主屏幕」，再从主屏幕打开这个 app。");
    if (r === "ok") load();
  }

  const ingestUrl = `${origin}/api/ingest/health`;
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast({ text: "✓ 复制了" }));

  return (
    <main className="px-5 pb-16 pt-4">
      <div className="flex items-center gap-3">
        <Link href="/today" className="press -ml-2 flex h-11 w-11 items-center justify-center text-title" aria-label="返回">‹</Link>
        <Avatar initial={d.me.initial} color={d.me.color} size={36} />
        <h1 className="text-title font-bold">{d.me.name} 的设置</h1>
      </div>

      <Section title="自己">
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2"><span className="text-caption text-text-2">名字</span><input className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label><span className="text-caption text-text-2">目标</span>
            <select className={field} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}><option value="gain">增肌</option><option value="lose">减脂</option></select></label>
          <label><span className="text-caption text-text-2">目标体重 kg</span><input className={field} inputMode="decimal" value={form.goalWeightKg} onChange={(e) => setForm({ ...form, goalWeightKg: e.target.value })} /></label>
          <label><span className="text-caption text-text-2">身高 cm</span><input className={field} inputMode="decimal" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} /></label>
          <label><span className="text-caption text-text-2">活动量</span>
            <select className={field} value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })}><option value="light">偏少</option><option value="moderate">中等</option><option value="active">很多</option></select></label>
        </div>
        <p className="mt-4 text-caption text-text-2">不吃的</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {EXCLUDES.map(([v, label]) => {
            const on = form.excludes.includes(v);
            return <button key={v} type="button" aria-pressed={on} onClick={() => setForm({ ...form, excludes: on ? form.excludes.filter((x) => x !== v) : [...form.excludes, v] })}
              className={`press h-9 rounded-full px-4 text-[15px] ${on ? "bg-primary text-on-primary" : "bg-surface-2"}`}>{label}</button>;
          })}
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={form.salmon} onChange={(e) => setForm({ ...form, salmon: e.target.checked })} />
          <span>每周自己加几次三文鱼</span>
        </label>
      </Section>

      <Section title="饭点和买菜（提醒按这个时间）">
        <div className="grid grid-cols-3 gap-3">
          {(["breakfast", "lunch", "dinner"] as const).map((k) => (
            <label key={k}><span className="text-caption text-text-2">{{ breakfast: "早饭", lunch: "午饭", dinner: "晚饭" }[k]}</span>
              <input type="time" className={`${field} px-2 text-center [&::-webkit-calendar-picker-indicator]:hidden`} value={form.meal[k]} onChange={(e) => setForm({ ...form, meal: { ...form.meal, [k]: e.target.value } })} /></label>
          ))}
          <label className="col-span-3"><span className="text-caption text-text-2">去 Waitrose 的日子（两个人共用）</span>
            <select className={field} value={form.shop} onChange={(e) => setForm({ ...form, shop: e.target.value })}>
              <option value="">不固定</option>{WEEKDAYS.map((w, i) => <option key={i} value={i}>{w}</option>)}
            </select></label>
        </div>
      </Section>
      <div className="mt-4"><Button variant="primary" size="md" className="w-full" onClick={save} loading={saving}>保存</Button></div>

      <Section title="通知">
        {!d.push.configured ? (
          <p className="text-text-2">服务器还没有推送密钥。在电脑上运行 <code className="rounded bg-surface-2 px-1">npx web-push generate-vapid-keys</code>，把两行填进 .env.local（见 README）。在这之前，提醒只出现在聊天里。</p>
        ) : d.push.subscribed ? (
          <p className="flex items-center gap-1.5"><Check className="text-success" />这台手机会收到提醒。晚上 10 点以后不打扰。</p>
        ) : (
          <>
            <p>饭点、去 Waitrose 前 3 天和购物当天各提醒一次。</p>
            <div className="mt-3"><Button onClick={push}>打开通知</Button></div>
            {pushState && <p className="mt-2 text-caption text-danger">{pushState}</p>}
          </>
        )}
      </Section>

      <Section title="WHOOP">
        {!d.whoop.configured ? (
          <p className="text-text-2">需要在 developer.whoop.com 建一个应用，把 Client ID 和 Secret 填进 .env.local（见 README）。</p>
        ) : d.whoop.connected ? (
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5"><Check className="text-success" />连上了，每天早上自动同步恢复分数。</p>
            <Button onClick={async () => { const r = await api<{ days: number }>("/api/whoop/sync", { body: {} }); toast({ text: `同步了 ${r.days} 天` }); }}>现在同步</Button>
          </div>
        ) : (
          <a href="/api/whoop/connect" className="press inline-flex h-11 items-center rounded-xl bg-surface-2 px-5 font-medium">连接 WHOOP</a>
        )}
      </Section>

      <Section title="Garmin 和小米秤（通过 iPhone 健康）" id="health">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Garmin Connect 和小米运动健康里，打开「同步到 Apple 健康」。</li>
          <li>iPhone「快捷指令」新建一个快捷指令：查找健康样本「心率变异性」「静息心率」「睡眠分析」「步数」「体重」各取最近一条。</li>
          <li>加一步「获取 URL 内容」：方法 POST，地址填下面这个，请求头加 <code className="rounded bg-surface-2 px-1">Authorization: Bearer 你的令牌</code>，请求体选 JSON，字段 <code className="rounded bg-surface-2 px-1">hrv、rhr、sleepHours、steps、weightKg</code>。</li>
          <li>「自动化」里设成每天早上 8 点自动运行。</li>
        </ol>
        <div className="mt-3 space-y-2">
          <button onClick={() => copy(ingestUrl)} className="press flex w-full items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-left">
            <span className="min-w-0 truncate text-caption">{ingestUrl}</span><span className="ml-3 shrink-0 text-caption">复制</span>
          </button>
          <button onClick={() => copy(d.me.settings.ingestToken)} className="press flex w-full items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-left">
            <span className="text-caption">令牌：{d.me.settings.ingestToken.slice(0, 4)}••••••</span><span className="ml-3 shrink-0 text-caption">复制</span>
          </button>
          <button className="press text-caption text-text-2 underline" onClick={async () => { await api("/api/me", { method: "PATCH", body: { resetIngestToken: true } }); await load(); toast({ text: "换了新令牌，快捷指令里也要改" }); }}>换一个新令牌</button>
        </div>
      </Section>

      <Section title="密码">
        <PasswordForm />
      </Section>

      <Section title="其他">
        <p className="text-text-2">{d.ai ? "Gemini 已接上：照片、语音和随便说的话都能看懂。" : "Gemini 还没接上（.env.local 里没有 GEMINI_API_KEY）：照片识别和语音转文字用不了，打字记录可以用。"}</p>
        <div className="mt-3"><Button onClick={async () => { await api("/api/logout", { body: {} }); window.location.replace("/login"); }}>退出登录</Button></div>
      </Section>
    </main>
  );
}

export default function SettingsPage() {
  return (
    <ToastProvider>
      <div className="safe-top mx-auto min-h-dvh max-w-[480px]"><SettingsInner /></div>
    </ToastProvider>
  );
}
