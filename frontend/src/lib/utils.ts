import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { jsPDF } from "jspdf";
import type { PaymentHistory } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  if (Math.abs(num) >= 1000) {
    return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (Math.abs(num) >= 10) {
    return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  return num.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 5 });
}

export function formatUsdt(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0.00";
  const num = Number(value);
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(iso)
    ? `${iso.replace(" ", "T")}Z`
    : iso;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatCountdown(endIso: string | null | undefined): string {
  if (!endIso) return "No active expiry";
  const diffMs = new Date(endIso).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const mins = Math.floor(diffMs / 60000);
  const days = Math.floor(mins / (60 * 24));
  const hours = Math.floor((mins % (60 * 24)) / 60);
  if (days > 0) return `${days}d ${hours}h remaining`;
  if (hours > 0) return `${hours}h ${mins % 60}m remaining`;
  return `${Math.max(1, mins)}m remaining`;
}

export function downloadPaymentReceiptPdf(payment: PaymentHistory, userEmail?: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  let y = 56;

  // Header
  doc.setFillColor(9, 9, 11);
  doc.rect(0, 0, 595, 110, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("BinaryFusion", margin, 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(161, 161, 170);
  doc.text("OFFICIAL TRANSACTION RECEIPT", margin, 72);
  doc.text(`Receipt #PAY-${payment.payment_id}`, 595 - margin, 52, { align: "right" });
  doc.text(formatDateTime(payment.created_at), 595 - margin, 72, { align: "right" });

  y = 150;
  doc.setTextColor(24, 24, 27);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Payment Details", margin, y);
  y += 24;

  const rows: [string, string][] = [
    ["Account", userEmail || payment.user_email || payment.username],
    ["Payment Type", payment.payment_type.toUpperCase()],
    ["Method", payment.payment_method],
    ["Status", payment.status.replace("_", " ").toUpperCase()],
    ["Amount", payment.amount ? `${formatUsdt(payment.amount)} ${payment.currency}` : "Pending Verification"],
    ["Transaction ID", payment.transaction_id || "—"],
    ["Note", payment.payment_note || "—"],
    ["Remark", payment.remark || "—"],
  ];

  doc.setFontSize(10.5);
  for (const [label, value] of rows) {
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y - 12, 595 - margin, y - 12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(82, 82, 91);
    doc.text(label, margin, y + 6);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(24, 24, 27);
    const wrapped = doc.splitTextToSize(value, 310);
    doc.text(wrapped, 220, y + 6);
    y += Math.max(28, wrapped.length * 14 + 14);
  }

  y += 20;
  doc.setFontSize(9);
  doc.setTextColor(113, 113, 122);
  doc.text(
    "Generated electronically by BinaryFusion SaaS. Keep this receipt for your billing records.",
    margin,
    y
  );

  doc.save(`BinaryFusion-Receipt-PAY-${payment.payment_id}.pdf`);
}
