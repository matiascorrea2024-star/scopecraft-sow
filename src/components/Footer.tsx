import Link from "next/link";
import { HUB_URL, RATECRAFT_URL, SITE_NAME, SITE_PARENT } from "@/config/site";

export function Footer() {
  return (
    <footer className="bg-[#090D16] text-slate-300 border-t border-white/10">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-sm font-bold text-white">
            {SITE_NAME}{" "}
            <span className="text-slate-400 font-normal font-mono text-xs">
              by {SITE_PARENT}
            </span>
          </p>
          <p className="text-xs text-slate-400 mt-1.5 max-w-md leading-relaxed">
            Structured Statements of Work, explicit exclusions, and Change Orders for US freelancers, consultants, and boutique agencies. Commercial templates are not formal legal advice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300">
          <Link href="/#studio" className="hover:text-white">
            SOW Builder
          </Link>
          <Link href="/audit" className="hover:text-white">
            Scope-Creep Check
          </Link>
          <Link href="/templates" className="hover:text-white">
            30 Industry Templates
          </Link>
          <Link href="/pricing" className="hover:text-white">
            Pricing &amp; License
          </Link>
          <a
            href={RATECRAFT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            RateCraft Pricing
          </a>
          <a
            href={`${HUB_URL}/invoice-followup`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            InvoiceFollowUp
          </a>
          <a
            href={HUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            CraftApp Hub
          </a>
          <a
            href="https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=scopecraft&utm_medium=footer&utm_campaign=m3_ecosystem"
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 hover:text-emerald-300 font-medium"
          >
            StoreDoctor Audit
          </a>
          <a
            href="https://contra.com/matias_correa_rnw0nibm?utm_source=scopecraft&utm_medium=footer&utm_campaign=m3_ecosystem"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            Contra Payoneer Kits
          </a>
          <a
            href="https://lumagoods.store/products/freelancer-bookkeeping-tax-prep-system-2027?utm_source=scopecraft&utm_medium=footer&utm_campaign=m3_ecosystem"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            Bookkeeping Kit ($19)
          </a>
          <a
            href="https://lumagoods.store/products/complete-life-and-freelancer-pro-vault-2027?utm_source=scopecraft&utm_medium=footer&utm_campaign=m3_ecosystem"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white"
          >
            Freelancer Vault ($29)
          </a>
        </div>
      </div>
    </footer>
  );
}
