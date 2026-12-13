import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BILLING_PLANS,
  PAYPAL_IPN_URL,
  PAYPAL_RECEIVER_EMAIL,
  PAYPAL_WEB_URL,
  SUPPORTED_CURRENCIES,
  buildPayPalCheckoutUrl,
  buildPayoneerInvoiceUrl,
} from "@/config/billing";
import { isValidLicenseFormat, verifyLicenseKeyClient } from "@/lib/license";

describe("License Engine & Billing Config", () => {
  it("routes monthly and annual checkout to PayPal IPN (10 currencies) and Payoneer ACH without Mercado Pago", () => {
    expect(PAYPAL_WEB_URL).toBe("https://www.paypal.com/cgi-bin/webscr");
    expect(PAYPAL_RECEIVER_EMAIL).toBe("matiascorrea2024@gmail.com");
    expect(PAYPAL_IPN_URL).toBe("https://storedoctor.storedoctor-ai.workers.dev/api/paypal-ipn");
    expect(SUPPORTED_CURRENCIES).toEqual(["USD", "EUR", "GBP", "CAD", "AUD", "MXN", "CHF", "SEK", "DKK", "PLN"]);

    const monthly = new URL(BILLING_PLANS.monthly.checkoutUrl);
    const annual = new URL(BILLING_PLANS.annual.checkoutUrl);
    expect(monthly.origin + monthly.pathname).toBe(PAYPAL_WEB_URL);
    expect(monthly.searchParams.get("business")).toBe("matiascorrea2024@gmail.com");
    expect(monthly.searchParams.get("amount")).toBe("12.00");
    expect(monthly.searchParams.get("notify_url")).toBe(PAYPAL_IPN_URL);
    expect(monthly.searchParams.get("custom")).toBe("scopecraft|monthly|scopecraft-sow-64z.pages.dev");
    expect(monthly.searchParams.get("return")).toBe("https://scopecraft-sow-64z.pages.dev?paid=1");

    expect(annual.searchParams.get("amount")).toBe("79.00");
    expect(annual.searchParams.get("custom")).toBe("scopecraft|annual|scopecraft-sow-64z.pages.dev");

    const eurAnnual = new URL(buildPayPalCheckoutUrl("annual", "EUR"));
    expect(eurAnnual.searchParams.get("currency_code")).toBe("EUR");
    expect(eurAnnual.searchParams.get("amount")).toBe("69.00");

    const withNonce = new URL(buildPayPalCheckoutUrl("annual", "USD", "sc_buyer555", "/pricing"));
    expect(withNonce.searchParams.get("custom")).toBe("scopecraft|annual|sc_buyer555");
    expect(withNonce.searchParams.get("return")).toBe("https://scopecraft-sow-64z.pages.dev/pricing?paid=1&nonce=sc_buyer555");
    expect(withNonce.searchParams.get("rm")).toBe("1");

    const payoneerHref = buildPayoneerInvoiceUrl("ScopeCraft Pro (365-Day Pass)", 79);
    expect(payoneerHref.startsWith("mailto:matiascorrea2024@gmail.com?")).toBe(true);
    expect(decodeURIComponent(payoneerHref)).toContain("Payoneer USD ACH (XX-1737)");

    expect(JSON.stringify(BILLING_PLANS).toLowerCase()).not.toContain("mercadopago");
  });

  it("validates real keys from launch_kit/license_keys_500.txt and rejects forged keys", async () => {
    const keysPath = path.join(process.cwd(), "launch_kit", "license_keys_500.txt");
    const keys = fs.readFileSync(keysPath, "utf8").trim().split("\n");
    expect(keys.length).toBe(500);

    for (const sample of [keys[0], keys[123], keys[499]]) {
      expect(isValidLicenseFormat(sample)).toBe(true);
      const res = await verifyLicenseKeyClient(sample.toLowerCase());
      expect(res.valid).toBe(true);
    }

    const fake = await verifyLicenseKeyClient("SC-PRO-AAAA-AAAA-AAAA");
    expect(fake.valid).toBe(false);

    const malformed = await verifyLicenseKeyClient("INVALID-KEY");
    expect(malformed.valid).toBe(false);
  });
});
