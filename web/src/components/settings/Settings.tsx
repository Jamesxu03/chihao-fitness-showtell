"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, enablePush } from "@/lib/client";
import { Avatar, Button, Check, useToast } from "../ui";
import { LangSwitch, useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { excludeLabel, mealLabel } from "@/lib/i18n/words";
import { settings as S } from "@/lib/i18n/ui/settings";

export type SettingsData = {
  me: {
    userId: number; initial: string; color: "him" | "her"; goal: "gain" | "lose"; name: string; heightCm: number;
    goalWeightKg: number; activity: string; excludes: string[]; soloExtras: string[];
    settings: { mealTimes: { breakfast: string; lunch: string; dinner: string }; shoppingDay: number | null; ingestToken: string };
  };
  partner: { initial: string; name: string } | null;
  ai: boolean;
  push: { configured: boolean; publicKey: string | null; subscribed: boolean };
  whoop: { configured: boolean; connected: boolean };
  demo: object | null;
};

const field = "mt-1 h-12 w-full rounded-xl border border-control bg-surface px-4 text-[16px] outline-none focus:border-2 focus:border-primary";
const EXCLUDES = ["seafood", "pork", "lamb", "venison"] as const;
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-6 scroll-mt-20">
      <h2 className="mb-2 text-caption text-text-2">{title}</h2>
      <div className="rounded-xl border border-line p-4">{children}</div>
    </section>
  );
}

/** Change password: needs the current one; signs out other devices. */
function PasswordForm() {
  const s = t(S, useLang());
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toast = useToast();
  async function change(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 6) return setErr(s.pwShort);
    setBusy(true); setErr("");
    try {
      await api("/api/me", { method: "PATCH", body: { currentPassword: cur, password: next } });
      setCur(""); setNext("");
      toast({ text: s.pwChanged });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={change} className="space-y-3">
      <label className="block"><span className="text-caption text-text-2">{s.pwCurrent}</span>
        <input className={field} type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></label>
      <label className="block"><span className="text-caption text-text-2">{s.pwNew}</span>
        <input className={field} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={6} /></label>
      {err && <p className="text-caption text-danger" role="alert">{err}</p>}
      <Button type="submit" loading={busy}>{s.pwChange}</Button>
    </form>
  );
}

