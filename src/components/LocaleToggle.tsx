"use client";

import { useLocale } from "@/lib/i18n/LocaleProvider";

export function LocaleToggle() {
  const { locale, setLocale } = useLocale();
  return (
    <div className="flex gap-1 rounded-full border border-neutral-700 p-0.5 text-xs">
      {(["en", "vi"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLocale(l)}
          className={`rounded-full px-2.5 py-1 font-medium transition-colors ${
            locale === l ? "bg-emerald-500 text-black" : "text-neutral-400 hover:text-neutral-200"
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
