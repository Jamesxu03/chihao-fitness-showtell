"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Flame } from "@/components/streak/Flame";
import { Avatar, Button } from "@/components/ui";
import { useT } from "@/components/I18n";
import { auth } from "@/lib/i18n/ui/auth";

type U = { id: number; name: string; initial: string; color: "him" | "her" };

export default function LoginPage() {
  const s = useT(auth);
  const [users, setUsers] = useState<U[] | null>(null);
  const [pick, setPick] = useState<U | null>(null);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ users: U[] }>("/api/login").then((r) => {
      if (r.users.length === 0) window.location.replace("/setup");
      else setUsers(r.users);
    }).catch(() => setErr(s.noServer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pick) return;
    setBusy(true); setErr("");
    try {
      await api("/api/login", { body: { userId: pick.id, password: pw } });
      window.location.replace("/");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="safe-top mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-16">
      <div className="flex items-center gap-3"><Flame size={40} state="lit" /><h1 className="text-[26px] font-black">{s.who}</h1></div>
      <div className="mt-6 flex gap-3">
        {users?.map((u) => (
          <button key={u.id} onClick={() => { setPick(u); setErr(""); }} aria-pressed={pick?.id === u.id}
            className={`press flex flex-1 flex-col items-center gap-2 rounded-xl border p-5 ${pick?.id === u.id ? (u.color === "him" ? "border-him bg-him-soft" : "border-her bg-her-soft") : "border-line bg-surface"}`}>
            <Avatar initial={u.initial} color={u.color} size={56} />
            <span className="font-black">{u.name}</span>
          </button>
        ))}
        {!users && !err && <div className="skeleton h-32 flex-1 rounded-xl" />}
      </div>
      {pick && (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block">
            <span className="text-caption font-bold text-text-2">{s.passwordOf(pick.name)}</span>
            <input type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)}
              className={`mt-1 h-12 w-full rounded-lg border bg-surface px-4 text-[16px] outline-none focus:border-primary focus:ring-1 focus:ring-primary ${err ? "wiggle border-danger" : "border-control"}`} />
          </label>
          {err && <p className="text-caption text-danger" role="alert">{err}</p>}
          <Button variant="primary" size="md" className="w-full" loading={busy} disabled={!pw}>{s.enter}</Button>
        </form>
      )}
      {!pick && err && <p className="mt-4 text-caption text-danger">{err}</p>}
    </main>
  );
}
