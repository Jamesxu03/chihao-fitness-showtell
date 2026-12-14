"use client";
import type { Card, ChatMessage } from "./agent/cards";
import { t } from "./i18n";
import { common } from "./i18n/ui/common";

export type { Card, ChatMessage };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** fetch for our API: JSON in/out, sends you to /login when signed out. */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
    headers: opts.form ? undefined : opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined),
    signal: opts.signal,
    cache: "no-store",
  });
  if (res.status === 401 && !path.startsWith("/api/login")) {
    // Session gone: a full reload to the login page drops all client state on purpose.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
    throw new ApiError(401, "not signed in");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? t(common, pageLang()).error);
  return data as T;
}

/** The page's language, as LangProvider set it on <html lang>. */
const pageLang = () => (typeof document !== "undefined" && document.documentElement.lang.startsWith("zh") ? "zh" : "en");

export async function runAction(messageId: number, action: Record<string, unknown> & { type: string }) {
  return api<{ card: Card; added: ChatMessage[] }>("/api/actions", { body: { messageId, action } });
}

/** Shrink a photo on the phone before upload (max 1280px, JPEG). */
export async function shrinkImage(file: File, max = 1280, quality = 0.82): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", quality));
  } catch {
    return file;
  }
}

export const fmt = (n: number) => Math.round(n).toLocaleString("en-GB");

export function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function enablePush(publicKey: string): Promise<"ok" | "denied" | "unsupported"> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "denied";
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) }));
  await api("/api/push/subscribe", { body: { subscription: sub.toJSON() } });
  return "ok";
}
