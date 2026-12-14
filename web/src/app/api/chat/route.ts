import { json, toChat, withUser } from "@/lib/api";
import { handleMessage } from "@/lib/agent";
import { savePhoto } from "@/lib/agent/common";
import { t } from "@/lib/i18n";
import { apiText } from "@/lib/i18n/api";
import { getLang } from "@/lib/i18n/server";

const MAX_PHOTO = 6 * 1024 * 1024;

/** One message: JSON {text, source} or multipart with a "photo" file and optional "text". */
export async function POST(req: Request) {
  return withUser(async (me) => {
    let text = "";
    let source: "text" | "voice" | "photo" = "text";
    let photo: { id: string; data: string; mimeType: string } | null = null;
    const type = req.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) {
      const form = await req.formData();
      text = String(form.get("text") ?? "");
      const file = form.get("photo");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_PHOTO || !file.type.startsWith("image/")) return json({ error: t(apiText, await getLang()).badPhoto }, 400);
        const buf = Buffer.from(await file.arrayBuffer());
        const id = await savePhoto(me.id, buf, file.type);
        photo = { id, data: buf.toString("base64"), mimeType: file.type };
        source = "photo";
      }
    } else {
      const b = await req.json();
      text = String(b.text ?? "");
      source = b.source === "voice" ? "voice" : "text";
    }
    text = text.slice(0, 1000);
    if (!text.trim() && !photo) return json({ error: "empty" }, 400);
    const r = await handleMessage(me, { text, photo, source });
    return json({ userMsg: toChat(r.userMsg), replies: r.replies.map(toChat) });
  });
}
