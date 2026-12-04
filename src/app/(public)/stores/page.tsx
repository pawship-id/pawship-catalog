import type { Metadata } from "next";
import PageTitle from "@/components/site/page-title";
import { ChevronRight, Clock, MapPin, Phone, Star, Store } from "lucide-react";
import Link from "next/link";
import React from "react";
import Image from "next/image";

export const metadata: Metadata = { title: "Stores" };

export default function StorePage() {
  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-50">
      {/* Hero Section */}
      <PageTitle title="Stores" />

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
              <div className="text-left">
                <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4">
                  Our flagship store
                </h2>
              </div>

              {/* Store Information */}
              <div className="space-y-6">
                <h3 className="text-2xl font-bold text-foreground mb-6">
                  Store Information
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                      <Store className="size-5 text-white" strokeWidth={1.8} aria-hidden />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground mb-1">
                        Store Name
                      </h4>
                      <p className="text-muted-foreground">
                        Pawship Store Surabaya
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                      <MapPin className="size-5 text-white" strokeWidth={1.8} aria-hidden />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground mb-1">
                        Address
                      </h4>
                      <a
                        href="https://share.google/Wa56QxA2hVQbZNQft"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        View on Google Maps
                        <span className="text-xs">↗</span>
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                      <Clock className="size-5 text-white" strokeWidth={1.8} aria-hidden />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground mb-1">
                        Opening Hours
                      </h4>
                      <p className="text-muted-foreground">
                        Monday - Sunday 09.00-21.00
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-4">
                    <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                      <Phone className="size-5 text-white" strokeWidth={1.8} aria-hidden />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground mb-1">
                        Contact
                      </h4>
                      <a
                        href="tel:+6281231351150"
                        className="text-primary hover:underline"
                      >
                        +62 812 3135 1150
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Google review: links to /google-review (branch picker) */}
              <Link
                href="/google-review"
                className="group flex items-center gap-4 rounded-3xl bg-blush p-4 text-ink transition-shadow hover:shadow-[inset_0_0_0_2px_var(--color-coral)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-coral lg:p-5"
              >
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-butter shadow-[2px_2px_0_var(--color-ink)]">
                  <Star className="size-6 fill-white text-ink" strokeWidth={1.8} aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-extrabold leading-tight">Visited our store?</p>
                  <p className="text-sm text-ink-2">Leave us a Google review, it only takes a minute.</p>
                </div>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-coral text-white group-hover:bg-coral-dark sm:inline-flex sm:w-auto sm:gap-1.5 sm:px-4 sm:text-sm sm:font-bold">
                  <span className="hidden sm:inline">Write a review</span>
                  <ChevronRight className="size-5 sm:size-4" strokeWidth={2.2} aria-hidden />
                </span>
              </Link>

              {/* Map */}
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-foreground">
                  Find Us Here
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
