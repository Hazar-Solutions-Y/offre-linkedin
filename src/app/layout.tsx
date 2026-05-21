import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const sans = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Offres freelance · triage",
  description: "Cockpit personnel pour les missions freelance.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-stone-950 text-stone-100">
        <header className="border-b border-stone-800/80 bg-stone-950/70 backdrop-blur supports-[backdrop-filter]:bg-stone-950/60">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link
              href="/"
              className="group flex items-baseline gap-1.5 rounded text-sm font-semibold tracking-tight"
            >
              <span className="font-mono text-amber-400 group-hover:text-amber-300 transition-colors">
                ofr/
              </span>
              <span className="text-stone-100">freelance</span>
            </Link>
            <nav className="flex items-center gap-6 text-sm text-stone-400">
              <Link href="/" className="rounded px-1 hover:text-stone-100 transition-colors">
                Dashboard
              </Link>
              <Link href="/offers" className="rounded px-1 hover:text-stone-100 transition-colors">
                Offres
              </Link>
              <Link href="/setup" className="rounded px-1 hover:text-stone-100 transition-colors">
                Setup
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
