import type { Metadata } from "next";
import "./globals.css";
import { LocaleProvider } from "@/lib/i18n/LocaleProvider";
import { NavBar } from "@/components/NavBar";

export const metadata: Metadata = {
  title: "Narrative Radar by Tanaka",
  description: "Solana-first crypto narrative intelligence, built on CoinGecko market + on-chain data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-neutral-950 text-neutral-100">
        <LocaleProvider>
          <NavBar />
          <main className="flex-1">{children}</main>
        </LocaleProvider>
      </body>
    </html>
  );
}
