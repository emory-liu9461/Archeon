import type { Metadata } from "next";
import { Instrument_Serif, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppHeader } from "@/components/AppHeader";
import { AuthProvider } from "@/components/AuthProvider";
import { getCurrentUser } from "@/lib/auth";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  weight: ["400"],
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Archeon — Canadian Commercial Real Estate Deal-Team Platform",
  description:
    "Connect Canadian commercial real estate sponsors with vetted lenders, legal counsel, AACI appraisers, CSA environmental engineers, land planners, and closing specialists.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const currentUser = await getCurrentUser();

  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <AuthProvider initialUser={currentUser}>
          <AppHeader />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-hairline bg-surface/60 mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
              <div className="flex items-center gap-2.5">
                <span className="font-semibold tracking-[0.14em] text-ink uppercase">Archeon</span>
                <span className="text-border-strong">·</span>
                <span>Canadian Commercial Real Estate Deal-Team & RFP Platform</span>
              </div>
              <div className="flex items-center gap-4">
                <span>CMHC · AACI / CUSPAP · CSA Z768 · CCDC</span>
                <span className="font-mono text-[11px] bg-subtle px-2 py-0.5 rounded text-ink-secondary">
                  CAD · All Provinces
                </span>
              </div>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
