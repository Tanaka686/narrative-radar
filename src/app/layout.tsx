import type { Metadata } from "next";
import "./globals.css";
import { LocaleProvider } from "@/lib/i18n/LocaleProvider";
import { NavBar } from "@/components/NavBar";
import { Footer } from "@/components/Footer";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http")
  ? process.env.NEXT_PUBLIC_SITE_URL
  : "https://narrative-radar-xi.vercel.app";

const TITLE = "Narrative Radar by Tanaka";
const DESCRIPTION =
  "Solana-first crypto narrative intelligence. Cross-checks global CoinGecko narrative data against real Solana on-chain activity, with an explainable Radar Score and divergence signals.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s · ${TITLE}`,
  },
  description: DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: TITLE,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    site: "@Tanaka_L2",
    creator: "@Tanaka_L2",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)]">
        <LocaleProvider>
          <div className="bg-grid pointer-events-none fixed inset-x-0 top-0 h-[480px]" />
          <NavBar />
          <main className="relative flex-1">{children}</main>
          <Footer />
        </LocaleProvider>
      </body>
    </html>
  );
}
