import { json, withUser } from "@/lib/api";
import { aiAvailable, transcribe } from "@/lib/ai/gemini";

/** Voice fallback when the browser has no live speech recognition: audio → text via Gemini. */
export async function POST(req: Request) {
  return withUser(async () => {
    if (!aiAvailable()) return json({ error: "还没接上 Gemini，语音只能用打字代替" }, 503);
    const form = await req.formData();
    const file = form.get("audio");
    if (!(file instanceof File) || file.size === 0 || file.size > 8 * 1024 * 1024) return json({ error: "录音没收到" }, 400);
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const text = await transcribe({ data, mimeType: file.type || "audio/webm" });
    return json({ text });
  });
}
