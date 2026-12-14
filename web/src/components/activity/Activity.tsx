"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Activity as ActivityData, ActivityRow } from "@/lib/activity";
import { Avatar, Button, useToast } from "../ui";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { trust as T } from "@/lib/i18n/ui/trust";
import { common } from "@/lib/i18n/ui/common";
import { Src } from "../trust/Src";
import { WhySheet } from "../trust/Why";
import { ProposalBox, type Decision } from "../trust/Proposal";

/** The activity log page: loads its data, then renders ActivityView. */
export function Activity() {
  const lang = useLang();
  const [d, setD] = useState<ActivityData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => api<ActivityData>("/api/activity").then((x) => { setD(x); setErr(false); }).catch(() => setErr(true));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  if (err && !d) return <main className="px-5 pt-16 text-center text-text-2">{t(T, lang).noServer}</main>;
  if (!d) {
    return (
      <main className="mx-auto w-full max-w-[1120px] space-y-4 px-5 pt-6 lg:px-8">
        <div className="skeleton h-8 w-48" /><div className="skeleton h-20 w-full" /><div className="skeleton h-20 w-full" /><div className="skeleton h-20 w-full" />
      </main>
    );
  }
  return <ActivityView d={d} onData={setD} />;
}

/** Who or what did it: a person's avatar, or a grey mark for a fixed rule or the model. */
function ActorMark({ a }: { a: ActivityRow["actor"] }) {
  if (a.kind === "person" && a.initial && a.color) return <Avatar initial={a.initial} color={a.color} size={28} />;
  return (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-control bg-surface-2 text-[12px] font-semibold text-text-2">
      {a.kind === "model" ? "M" : "R"}
    </span>
  );
}

function Row({ r, busy, undo, why }: { r: ActivityRow; busy: boolean; undo: () => void; why: (id: number) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  return (
    <li className={`flex gap-3 py-3 ${r.undone ? "opacity-70" : ""}`}>
      <ActorMark a={r.actor} />
      <div className="min-w-0 flex-1">
        <p className="num text-caption text-text-2">
          <time dateTime={r.at}>{r.when}</time> · {r.actor.kind === "person" ? r.actor.name : s.actorKind[r.actor.kind]} · {r.object}
        </p>
        <p className={r.undone ? "line-through decoration-text-2/60" : ""}>{r.text}</p>
        {r.change && <p className="num text-caption text-text-2">{r.change}</p>}
        {r.est && <Src e={r.est} />}
        {r.mealId != null && (
          <button type="button" onClick={() => why(r.mealId!)} className="press h-11 rounded-lg pr-3 text-left text-caption font-semibold text-primary">{s.openMeal}</button>
        )}
      </div>
      <div className="shrink-0 self-start">
        {r.reversible && !r.undone ? (
          <Button variant="ghost" onClick={undo} loading={busy}>{s.undo}</Button>
        ) : r.undone ? (
          <span className="inline-flex h-11 items-center text-caption font-bold text-text-2">{s.undoneLabel}</span>
        ) : null}
      </div>
    </li>
  );
}

/** The loaded page, from data alone. `onData` receives the new data after an undo or a decision. */
export function ActivityView({ d, onData }: { d: ActivityData; onData?: (d: ActivityData) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const toast = useToast();
  const failed = t(common, lang).failed;
  const [busy, setBusy] = useState<number | null>(null);
  const [deciding, setDeciding] = useState<{ id: number; x: Decision } | null>(null);
  const [why, setWhy] = useState<number | null>(null);
  const reload = () => api<ActivityData>("/api/activity").then((x) => onData?.(x)).catch(() => {});

  const undo = async (id: number) => {
    setBusy(id);
    try {
      onData?.(await api<ActivityData>("/api/activity/undo", { body: { eventId: id } }));
      toast({ text: s.undoneToast });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setBusy(null);
    }
  };
  const decide = async (id: number, x: Decision) => {
    setDeciding({ id, x });
    try {
      await api(`/api/proposals/${id}`, { body: { do: x } });
      await reload();
      toast({ text: x === "apply" ? s.appliedToast : s.dismissed });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setDeciding(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 pb-12 pt-3 lg:px-8">
      <h1 className="text-[26px] font-bold leading-8 lg:text-[30px] lg:leading-9">{s.title}</h1>
      <p className="mt-1 max-w-[640px] text-caption text-text-2">{s.sub}</p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {d.proposals.length > 0 && (
          <section aria-labelledby="activity-waiting" className="lg:sticky lg:top-[72px] lg:order-2">
            <h2 id="activity-waiting" className="text-caption font-bold uppercase tracking-wide text-text-2">{s.waiting}</h2>
            <p className="mt-1 text-caption text-text-2">{s.waitingNote}</p>
            <ul className="mt-3 space-y-3">
              {d.proposals.map((p, i) => (
                <li key={p.id} className="tile p-4">
                  <ProposalBox v={p} busy={deciding?.id === p.id ? deciding.x : null} onDo={(x) => decide(p.id, x)} primary={i === 0} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="activity-log" className="lg:order-1">
          <h2 id="activity-log" className="text-caption font-bold uppercase tracking-wide text-text-2">{s.log}</h2>
          {d.rows.length ? (
            <ol className="mt-1 divide-y divide-line">
              {d.rows.map((r) => <Row key={r.id} r={r} busy={busy === r.id} undo={() => undo(r.id)} why={setWhy} />)}
            </ol>
          ) : <p className="mt-3 text-text-2">{s.empty}</p>}
          <p className="mt-3 text-caption text-text-2">{s.rangeNote}</p>
        </section>
      </div>
      <WhySheet id={why} onClose={() => setWhy(null)} onChanged={reload} />
    </main>
  );
}
