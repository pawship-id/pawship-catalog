import type { Metadata } from "next";
import React from "react";

import FinalCTA from "@/components/reseller/final-cta";
import HowItWorks from "@/components/reseller/how-it-works";
import ResellerBenefit from "@/components/reseller/reseller-benefit";
import ResellingTypes from "@/components/reseller/reselling-types";
import WhiteLabelOportunity from "@/components/reseller/white-label-oportunity";
import WhyTrustUs from "@/components/reseller/why-trust-us";
import PageTitle from "@/components/site/page-title";
import { WA_RESELLER, waLink } from "@/lib/helpers/storefront";

export const metadata: Metadata = { title: "Reseller program" };

export default function ResellerPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50">
      {/* Hero Section */}
      <PageTitle title="Reseller program" eyebrow="Up to 30% off · from 10 pcs">
        <a
          href={waLink("Hi Pawship, I'd like to join the reseller program", WA_RESELLER)}
          target="_blank"
          rel="noopener"
          className="inline-flex h-12 items-center rounded-full bg-coral px-6 text-[15px] font-bold text-white"
        >
          Join now
        </a>
      </PageTitle>

      {/* Starter package (from 10 pcs) and White-labeling (from 35 pcs) first:
          "Become a reseller" in the menu opens this one page (Pawship menu baru) */}
      <ResellingTypes />

      {/* Why Trust Us? */}
      <WhyTrustUs />

      {/* How it Works */}
      <HowItWorks />

      {/* Reseller Benefit */}
      <ResellerBenefit />

      {/* White-Label Callout */}
      <WhiteLabelOportunity />

      {/* Final CTA */}
      <FinalCTA />
    </div>
  );
}
