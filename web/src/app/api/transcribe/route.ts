import { json, withUser } from "@/lib/api";
import { transcribe } from "@/lib/ai/gemini";
import { limitNote, takeModelCall } from "@/lib/ai/budget";
import { t } from "@/lib/i18n";
import { apiText } from "@/lib/i18n/api";
import { getLang } from "@/lib/i18n/server";

/** Voice fallback when the browser has no live speech recognition: audio → text via Gemini. */
export async function POST(req: Request) {
  return withUser(async () => {
    const lang = await getLang();
    const w = t(apiText, lang);
    const form = await req.formData();
    const file = form.get("audio");
    if (!(file instanceof File) || file.size === 0 || file.size > 8 * 1024 * 1024) return json({ error: w.noAudio }, 400);
    const gate = await takeModelCall();
    if (!gate.ok) return json({ error: gate.reason === "limit" ? `${limitNote(lang)} ${w.voiceLimit}` : w.voiceNoKey }, 503);
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const text = await transcribe({ data, mimeType: file.type || "audio/webm" }, lang);
    return json({ text });
  });
}
