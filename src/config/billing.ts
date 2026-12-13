import { SITE_URL } from "./site";

export type BillingProvider = "paypal_ipn" | "payhip" | "paypal_subscriptions";

export type PlanId = "monthly" | "annual";

export type SupportedCurrency =
  | "USD"
  | "EUR"
  | "GBP"
  | "CAD"
  | "AUD"
  | "MXN"
  | "CHF"
  | "SEK"
  | "DKK"
  | "PLN";

export const SUPPORTED_CURRENCIES: SupportedCurrency[] = [
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "MXN",
  "CHF",
  "SEK",
  "DKK",
  "PLN",
];

export const CURRENCY_META: Record<
  SupportedCurrency,
  { code: SupportedCurrency; sym: string; fxRate: number; amounts: Record<number, string> }
> = {
  USD: { code: "USD", sym: "$", fxRate: 1, amounts: { 12: "12.00", 79: "79.00" } },
  EUR: { code: "EUR", sym: "€", fxRate: 0.92, amounts: { 12: "11.00", 79: "69.00" } },
  GBP: { code: "GBP", sym: "£", fxRate: 0.79, amounts: { 12: "10.00", 79: "59.00" } },
  CAD: { code: "CAD", sym: "CA$", fxRate: 1.38, amounts: { 12: "17.00", 79: "109.00" } },
  AUD: { code: "AUD", sym: "A$", fxRate: 1.54, amounts: { 12: "19.00", 79: "119.00" } },
  MXN: { code: "MXN", sym: "MX$", fxRate: 18.9, amounts: { 12: "229.00", 79: "1490.00" } },
  CHF: { code: "CHF", sym: "CHF ", fxRate: 0.88, amounts: { 12: "11.00", 79: "69.00" } },
  SEK: { code: "SEK", sym: "SEK ", fxRate: 10.7, amounts: { 12: "129.00", 79: "849.00" } },
  DKK: { code: "DKK", sym: "DKK ", fxRate: 6.9, amounts: { 12: "85.00", 79: "529.00" } },
  PLN: { code: "PLN", sym: "PLN ", fxRate: 4.0, amounts: { 12: "49.00", 79: "315.00" } },
};

export interface BillingPlan {
  id: PlanId;
  name: string;
  priceUsd: number;
  intervalLabel: string;
  badge?: string;
  description: string;
  checkoutUrl: string;
  paypalNoteTemplate: string;
}

export const PAYPAL_WEB_URL = "https://www.paypal.com/cgi-bin/webscr";
export const PAYPAL_RECEIVER_EMAIL = "matiascorrea2024@gmail.com";
export const PAYPAL_IPN_URL =
  "https://storedoctor.storedoctor-ai.workers.dev/api/paypal-ipn";
export const SUPPORT_EMAIL = "matiascorrea2024@gmail.com";

export function getLocalizedAmount(priceUsd: number, currency: SupportedCurrency): string {
  const meta = CURRENCY_META[currency];
  return meta.amounts[priceUsd] ?? (priceUsd * meta.fxRate).toFixed(2);
}

export function formatLocalizedPrice(priceUsd: number, currency: SupportedCurrency): string {
  const meta = CURRENCY_META[currency];
  const amt = getLocalizedAmount(priceUsd, currency);
  const clean = amt.endsWith(".00") ? amt.slice(0, -3) : amt;
  return `${meta.sym}${clean}`;
}

export const BILLING_PROVIDER: BillingProvider =
  (process.env.NEXT_PUBLIC_BILLING_PROVIDER as BillingProvider | undefined) ??
  "paypal_ipn";

export function buildPayPalCheckoutUrl(
  plan: PlanId,
  currency: SupportedCurrency = "USD"
): string {
  const priceUsd = plan === "monthly" ? 12 : 79;
  const itemName =
    plan === "monthly"
      ? "ScopeCraft Pro (30-Day Pass)"
      : "ScopeCraft Pro (365-Day Pass)";
  const params = new URLSearchParams({
    cmd: "_xclick",
    business: PAYPAL_RECEIVER_EMAIL,
    item_name: itemName,
    amount: getLocalizedAmount(priceUsd, currency),
    currency_code: currency,
    no_shipping: "1",
    custom: `scopecraft|${plan}|scopecraft-sow-64z.pages.dev`,
    notify_url: PAYPAL_IPN_URL,
    return: `${SITE_URL}?paid=1`,
  });
  return `${PAYPAL_WEB_URL}?${params.toString()}`;
}

export function buildPayoneerInvoiceUrl(
  planName: string,
  priceUsd: number,
  currency: SupportedCurrency = "USD"
): string {
  const localLabel = `${formatLocalizedPrice(priceUsd, currency)} ${currency}`;
  const amountSummary =
    currency === "USD" ? `$${priceUsd} USD` : `${localLabel} ($${priceUsd} USD ACH equivalent)`;
  const subject = encodeURIComponent(`${planName} - Payoneer USD ACH Invoice (${amountSummary})`);
  const body = encodeURIComponent(
    `Hi ScopeCraft / CraftApp Studio,\n\nPlease send a Payoneer USD ACH (XX-1737) / B2B Invoice for:\nPlan: ${planName} (${amountSummary})\nPreferred Rail: Payoneer USD ACH (XX-1737) / B2B Invoice\nDelivery Email: `
  );
  return `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
}

const PAYHIP_MONTHLY_URL =
  process.env.NEXT_PUBLIC_PAYHIP_MONTHLY_URL ?? buildPayPalCheckoutUrl("monthly");
const PAYHIP_ANNUAL_URL =
  process.env.NEXT_PUBLIC_PAYHIP_ANNUAL_URL ?? buildPayPalCheckoutUrl("annual");

const PAYPAL_SUB_MONTHLY_URL =
  process.env.NEXT_PUBLIC_PAYPAL_SUB_MONTHLY_URL ?? buildPayPalCheckoutUrl("monthly");
const PAYPAL_SUB_ANNUAL_URL =
  process.env.NEXT_PUBLIC_PAYPAL_SUB_ANNUAL_URL ?? buildPayPalCheckoutUrl("annual");

function resolveCheckoutUrl(plan: PlanId): string {
  if (BILLING_PROVIDER === "payhip") {
    return plan === "monthly" ? PAYHIP_MONTHLY_URL : PAYHIP_ANNUAL_URL;
  }
  if (BILLING_PROVIDER === "paypal_subscriptions") {
    return plan === "monthly" ? PAYPAL_SUB_MONTHLY_URL : PAYPAL_SUB_ANNUAL_URL;
  }
  return buildPayPalCheckoutUrl(plan);
}

export const BILLING_PLANS: Record<PlanId, BillingPlan> = {
  monthly: {
    id: "monthly",
    name: "ScopeCraft Pro (30-Day Pass)",
    priceUsd: 12,
    intervalLabel: "/ 30-day pass",
    description: "One-time $12 payment (no auto-renewal). Zero watermark, custom branding, Change Orders, and all 30 templates.",
    checkoutUrl: resolveCheckoutUrl("monthly"),
    paypalNoteTemplate: "ScopeCraft Pro 30-Day ($12) - your@email.com",
  },
  annual: {
    id: "annual",
    name: "ScopeCraft Pro (365-Day Pass)",
    priceUsd: 79,
    intervalLabel: "/ 365-day pass",
    badge: "Save 45%",
    description: "One-time $79 payment (no auto-renewal). Full year of studio branding & all 30 templates.",
    checkoutUrl: resolveCheckoutUrl("annual"),
    paypalNoteTemplate: "ScopeCraft Pro 365-Day ($79) - your@email.com",
  },
};
