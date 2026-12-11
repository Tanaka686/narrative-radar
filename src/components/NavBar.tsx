"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { LocaleToggle } from "./LocaleToggle";

export function NavBar() {
  const { t } = useLocale();
  return (
    <header className="sticky top-0 z-10 border-b border-neutral-800 bg-neutral-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-base font-bold tracking-tight text-neutral-50">📡 {t("appName")}</span>
          <span className="hidden text-xs text-neutral-500 sm:inline">{t("tagline")}</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/" className="text-neutral-300 hover:text-neutral-50">
            {t("leaderboard")}
          </Link>
          <Link href="/explore" className="text-neutral-300 hover:text-neutral-50">
            {t("tokenExplorer")}
          </Link>
          <LocaleToggle />
        </nav>
      </div>
    </header>
  );
}
