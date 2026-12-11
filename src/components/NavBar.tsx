"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { LocaleToggle } from "./LocaleToggle";

export function NavBar() {
  const { t } = useLocale();
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-black/60 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link href="/" className="group flex items-baseline gap-2.5">
          <span className="flex items-center gap-2 text-base font-bold tracking-tight text-neutral-50">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/10 text-sm">
              📡
            </span>
            <span className="text-gradient">Narrative Radar</span>
          </span>
          <span className="hidden text-xs text-[var(--muted)] sm:inline">{t("tagline")}</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/" className="font-medium text-neutral-300 transition-colors hover:text-[var(--accent)]">
            {t("leaderboard")}
          </Link>
          <Link href="/explore" className="font-medium text-neutral-300 transition-colors hover:text-[var(--accent)]">
            {t("tokenExplorer")}
          </Link>
          <LocaleToggle />
        </nav>
      </div>
    </header>
  );
}
