"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { Header } from "@/components/Header";
import {
  BILLING_PLANS,
  PAYPAL_RECEIVER_EMAIL,
  PlanId,
  STOREDOCTOR_UNLOCK_URL,
  SUPPORTED_CURRENCIES,
  SUPPORT_EMAIL,
  SupportedCurrency,
  buildPayPalCheckoutUrl,
  buildPayoneerInvoiceUrl,
  formatLocalizedPrice,
  getOrCreateBuyerNonce,
} from "@/config/billing";
import { trackEvent } from "@/lib/analytics";
import { getStoredLicense, saveStoredLicense, verifyLicenseKeyClient } from "@/lib/license";

export function PricingClient() {
  const [currency, setCurrency] = useState<SupportedCurrency>("USD");
  const [licenseInput, setLicenseInput] = useState("");
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPro, setIsPro] = useState(false);
  const [buyerNonce, setBuyerNonce] = useState("");
  const [unlockStatus, setUnlockStatus] = useState<"idle" | "polling" | "unlocked" | "timeout">("idle");
  const [unlockedKey, setUnlockedKey] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    const localNonce = getOrCreateBuyerNonce();
    setBuyerNonce(localNonce);

    const existing = getStoredLicense();
    if (existing) {
      verifyLicenseKeyClient(existing).then((res) => {
        if (res.valid) setIsPro(true);
      });
    }

    const sp = new URLSearchParams(window.location.search);
    const directActivate = (sp.get("activate") || "").trim();
    if (directActivate) {
      verifyLicenseKeyClient(directActivate).then((res) => {
        if (res.valid) {
          saveStoredLicense(res.normalizedKey);
          setIsPro(true);
          setLicenseInput(res.normalizedKey);
          setUnlockedKey(res.normalizedKey);
          setUnlockStatus("unlocked");
          trackEvent("pro_license_activated", { source: "url_activate_pricing" });
        }
      });
      return;
    }

    const isPaid = sp.get("paid") === "1";
    const pollNonce = (sp.get("nonce") || "").trim() || (isPaid ? localNonce : "");
    if (!isPaid || !pollNonce) return;

    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setUnlockStatus("polling");

    const poll = async () => {
      if (cancelled) return;
      attempts += 1;
      try {
        const resp = await fetch(
          `${STOREDOCTOR_UNLOCK_URL}?nonce=${encodeURIComponent(pollNonce)}&fast=1`
        );
        const json = (await resp.json()) as {
          ok?: boolean;
          unlocked?: boolean;
          issuedKeys?: { scopecraft?: string } | null;
        };
        const issuedRaw = json?.issuedKeys?.scopecraft;
        if (json?.unlocked && issuedRaw) {
          const check = await verifyLicenseKeyClient(issuedRaw);
          if (check.valid && !cancelled) {
            saveStoredLicense(check.normalizedKey);
            setIsPro(true);
            setLicenseInput(check.normalizedKey);
            setUnlockedKey(check.normalizedKey);
            setUnlockStatus("unlocked");
            trackEvent("pro_license_activated", { source: "paypal_ipn_auto_pricing" });
            return;
          }
        }
      } catch {
        // Retry up to 12 times
      }
      if (!cancelled) {
        if (attempts < 12) {
          timer = setTimeout(poll, 2500);
        } else {
          setUnlockStatus("timeout");
        }
      }
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const localCheck = await verifyLicenseKeyClient(licenseInput);
    const valid = localCheck.valid;
    const normalized = localCheck.normalizedKey;
    const reason = localCheck.reason ?? "";

    if (valid) {
      saveStoredLicense(normalized);
      setIsPro(true);
      trackEvent("pro_license_activated", { source: "pricing_page" });
      setMessage({
        type: "ok",
        text: `License ${normalized} activated. Return to the SOW Builder to export clean white-label PDFs.`,
      });
    } else {
      setMessage({ type: "err", text: reason || "Invalid license key." });
    }
  };

  return (
    <>
      <Header isPro={isPro} />
      {unlockStatus !== "idle" && (
        <div
          className={`border-b px-4 sm:px-6 py-3.5 text-xs ${
            unlockStatus === "unlocked"
              ? "bg-forest-tint border-forest/30 text-ink"
              : "bg-subtle border-hairline text-ink"
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="max-w-[1120px] mx-auto flex flex-wrap items-center justify-between gap-3">
            {unlockStatus === "polling" && (
              <p className="font-medium">
                Verifying your PayPal payment on Cloudflare Edge — issuing your SC-PRO license key automatically...
              </p>
            )}
            {unlockStatus === "unlocked" && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-forest shrink-0" />
                  <span className="font-semibold">ScopeCraft Pro Unlocked:</span>
                  <code className="px-2 py-0.5 rounded bg-paper border border-forest/30 font-mono font-bold text-ink">
                    {unlockedKey}
                  </code>
                  <span className="text-ink-secondary">(Saved to this browser — copy key for backup)</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(unlockedKey);
                      setCopiedKey(true);
                      setTimeout(() => setCopiedKey(false), 2000);
                    } catch {
                      // Ignore
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-forest text-white font-medium"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedKey ? "Copied!" : "Copy Key"}</span>
                </button>
              </>
            )}
            {unlockStatus === "timeout" && (
              <p className="font-medium">
                PayPal IPN confirmation is still settling. Refresh in 15 seconds or email {SUPPORT_EMAIL} with your transaction ID.
              </p>
            )}
          </div>
        </div>
      )}
      <main className="flex-1 bg-canvas">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-12 space-y-12">
          <div className="max-w-2xl pb-6 border-b border-hairline">
            <p className="font-mono text-[11px] uppercase tracking-widest text-forest font-medium">
              ScopeCraft Pro Pricing
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl text-ink mt-2 leading-tight">
              Pay once per month or year. Keep 100% of your scope margin.
            </h1>
            <p className="text-sm sm:text-base text-ink-secondary mt-3">
              Start free with zero signup. Upgrade via PayPal (10 currencies supported) or Payoneer USD ACH B2B Invoice when you want white-label studio PDFs, Change Order branching, and all 30 vertical templates.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Checkout currency selector">
              <span className="text-xs font-mono uppercase tracking-wider text-ink-muted mr-1">
                Currency:
              </span>
              {SUPPORTED_CURRENCIES.map((cur) => {
                const active = currency === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setCurrency(cur)}
                    aria-pressed={active}
                    className={`px-3 py-1 rounded-full text-xs font-mono font-medium border transition-colors ${
                      active
                        ? "bg-forest text-white border-forest"
                        : "bg-paper text-ink-secondary border-hairline hover:border-ink"
                    }`}
                  >
                    {cur}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(["monthly", "annual"] as PlanId[]).map((planId) => {
              const plan = BILLING_PLANS[planId];
              const localizedPrice = formatLocalizedPrice(plan.priceUsd, currency);
              const checkoutHref = buildPayPalCheckoutUrl(
                plan.id,
                currency,
                buyerNonce || undefined,
                "/pricing"
              );
              return (
                <div
                  key={plan.id}
                  className={`rounded-lg p-6 bg-paper flex flex-col justify-between ${
                    planId === "annual"
                      ? "border-2 border-forest"
                      : "border border-hairline"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
                        {plan.name}
                      </span>
                      {plan.badge && (
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-forest text-white">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="text-4xl font-semibold text-ink tabular-nums">
                        {localizedPrice}
                      </span>
                      <span className="text-sm text-ink-muted tabular-nums">
                        {currency} {plan.intervalLabel}
                      </span>
                    </div>
                    <p className="text-xs text-ink-secondary mt-2 leading-relaxed">
                      {plan.description}
                    </p>
                    <ul className="mt-5 space-y-2 text-xs text-ink-secondary">
                      {[
                        "Zero ScopeCraft footer watermark",
                        "Custom studio logo, brand color & confidential footer",
                        "All 30 industry templates unlocked",
                        "3-Option Value Pricing Table & Change Order branching",
                        "Unlimited browser project history",
                      ].map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-forest shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 space-y-2">
                    <a
                      href={checkoutHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackEvent("paypal_checkout_clicked", {
                          plan: plan.id,
                          priceUsd: plan.priceUsd,
                          currency,
                        })
                      }
                      className={`w-full min-h-[46px] rounded-md inline-flex items-center justify-center gap-1.5 text-sm font-medium transition-colors ${
                        planId === "annual"
                          ? "bg-forest hover:bg-forest-hover text-white"
                          : "border border-ink bg-paper hover:bg-subtle text-ink"
                      }`}
                    >
                      <span>Checkout {localizedPrice} {currency} via PayPal</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                    <a
                      href={buildPayoneerInvoiceUrl(plan.name, plan.priceUsd, currency)}
                      className="w-full min-h-[40px] rounded-md border border-hairline bg-canvas hover:border-ink text-xs font-medium text-ink-secondary hover:text-ink inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Payoneer USD ACH (XX-1737) / B2B Invoice</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          <section
            id="activate"
            className="bg-paper border border-hairline rounded-lg p-6 sm:p-8 max-w-2xl space-y-4"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-forest" />
              <h2 className="font-serif text-2xl text-ink">Activate License Key</h2>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Pay via PayPal IPN (<span className="font-mono text-ink">{PAYPAL_RECEIVER_EMAIL}</span>) or request a Payoneer USD ACH B2B invoice (one-time monthly or annual pass, no unexpected auto-rebilling) and include your preferred email in the note. Once you receive your{" "}
              <span className="font-mono text-ink">SC-PRO-XXXX-XXXX-XXXX</span> key, paste it below to unlock Pro on this browser. Save your key email if you switch devices.
            </p>
            <form onSubmit={handleActivate} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={licenseInput}
                  onChange={(e) => setLicenseInput(e.target.value)}
                  placeholder="SC-PRO-XXXX-XXXX-XXXX"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-md border border-hairline bg-canvas font-mono text-sm text-ink focus:outline-none focus:border-forest"
                />
              </div>
              <button
                type="submit"
                disabled={!licenseInput.trim()}
                className="min-h-[44px] px-5 rounded-md bg-ink hover:bg-ink/90 disabled:opacity-45 text-white text-sm font-medium"
              >
                Activate
              </button>
            </form>
            {message && (
              <p
                className={`text-xs font-medium ${
                  message.type === "ok" ? "text-forest" : "text-red-700"
                }`}
              >
                {message.text}
              </p>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
