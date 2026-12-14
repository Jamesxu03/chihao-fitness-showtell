/** Errors and notices the API routes send back, shown to the visitor as they are. */
import { dict } from ".";

export const apiText = dict({
  en: {
    badPhoto: "That photo is too big or not an image.",
    noAudio: "The recording didn't arrive.",
    voiceLimit: "Please type instead of speaking for now.",
    voiceNoKey: "Voice needs the AI model, which isn't connected here, so please type instead.",
    shortPassword: "The new password needs at least 6 characters.",
    wrongPassword: "The current password isn't right.",
    pushTitle: "Eat well, train well",
    pushWelcome: "Notifications are on. You'll get one reminder at mealtimes and before the shop.",
    whoopMissing: "WHOOP isn't set up on this server (WHOOP_CLIENT_ID / WHOOP_CLIENT_SECRET are missing).",
  },
  zh: {
    badPhoto: "照片太大或格式不对",
    noAudio: "录音没收到",
    voiceLimit: "语音先用打字代替。",
    voiceNoKey: "还没接上 Gemini，语音只能用打字代替",
    shortPassword: "新密码至少 6 位",
    wrongPassword: "现在的密码不对",
    pushTitle: "吃好练好",
    pushWelcome: "通知打开了。饭点和买菜前会提醒一次。",
    whoopMissing: "WHOOP_CLIENT_ID / WHOOP_CLIENT_SECRET 还没填",
  },
});
