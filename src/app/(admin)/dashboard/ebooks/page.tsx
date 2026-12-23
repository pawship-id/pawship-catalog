"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExternalLink } from "lucide-react";
import EbookOrders from "@/components/admin/ebooks/ebook-orders";
import EbookLeads from "@/components/admin/ebooks/ebook-leads";
import { EBOOK_PATH } from "@/lib/ebook-shared";

/**
 * E-book "Panduan Pawrent Pemula": orders paid with the store QRIS, checklist
 * leads and the price reminders tim Pawship sends by hand on WhatsApp.
 */
export default function EbooksPage() {
  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="text-3xl font-bold">E-book: Panduan Pawrent Pemula</h1>
          <p className="text-gray-600 mt-1">Orders from the landing page, free checklist leads and price reminders.</p>
        </div>
        <a href={EBOOK_PATH} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm underline">
          Open landing page <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-900 space-y-1">
        <div>• The store QRIS is shared with other sales. Match each payment to its <b>PB-XXXXX</b> code and exact amount in the bank / QRIS app before marking it paid. A screenshot alone is not proof.</div>
        <div>• &quot;Mark paid&quot; makes the buyer&apos;s private download link (7 days, 20 downloads). Send it on WhatsApp; it can also be emailed.</div>
        <div>• Promos only to people with consent. Someone who replies STOP: tap STOP on their lead.</div>
      </div>

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="reminders">Price reminders</TabsTrigger>
          <TabsTrigger value="leads">Checklist leads</TabsTrigger>
        </TabsList>
        <TabsContent value="orders" className="pt-4"><EbookOrders /></TabsContent>
        <TabsContent value="reminders" className="pt-4"><EbookLeads view="reminders" /></TabsContent>
        <TabsContent value="leads" className="pt-4"><EbookLeads view="all" /></TabsContent>
      </Tabs>
    </div>
  );
}
