"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Flame } from "@/components/streak/Flame";
import { Avatar, Button } from "@/components/ui";

type U = { id: number; name: string; initial: string; color: "him" | "her" };

export default function LoginPage() {
  const [users, setUsers] = useState<U[] | null>(null);
  const [pick, setPick] = useState<U | null>(null);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ users: U[] }>("/api/login").then((r) => {
      if (r.users.length === 0) window.location.replace("/setup");
      else setUsers(r.users);
    }).catch(() => setErr("连不上服务器"));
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
      <div className="flex items-center gap-3"><Flame size={40} state="lit" /><h1 className="text-[26px] font-black">是谁？</h1></div>
      <div className="mt-6 flex gap-3">
        {users?.map((u) => (
          <button key={u.id} onClick={() => { setPick(u); setErr(""); }} aria-pressed={pick?.id === u.id}
            style={{ ["--shade" as string]: pick?.id === u.id ? `var(--${u.color}-shade)` : "var(--line)" }}
            className={`chunky flex flex-1 flex-col items-center gap-2 rounded-[24px] border-2 p-5 ${pick?.id === u.id ? (u.color === "him" ? "border-him bg-him-soft" : "border-her bg-her-soft") : "border-line bg-surface"}`}>
            <Avatar initial={u.initial} color={u.color} size={56} />
            <span className="font-black">{u.name}</span>
          </button>
        ))}
        {!users && !err && <div className="skeleton h-32 flex-1 rounded-[28px]" />}
      </div>
      {pick && (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block">
            <span className="text-caption font-bold text-text-2">{pick.name} 的密码</span>
            <input type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)}
              className={`mt-1 h-12 w-full rounded-2xl border-2 bg-surface-2 px-4 text-[16px] font-bold outline-none focus:border-sky focus:bg-surface ${err ? "wiggle border-danger" : "border-line"}`} />
          </label>
          {err && <p className="text-caption text-danger" role="alert">{err}</p>}
          <Button variant="primary" size="md" className="w-full" loading={busy} disabled={!pw}>进去</Button>
        </form>
      )}
      {!pick && err && <p className="mt-4 text-caption text-danger">{err}</p>}
    </main>
  );
}
