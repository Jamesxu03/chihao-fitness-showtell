"use client";
import { ToastProvider } from "@/components/ui";
import { Settings } from "@/components/settings/Settings";

export default function SettingsPage() {
  return (
    <ToastProvider>
      <div className="safe-top mx-auto min-h-dvh max-w-[480px]"><Settings /></div>
    </ToastProvider>
  );
}
