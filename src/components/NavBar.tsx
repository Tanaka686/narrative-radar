"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n/LocaleProvider";

/** Custom radar-sweep mark, replacing the earlier 📡 emoji per the v2 brand pass. */
function RadarLogo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="14" cy="14" r="13" stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="14" cy="14" r="9" stroke="var(--accent)" strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="14" cy="14" r="5" stroke="var(--accent)" strokeOpacity="0.6" strokeWidth="1" />
      <path d="M14 14 L14 2 A12 12 0 0 1 24.4 19.5 Z" fill="var(--accent)" fillOpacity="0.18" />
      <circle cx="14" cy="14" r="1.8" fill="var(--accent)" />
      <circle cx="19" cy="8" r="1.2" fill="var(--accent-2)" />
    </svg>
  );
}

export function NavBar() {
  const { t } = useLocale();
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-black/60 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-4">
        <Link href="/" className="group flex min-w-0 items-center gap-2 sm:gap-2.5">
          <RadarLogo />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[13px] font-bold tracking-tight text-neutral-50 sm:text-base">
              {t("appName").toUpperCase()}
            </span>
            <span className="truncate text-[10px] font-medium text-[var(--accent)] sm:text-[11px]">
              {t("appNameSuffix")}
            </span>
          </span>
          <span className="hidden border-l border-[var(--border)] pl-2.5 text-xs text-[var(--muted)] lg:inline">
            {t("tagline")}
          </span>
        </Link>
        <nav className="flex shrink-0 items-center gap-3 text-xs sm:gap-6 sm:text-sm">
          <Link href="/" className="font-medium whitespace-nowrap text-neutral-300 transition-colors hover:text-[var(--accent)]">
            {t("leaderboard")}
          </Link>
          <Link href="/explore" className="font-medium whitespace-nowrap text-neutral-300 transition-colors hover:text-[var(--accent)]">
            {t("tokenExplorer")}
          </Link>
          <Link href="/methodology" className="font-medium whitespace-nowrap text-neutral-300 transition-colors hover:text-[var(--accent)]">
            {t("methodology")}
          </Link>
        </nav>
      </div>
    </header>
  );
}
