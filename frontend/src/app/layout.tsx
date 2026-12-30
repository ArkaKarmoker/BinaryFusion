import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { GlobalProgressBar } from "@/components/GlobalProgressBar";
import { ToastQueryListener } from "@/components/ToastQueryListener";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BinaryFusion — Forex & Market Analysis Terminal",
  description:
    "Technical market analysis workspace for Forex, Stocks, Crypto, and Commodities. Multi-indicator consensus, ATR stop-loss and take-profit levels, and live economic calendar.",
  icons: {
    icon: [{ url: "/favicon.png?v=2", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground font-sans antialiased selection:bg-foreground selection:text-background">
        <Providers>
          <GlobalProgressBar />
          {children}
          <ToastQueryListener />
        </Providers>
      </body>
    </html>
  );
}
