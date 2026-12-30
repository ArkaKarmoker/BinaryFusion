import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { LegalFooter } from "@/components/LegalFooter";

const TERMS_SECTIONS = [
  {
    num: "1",
    id: "section-1",
    title: "Acceptance of Terms",
    body: "By accessing, registering for, or using BinaryFusion, you acknowledge that you have read and agree to be bound by these Terms and our Privacy Policy. We may revise these Terms periodically, and continued usage constitutes acceptance.",
  },
  {
    num: "2",
    id: "section-2",
    title: "Description of Service",
    body: "BinaryFusion is a market analytics platform evaluating live candlestick data across multiple technical indicators (including RSI, MACD, Bollinger Bands, ADX, Stochastic Oscillator, EMA, ATR, and Ichimoku Cloud) via a weighted consensus engine, delivered through our web terminal and Android app.",
  },
  {
    num: "3",
    id: "section-3",
    title: "Eligibility",
    body: "You must be at least 18 years old (or the age of legal majority in your jurisdiction) and compliant with all local laws governing financial market analytics to use BinaryFusion.",
  },
  {
    num: "4",
    id: "section-4",
    title: "User Accounts & Security",
    body: "You agree to provide accurate registration details, safeguard your credentials, and notify support@binaryfusion.trade immediately if you suspect unauthorized access. We reserve the right to suspend accounts engaging in abuse or fraudulent activity.",
  },
  {
    num: "5",
    id: "section-5",
    title: "Subscription Plans, Tokens & Payments",
    body: "Free accounts include starter analysis tokens; Premium Pro unlocks higher monthly allocations, auto-renew, and auto-refill options. Each directional analysis consumes 1 token; neutral readings never deduct tokens. Deposits via NOWPayments (USDT BEP-20) or verified Binance Pay transfers are credited to your internal USDT wallet. Due to the digital nature of analysis credits, completed crypto settlements are non-refundable unless required by law.",
  },
  {
    num: "6",
    id: "section-6",
    title: "Prohibited Conduct",
    body: "You may not scrape, reverse-engineer, bypass rate limits, submit fabricated transaction IDs, or resell BinaryFusion data outputs without prior written permission.",
  },
  {
    num: "7",
    id: "section-7",
    title: "Intellectual Property",
    body: "All software, algorithms, UI design, branding, and documentation belong to BinaryFusion unless otherwise credited to open-source libraries.",
  },
  {
    num: "8",
    id: "section-8",
    title: "Disclaimer of Warranties",
    body: "The Service is provided 'AS IS' and 'AS AVAILABLE' without warranties of uninterrupted uptime or specific market outcomes.",
  },
  {
    num: "9",
    id: "section-9",
    title: "Risk Disclosure & Informational Notice",
    body: "Trading Forex, Stocks, Crypto, and Commodities involves risk of capital loss. BinaryFusion provides automated technical indicator summaries and ATR reference levels for informational analysis only and does not offer licensed financial, investment, or legal advice. Traders remain solely responsible for their own market decisions.",
  },
  {
    num: "10",
    id: "section-10",
    title: "Limitation of Liability",
    body: "In no event shall BinaryFusion or its operators be liable for any trading losses, indirect damages, lost profits, or third-party data or exchange outages.",
  },
  {
    num: "11",
    id: "section-11",
    title: "Third-Party Services",
    body: "BinaryFusion integrates with third-party data and payment providers (Yahoo Finance, Binance market feeds, Forex Factory, NOWPayments, Google OAuth). We are not responsible for their availability or policies.",
  },
  {
    num: "12",
    id: "section-12",
    title: "Service Availability & Modifications",
    body: "We may update indicators, market feeds, pricing, or supported features over time to maintain accuracy and reliability across the platform.",
  },
  {
    num: "13",
    id: "section-13",
    title: "Indemnification",
    body: "You agree to indemnify and hold BinaryFusion harmless against any claims arising out of your misuse of the Service or violation of these Terms.",
  },
  {
    num: "14",
    id: "section-14",
    title: "Governing Law & Dispute Resolution",
    body: "These Terms shall be interpreted in accordance with applicable laws without regard to conflict-of-law provisions.",
  },
  {
    num: "15",
    id: "section-15",
    title: "Severability",
    body: "If any clause of these Terms is held unenforceable, the remaining clauses continue in full force and effect.",
  },
  {
    num: "16",
    id: "section-16",
    title: "Contact Information",
    body: "For support or legal inquiries, contact support@binaryfusion.trade or submit a Support Ticket inside your Dashboard.",
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />
      <main className="flex-1 mx-auto max-w-4xl px-4 sm:px-6 py-14">
        <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">Legal</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
          Terms of Service
        </h1>
        <p className="mt-2 text-xs font-mono text-muted-foreground">
          Last Updated: December 2026 · Effective Immediately · See also{" "}
          <Link href="/privacy" className="text-foreground underline underline-offset-4">
            Privacy Policy
          </Link>
        </p>

        <div className="mt-10 divide-y divide-border border-y border-border">
          {TERMS_SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="py-6 scroll-mt-20">
              <h2 className="text-base font-bold text-foreground flex items-baseline gap-2.5">
                <span className="font-mono text-xs text-muted-foreground">
                  {s.num.padStart(2, "0")}.
                </span>
                <span>{s.title}</span>
              </h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{s.body}</p>
            </section>
          ))}
        </div>
      </main>
      <LegalFooter current="terms" />
    </div>
  );
}
