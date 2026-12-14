"use client";
import { useEffect, useRef, useState } from "react";
import { api, shrinkImage } from "@/lib/client";
import { Spinner } from "../ui";
import { chat } from "@/lib/i18n/ui/chat";
import { useT } from "../I18n";

type SR = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};

function getSR(): (new () => SR) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type Outgoing = { text: string; photo?: Blob | null; source: "text" | "voice" | "photo" };

/** Idle / typing (mic becomes send) / recording (red dot, timer, live text, ✕ / ✓). */
export function InputBar({ onSend, disabled }: { onSend: (o: Outgoing) => void; disabled?: boolean }) {
  const s = useT(chat);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [rec, setRec] = useState<{ started: number; live: string; mode: "sr" | "media" } | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const srRef = useRef<SR | null>(null);
  const finalRef = useRef("");
  const mediaRef = useRef<{ rec: MediaRecorder; chunks: Blob[]; stream: MediaStream; cancel: boolean } | null>(null);

  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [rec]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "0px";
    ta.style.height = Math.min(120, ta.scrollHeight) + "px";
  }, [text]);

  function send() {
    const t = text.trim();
    if (!t && !photo) return;
    onSend({ text: t, photo: photo?.blob ?? null, source: photo ? "photo" : "text" });
    setText("");
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
  }

  async function pickPhoto(f: File | undefined) {
    if (!f) return;
    const blob = await shrinkImage(f);
    setPhoto({ blob, url: URL.createObjectURL(blob) });
  }

  async function startVoice() {
    setError("");
    const SRC = getSR();
    if (SRC) {
      const sr = new SRC();
      sr.lang = s.speechLang; sr.interimResults = true; sr.continuous = true;
      finalRef.current = "";
      sr.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalRef.current += r[0].transcript; else interim += r[0].transcript;
        }
        setRec((x) => (x ? { ...x, live: finalRef.current + interim } : x));
      };
      sr.onerror = (e) => { if (e.error !== "aborted" && e.error !== "no-speech") { setError(s.voiceMissed); } };
      sr.onend = () => {};
      try { sr.start(); srRef.current = sr; setRec({ started: Date.now(), live: "", mode: "sr" }); setNow(Date.now()); return; } catch { /* fall back */ }
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mediaRef.current = { rec: mr, chunks, stream, cancel: false };
      mr.onstop = async () => {
        const m = mediaRef.current!;
        m.stream.getTracks().forEach((t) => t.stop());
        mediaRef.current = null;
        if (m.cancel || !chunks.length) return;
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", new Blob(chunks, { type: mr.mimeType || "audio/webm" }), "voice");
          const r = await api<{ text: string }>("/api/transcribe", { form });
          if (r.text) onSend({ text: r.text, source: "voice" });
          else setError(s.sayAgain);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setTranscribing(false);
        }
      };
      mr.start();
      setRec({ started: Date.now(), live: "", mode: "media" });
      setNow(Date.now());
    } catch {
      setError(s.noMic);
    }
  }

  function stopVoice(keep: boolean) {
    if (!rec) return;
    if (rec.mode === "sr") {
      srRef.current?.stop();
      srRef.current = null;
      const t = (rec.live || finalRef.current).trim();
      if (keep && t) onSend({ text: t, source: "voice" });
    } else if (mediaRef.current) {
      mediaRef.current.cancel = !keep;
      mediaRef.current.rec.stop();
    }
    setRec(null);
  }

  const secs = rec ? Math.max(0, Math.floor((now - rec.started) / 1000)) : 0;
  const hasContent = text.trim().length > 0 || photo;

  return (
    <div className="safe-bottom px-3 pt-2">
      {error && <p className="px-2 pb-2 text-caption text-danger" role="alert">{error}</p>}
      {photo && (
        <div className="relative mb-2 ml-1 inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt={s.photoToSend} className="h-20 w-20 rounded-lg object-cover" />
          <button aria-label={s.dropPhoto} onClick={() => { URL.revokeObjectURL(photo.url); setPhoto(null); }} className="press absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-[13px] text-white">✕</button>
        </div>
      )}
      {rec ? (
        <div className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface-2 px-3 py-2">
          <button aria-label={s.cancel} onClick={() => stopVoice(false)} className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-2">✕</button>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-caption text-text-2"><span className="dot h-2 w-2 rounded-full bg-danger" />{s.listening} <span className="num">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span></p>
            <p className="truncate">{rec.live || (rec.mode === "media" ? s.tapWhenDone : " ")}</p>
          </div>
          <button aria-label={s.done} onClick={() => stopVoice(true)} className="btn-primary press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">✓</button>
        </div>
      ) : (
        <div className="flex items-end gap-2 rounded-2xl border border-control bg-surface px-2 py-1.5">
          <button aria-label={s.photoLog} onClick={() => fileRef.current?.click()} disabled={disabled} className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.3-2h6l1.3 2h1.2A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" /><circle cx="12" cy="12.5" r="3.5" /></svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <textarea
            ref={taRef} rows={1} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
            placeholder={photo ? s.placeholderPhoto : s.placeholder}
            className="max-h-[120px] min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-6 outline-none placeholder:text-text-2"
            aria-label={s.message}
          />
          {transcribing ? (
            <span className="flex h-11 w-11 items-center justify-center text-text-2"><Spinner /></span>
          ) : hasContent ? (
            <button aria-label={s.send} onClick={send} disabled={disabled} className="btn-primary press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M6 11l6-6 6 6" /></svg>
            </button>
          ) : (
            <button aria-label={s.speak} onClick={startVoice} disabled={disabled} className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
