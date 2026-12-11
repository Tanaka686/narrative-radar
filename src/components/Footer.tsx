"use client";

import { useLocale } from "@/lib/i18n/LocaleProvider";

export function Footer() {
  const { t } = useLocale();
  return (
    <footer className="mt-16 border-t border-[var(--border)] bg-black/40">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-5 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5">
            <svg width="14" height="14" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <circle cx="16" cy="16" r="16" fill="#8DC63F" />
              <circle cx="20.5" cy="12.5" r="2" fill="#0B1226" />
            </svg>
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-neutral-200 hover:text-[var(--accent)]"
            >
              {t("poweredBy")}
            </a>
          </span>
        </div>
        <p className="text-xs text-[var(--muted)]">
          Narrative Radar by{" "}
          <a
            href="https://x.com/Tanaka_L2"
            target="_blank"
            rel="noopener noreferrer"
            className="text-neutral-300 hover:text-[var(--accent)]"
          >
            Tanaka_L2
          </a>{" "}
          · CoinGecko x Superteam &quot;Long Tail&quot; Hackathon
        </p>
      </div>
    </footer>
  );
}