/** Loads the settings; each reload starts the form again from the saved values. */
export function Settings() {
  const [d, setD] = useState<SettingsData | null>(null);
  const [v, setV] = useState(0);
  const toast = useToast();
  const s = t(S, useLang());
  const load = () => api<SettingsData>("/api/me").then((r) => { setD(r); setV((x) => x + 1); });
  useEffect(() => {
    load();
    const q = new URLSearchParams(window.location.search).get("whoop");
    if (q) setTimeout(() => toast({ text: q === "ok" ? s.whoopOk : s.whoopFailed }), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!d) return <main className="px-5 pt-6"><div className="skeleton h-40 w-full rounded-xl" /></main>;
  return <SettingsView key={v} d={d} reload={load} />;
}

/** The loaded settings, from data alone. */
export function SettingsView({ d, reload = async () => {} }: { d: SettingsData; reload?: () => Promise<unknown> }) {
  const lang = useLang();
  const s = t(S, lang);
  const [form, setForm] = useState(() => ({
    name: d.me.name, goalWeightKg: String(d.me.goalWeightKg), heightCm: String(d.me.heightCm), activity: d.me.activity, goal: d.me.goal as string,
    excludes: d.me.excludes, salmon: d.me.soloExtras.includes("salmon"), meal: d.me.settings.mealTimes,
    shop: d.me.settings.shoppingDay == null ? "" : String(d.me.settings.shoppingDay),
  }));
  const [saving, setSaving] = useState(false);
  const [pushState, setPushState] = useState("");
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));
  const toast = useToast();

  async function save() {
    setSaving(true);
    try {
      await api("/api/me", {
        method: "PATCH",
        body: {
          name: form.name, goalWeightKg: Number(form.goalWeightKg), heightCm: Number(form.heightCm), activity: form.activity, goal: form.goal,
          excludes: form.excludes, soloExtras: form.salmon ? ["salmon"] : [], mealTimes: form.meal, shoppingDay: form.shop === "" ? null : Number(form.shop),
        },
      });
      toast({ text: s.saved });
      await reload();
    } catch (e) {
      toast({ text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function push() {
    if (!d.push.publicKey) return;
    const r = await enablePush(d.push.publicKey);
    setPushState(r === "ok" ? "" : r === "denied" ? s.pushDenied : s.homeScreen);
    if (r === "ok") reload();
  }

  const ingestUrl = `${origin}/api/ingest/health`;
  const copy = (x: string) => navigator.clipboard?.writeText(x).then(() => toast({ text: s.copied }));
  const code = "rounded bg-surface-2 px-1";

  return (
    <main className="px-5 pb-16 pt-4">
      <div className="flex items-center gap-3">
        <Link href="/today" className="press -ml-2 flex h-11 w-11 items-center justify-center text-title" aria-label={s.back}>‹</Link>
        <Avatar initial={d.me.initial} color={d.me.color} size={36} />
        <h1 className="text-title font-bold">{s.title(d.me.name)}</h1>
      </div>

      <Section title={s.language}>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span>{s.languageNow}</span>
          <LangSwitch className="text-primary" />
        </div>
      </Section>

      <Section title={s.profile}>
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2"><span className="text-caption text-text-2">{s.name}</span><input className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label><span className="text-caption text-text-2">{s.goal}</span>
            <select className={field} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}><option value="gain">{s.gain}</option><option value="lose">{s.lose}</option></select></label>
          <label><span className="text-caption text-text-2">{s.goalWeight}</span><input className={field} inputMode="decimal" value={form.goalWeightKg} onChange={(e) => setForm({ ...form, goalWeightKg: e.target.value })} /></label>
          <label><span className="text-caption text-text-2">{s.height}</span><input className={field} inputMode="decimal" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} /></label>
          <label><span className="text-caption text-text-2">{s.activity}</span>
            <select className={field} value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })}><option value="light">{s.light}</option><option value="moderate">{s.moderate}</option><option value="active">{s.active}</option></select></label>
        </div>
        <p className="mt-4 text-caption text-text-2">{s.excludes}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {EXCLUDES.map((v) => {
            const on = form.excludes.includes(v);
            return <button key={v} type="button" aria-pressed={on} onClick={() => setForm({ ...form, excludes: on ? form.excludes.filter((x) => x !== v) : [...form.excludes, v] })}
              className={`press h-9 rounded-full border px-3.5 text-[15px] ${on ? "border-text bg-surface-2 font-semibold" : "border-control"}`}>{cap(excludeLabel(v, lang))}</button>;
          })}
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={form.salmon} onChange={(e) => setForm({ ...form, salmon: e.target.checked })} />
          <span>{s.salmon}</span>
        </label>
      </Section>

      <Section title={s.times}>
        <div className="grid grid-cols-3 gap-3">
          {(["breakfast", "lunch", "dinner"] as const).map((k) => (
            <label key={k}><span className="text-caption text-text-2">{mealLabel(k, lang)}</span>
              <input type="time" className={`${field} px-2 text-center [&::-webkit-calendar-picker-indicator]:hidden`} value={form.meal[k]} onChange={(e) => setForm({ ...form, meal: { ...form.meal, [k]: e.target.value } })} /></label>
          ))}
          <label className="col-span-3"><span className="text-caption text-text-2">{s.shopDay}</span>
            <select className={field} value={form.shop} onChange={(e) => setForm({ ...form, shop: e.target.value })}>
              <option value="">{s.notFixed}</option>{s.weekdays.map((w, i) => <option key={i} value={i}>{w}</option>)}
            </select></label>
        </div>
      </Section>
      <div className="mt-4"><Button variant="primary" size="md" className="w-full" onClick={save} loading={saving}>{s.save}</Button></div>

      {d.demo ? (
        // A reviewer has nothing to set up: no keys, tokens, passwords or sign-out in the demo.
        <Section title={s.other}><p className="text-text-2">{s.demoNote}</p></Section>
      ) : (<>
      <Section title={s.notifications}>
        {!d.push.configured ? (
          <p className="text-text-2">{s.noPushKeys[0]}<code className={code}>npx web-push generate-vapid-keys</code>{s.noPushKeys[1]}</p>
        ) : d.push.subscribed ? (
          <p className="flex items-center gap-1.5"><Check className="text-success" />{s.pushOn}</p>
        ) : (
          <>
            <p>{s.pushWhat}</p>
            <div className="mt-3"><Button onClick={push}>{s.turnOnPush}</Button></div>
            {pushState && <p className="mt-2 text-caption text-danger">{pushState}</p>}
          </>
        )}
      </Section>

      <Section title="WHOOP">
        {!d.whoop.configured ? (
          <p className="text-text-2">{s.whoopSetup}</p>
        ) : d.whoop.connected ? (
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5"><Check className="text-success" />{s.whoopOn}</p>
            <Button onClick={async () => { const r = await api<{ days: number }>("/api/whoop/sync", { body: {} }); toast({ text: s.synced(r.days) }); }}>{s.syncNow}</Button>
          </div>
        ) : (
          <a href="/api/whoop/connect" className="press inline-flex h-11 items-center rounded-lg border border-control px-4 font-semibold">{s.connectWhoop}</a>
        )}
      </Section>

      <Section title={s.health} id="health">
        <ol className="list-decimal space-y-2 pl-5">
          <li>{s.step1}</li>
          <li>{s.step2}</li>
          <li>{s.step3[0]}<code className={code}>{s.step3[1]}</code>{s.step3[2]}<code className={code}>{s.step3[3]}</code>{s.step3[4]}</li>
          <li>{s.step4}</li>
        </ol>
        <div className="mt-3 space-y-2">
          <button onClick={() => copy(ingestUrl)} className="press flex w-full items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-left">
            <span className="min-w-0 truncate text-caption">{ingestUrl}</span><span className="ml-3 shrink-0 text-caption">{s.copy}</span>
          </button>
          <button onClick={() => copy(d.me.settings.ingestToken)} className="press flex w-full items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-left">
            <span className="text-caption">{s.token}{d.me.settings.ingestToken.slice(0, 4)}••••••</span><span className="ml-3 shrink-0 text-caption">{s.copy}</span>
          </button>
          <button className="press text-caption text-text-2 underline" onClick={async () => { await api("/api/me", { method: "PATCH", body: { resetIngestToken: true } }); await reload(); toast({ text: s.newTokenDone }); }}>{s.newToken}</button>
        </div>
      </Section>

      <Section title={s.password}>
        <PasswordForm />
      </Section>

      <Section title={s.other}>
        <p className="text-text-2">{d.ai ? s.aiOn : s.aiOff}</p>
        <div className="mt-3"><Button onClick={async () => { await api("/api/logout", { body: {} }); window.location.replace("/login"); }}>{s.signOut}</Button></div>
      </Section>
      </>)}
    </main>
  );
}
