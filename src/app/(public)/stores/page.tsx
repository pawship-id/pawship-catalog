import type { Metadata } from "next";
import PageTitle from "@/components/site/page-title";
import { ChevronRight, Clock, MapPin, Phone, Star } from "lucide-react";
import Link from "next/link";
import React from "react";
import Image from "next/image";
import { STORE_BRANCHES } from "@/lib/data/stores";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Stores" };

export default async function StorePage() {
  const t = await getT();
  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-50">
      {/* Hero Section */}
      <PageTitle title={t("st.title")} />

      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-18 items-start">
            {/* Store Images */}
            <div className="space-y-4 lg:space-y-6">
              <div className="relative overflow-hidden rounded-3xl shadow-2xl group">
                <Image
                  src="/images/banner/about-us-banner-pawship-offline-store.jpeg"
                  alt="Pawship Store Surabaya exterior"
                  width={800}
                  height={400}
                  className="w-full h-64 lg:h-100 object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="relative overflow-hidden rounded-xl shadow-lg group">
                  <Image
                    src="/images/banner/stores2.jpeg"
                    alt="Pawship Store interior"
                    width={400}
                    height={200}
                    className="w-full h-32 lg:h-50 object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </div>
                <div className="relative overflow-hidden rounded-xl shadow-lg group">
                  <Image
                    src="/images/banner/stores3.jpeg"
                    alt="Pawship Store products display"
                    width={400}
                    height={200}
                    className="w-full h-32 lg:h-50 object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </div>
              </div>
            </div>

            {/* Store Information */}
            <div className="space-y-8">
              <h2 className="text-2xl font-bold text-foreground lg:text-3xl">{t("st.lead")}</h2>

              {/* both branches, same data as the menu (lib/data/stores.ts) */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {STORE_BRANCHES.map((b) => (
                  <section key={b.key} aria-label={b.name} className="rounded-3xl bg-white p-5 shadow-[inset_0_0_0_1px_var(--color-line)]">
                    <h3 className="font-display text-lg font-extrabold text-ink">{b.name}</h3>
                    <p className="mt-3 flex gap-2.5 text-sm text-ink-2">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-coral" strokeWidth={2} aria-label={t("st.address")} />
                      {b.address}
                    </p>
                    <p className="mt-2 flex gap-2.5 text-sm text-ink-2">
                      <Clock className="mt-0.5 size-4 shrink-0 text-coral" strokeWidth={2} aria-label={t("st.hours")} />
                      {t("menu.everyDay")} {b.hours}
                    </p>
                    <a
                      href={b.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-coral-dark"
                    >
                      {t("menu.directions")} ↗
                    </a>
                  </section>
                ))}
              </div>

              <a href="tel:+6281231351150" className="flex min-h-11 items-center gap-2.5 text-sm font-semibold text-ink">
                <Phone className="size-4 text-coral" strokeWidth={2} aria-hidden />
                {t("st.contact")}: +62 812 3135 1150
              </a>

              {/* Google review: links to /google-review (branch picker) */}
              <Link
                href="/google-review"
                className="group flex items-center gap-4 rounded-3xl bg-blush p-4 text-ink transition-shadow hover:shadow-[inset_0_0_0_2px_var(--color-coral)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-coral lg:p-5"
              >
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-butter shadow-[2px_2px_0_var(--color-ink)]">
                  <Star className="size-6 fill-white text-ink" strokeWidth={1.8} aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-extrabold leading-tight">{t("st.review")}</p>
                  <p className="text-sm text-ink-2">{t("st.reviewSub")}</p>
                </div>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-coral text-white group-hover:bg-coral-dark sm:inline-flex sm:w-auto sm:gap-1.5 sm:px-4 sm:text-sm sm:font-bold">
                  <span className="hidden sm:inline">{t("st.reviewCta")}</span>
                  <ChevronRight className="size-5 sm:size-4" strokeWidth={2.2} aria-hidden />
                </span>
              </Link>

              {/* Map */}
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-foreground">
                  Pawship Timur
                </h3>
                <div className="rounded-xl overflow-hidden shadow-md">
                  <iframe
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3957.599289224744!2d112.77348957656885!3d-7.286349471616588!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2dd7fb18f9b4ab93%3A0x4781b7b4299a295d!2sPawship%20Pet%20Shop%20Surabaya%20Timur!5e0!3m2!1sid!2sus!4v1759463150615!5m2!1sid!2sus"
                    width="100%"
                    height="400"
                    className="md:h-[300px] lg:h-[350px]"
                    style={{ border: 0 }}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  ></iframe>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
