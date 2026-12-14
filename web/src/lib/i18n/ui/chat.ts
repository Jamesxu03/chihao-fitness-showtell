/**
 * Chat and the input bar. The quick replies are sent to the chat as typed text, so the
 * server's fixed rules must know them in both languages: change them together.
 */
import { dict } from "..";

export const chat = dict({
  en: {
    chips: {
      breakfast: "What's for breakfast?",
      lunch: "What's for lunch?",
      dinner: "What's for dinner tonight?",
      rest: ["Short ribs", "Plan 3 days", "Shopping list", "Start workout", "How was this week?"],
    },
    emptyTitle: "Ate something? A photo is enough.",
    emptyBody: "Log the first meal to light today's flame. Or ask \"What's for dinner tonight?\". I split the portions to fit both goals, using only things Waitrose sells.",
    thinking: "Thinking",
    myPhoto: "Photo sent",
    sending: "Sending…",
    notSent: "Not sent. Tap to retry.",
    // Input bar
    voiceMissed: "Didn't catch that. Typing works too.",
    sayAgain: "Didn't catch that. Say it again?",
    noMic: "No microphone access. Turn it on in iPhone Settings, or just type.",
    photoToSend: "Photo to send",
    dropPhoto: "Remove this photo",
    cancel: "Cancel",
    listening: "Listening…",
    tapWhenDone: "Tap ✓ when done",
    done: "Done",
    photoLog: "Log a meal with a photo",
    placeholderPhoto: "Add a note (optional)",
    placeholder: "What was eaten, or what to cook?",
    message: "Message",
    send: "Send",
    speak: "Speak",
    speechLang: "en-GB",
  },
  zh: {
    chips: {
      breakfast: "早饭吃什么",
      lunch: "午饭吃什么",
      dinner: "今晚吃什么",
      rest: ["牛小排", "出个 3 天的计划", "购物清单", "开始练", "这周怎么样"],
    },
    emptyTitle: "吃了什么，拍一张就行。",
    emptyBody: "记下第一顿，点亮今天的火苗。也可以问「今晚吃什么」，我按你们两个人的目标分好份量，只用 Waitrose 买得到的东西。",
    thinking: "在想",
    myPhoto: "我拍的照片",
    sending: "发送中…",
    notSent: "没发出去，点一下重试",
    voiceMissed: "语音没听清，打字也行。",
    sayAgain: "没听清，再说一次？",
    noMic: "没有麦克风权限。可以在 iPhone 设置里打开，或者直接打字。",
    photoToSend: "要发的照片",
    dropPhoto: "不发这张",
    cancel: "取消",
    listening: "在听…",
    tapWhenDone: "说完点 ✓",
    done: "说完了",
    photoLog: "拍照记一餐",
    placeholderPhoto: "补一句（可以不写）",
    placeholder: "吃了什么、想做什么，说一句",
    message: "消息",
    send: "发送",
    speak: "说话",
    speechLang: "zh-CN",
  },
});
