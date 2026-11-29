import type { Metadata } from "next";
import SizeGuide from "@/components/site/size-guide";
import { waLink } from "@/lib/helpers/storefront";

export const metadata: Metadata = { title: "Size guide" };

/** SHOP BY SIZE links land here (etalase, UI-002). */
export default function SizeGuidePage() {
  return (
    <div className="mx-auto max-w-[560px] px-4 pb-24 pt-4 lg:pt-8">
      <h1 className="mb-4 font-display text-2xl font-extrabold text-ink">Size guide</h1>
      <SizeGuide />
      <p className="mt-6 text-sm text-ink-2">
        Need a size outside this chart? We make custom sizes.{" "}
        <a
          href={waLink("Hi Pawship, I'd like to ask about a custom size")}
          target="_blank"
          rel="noopener"
          className="font-semibold text-coral-dark underline underline-offset-2"
        >
          Ask on WhatsApp
        </a>
      </p>
    </div>
  );
}
