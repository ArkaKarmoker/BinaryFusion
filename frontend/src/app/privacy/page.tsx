import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { LegalFooter } from "@/components/LegalFooter";

const DATA_TABLE = [
  { cat: "Account Data", spec: "Username, email, hashed password, 8-digit UID", purpose: "Authentication & account security" },
  { cat: "Profile Data", spec: "First/last name, avatar, phone, Telegram handle", purpose: "Personalizing dashboard & alerts" },
  { cat: "Financial Ledger", spec: "USDT balance, deposit/subscription logs, Tx IDs", purpose: "Wallet accounting & PDF receipts" },
  { cat: "Analysis Telemetry", spec: "Queried assets, timeframes, votes, feedback", purpose: "Analysis history & quality tracking" },
  { cat: "Support Inquiries", spec: "Sanitized ticket descriptions & admin replies", purpose: "Customer support & issue resolution" },
  { cat: "Preferences", spec: "Timezone, theme, auto-renew/refill flags", purpose: "Consistent cross-device experience" },
];

const PRIVACY_SECTIONS = [
  { num: "02", title: "How We Use Your Information", body: "We use your information exclusively to deliver technical market analysis, manage your token ledger, verify crypto deposits, and answer support inquiries." },
  { num: "03", title: "Data Sharing & Disclosure", body: "We never sell personal data. Limited metadata is exchanged only with essential infrastructure providers (Supabase PostgreSQL/Storage, Upstash Redis, NOWPayments, Google OAuth when invoked)." },
  { num: "04", title: "Data Storage & Security Measures", body: "Passwords are stored using salted cryptographic hashes, HTML inputs are sanitized via nh3, financial ledger mutations use database row-level locking, and session JWTs live exclusively inside HttpOnly cookies." },
  { num: "05", title: "Data Retention", body: "Account records, payment history, and signal logs are retained while your account remains active or as needed for billing audit trails." },
  { num: "06", title: "Your Rights & Choices", body: "You may update your profile, clear your avatar, adjust notification/automation preferences, or request account deletion via Support." },
  { num: "07", title: "Cookies & Local Storage", body: "We use strictly necessary HttpOnly authentication cookies and lightweight localStorage preferences (theme & sidebar state)." },
  { num: "08", title: "Children's Privacy", body: "BinaryFusion is intended strictly for users aged 18 and older. We do not knowingly collect data from minors." },
  { num: "09", title: "International Data Transfers", body: "Cloud infrastructure (Vercel, Render, Supabase, Upstash) may process encrypted requests across global edge regions." },
  { num: "10", title: "Changes to This Policy", body: "We may update this Privacy Policy as platform features evolve and will update the effective date above." },
  { num: "11", title: "Contact Us", body: "Reach out at support@binaryfusion.trade or through your Dashboard Support Center for privacy questions." },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />
      <main className="flex-1 mx-auto max-w-4xl px-4 sm:px-6 py-14">
        <p className="font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground">
          Privacy
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
          Privacy Policy
        </h1>
        <p className="mt-2 text-xs font-mono text-muted-foreground">
          Last Updated: December 2026 · Effective Immediately · See also{" "}
          <Link href="/terms" className="text-foreground underline underline-offset-4">
            Terms of Service
          </Link>
        </p>

        <section className="mt-10 pb-8 border-b border-border">
          <h2 className="text-base font-bold text-foreground flex items-baseline gap-2.5">
            <span className="font-mono text-xs text-muted-foreground">01.</span>
            <span>Information We Collect</span>
          </h2>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            We collect only the operational fields required to run BinaryFusion securely:
          </p>

          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface text-[11px] font-mono uppercase text-muted-foreground">
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Data Collected</th>
                  <th className="px-4 py-2.5">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {DATA_TABLE.map((row) => (
                  <tr key={row.cat}>
                    <td className="px-4 py-3 font-semibold text-foreground whitespace-nowrap">
                      {row.cat}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{row.spec}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="divide-y divide-border border-b border-border">
          {PRIVACY_SECTIONS.map((s) => (
            <section key={s.num} className="py-6">
              <h2 className="text-base font-bold text-foreground flex items-baseline gap-2.5">
                <span className="font-mono text-xs text-muted-foreground">{s.num}.</span>
                <span>{s.title}</span>
              </h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{s.body}</p>
            </section>
          ))}
        </div>
      </main>
      <LegalFooter current="privacy" />
    </div>
  );
}
