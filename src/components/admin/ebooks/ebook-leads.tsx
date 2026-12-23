"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, RefreshCw, Search } from "lucide-react";
import { showConfirmAlert, showErrorAlert } from "@/lib/helpers/sweetalert2";
import { AGE_LABEL, MESSAGES, waLink, wibHour } from "@/lib/ebook-shared";
import { formatPhone } from "@/lib/phone";

type Lead = {
  _id: string;
  name: string;
  whatsapp: string;
  city: string;
  pet?: { age?: string };
  marketingConsent: boolean;
  consentAt?: string;
  optedOutAt?: string;
  offerEndsAt?: string | null;
  reminderSentAt?: string;
  source?: Record<string, string>;
  submissions: number;
  createdAt: string;
  hasOrder: boolean;
};

const when = (d?: string | null) => (d ? new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "–");

export default function EbookLeads({ view }: { view: "all" | "reminders" }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [counts, setCounts] = useState({ all: 0, consent: 0 });
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ view, page: String(page) });
      if (query) sp.set("q", query);
      const r = await fetch(`/api/admin/ebooks/leads?${sp}`);
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.message || "Failed to load");
      setLeads(j.data);
      setCounts(j.counts);
      setPages(j.pagination.totalPages || 1);
    } catch (e: any) {
      showErrorAlert("Error", e.message);
    } finally {
      setLoading(false);
    }
  }, [view, page, query]);
  useEffect(() => {
    load();
  }, [load]);

  const patch = async (l: Lead, action: string) => {
    const r = await fetch(`/api/admin/ebooks/leads/${l._id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) return showErrorAlert("Error", j.message || "Failed");
    load();
  };

  const hour = wibHour();
  const quietHours = hour < 9 || hour >= 20;

  return (
    <div className="space-y-4">
      {view === "reminders" ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-1">
          <div className="font-semibold">Price reminders: people whose Rp 49.000 ends in the next 4 hours</div>
          <div>Only people who ticked &quot;Kirimi aku tips dan promo&quot;, did not reply STOP and have no order. Send once each, between 09.00 and 20.00 WIB, then tap &quot;Sent&quot;.</div>
          {quietHours && <div className="font-semibold text-red-700">It is now {String(hour).padStart(2, "0")}.00 WIB: outside 09.00–20.00, do not send now.</div>}
          <div>If someone says the page shows Rp 199.000 while their time is still running (other phone), make a &quot;Chat order&quot; at Rp 49.000 in the Orders tab.</div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <div className="rounded-lg border p-3 min-w-[160px]"><div className="text-xs text-gray-500">Checklist leads</div><div className="text-2xl font-bold">{counts.all}</div></div>
          <div className="rounded-lg border p-3 min-w-[160px]"><div className="text-xs text-gray-500">With promo consent</div><div className="text-2xl font-bold">{counts.consent}</div></div>
        </div>
      )}

      <div className="flex gap-2">
        <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input className="pl-9" placeholder="Name, city or WhatsApp" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="p-3">Name</th><th className="p-3">City · dog</th><th className="p-3">Promos</th><th className="p-3">24h price ends</th><th className="p-3">Source</th><th className="p-3">Taken</th><th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} className="p-6 text-center text-gray-500">Loading…</td></tr>}
            {!loading && !leads.length && <tr><td colSpan={7} className="p-6 text-center text-gray-500">{view === "reminders" ? "Nobody to remind right now" : "No leads"}</td></tr>}
            {!loading && leads.map((l) => (
              <tr key={l._id} className="border-t align-top">
                <td className="p-3"><div className="font-medium">{l.name}</div><div className="text-gray-500">{formatPhone(l.whatsapp)}</div>{l.hasOrder && <Badge variant="secondary" className="mt-1">has order</Badge>}</td>
                <td className="p-3">{l.city}<div className="text-gray-500">{AGE_LABEL[l.pet?.age || ""] ?? "–"}</div></td>
                <td className="p-3">
                  {l.optedOutAt ? <span className="text-red-700">STOP {when(l.optedOutAt)}</span> : l.marketingConsent ? <span className="text-green-700">Yes, {when(l.consentAt)}</span> : <span className="text-gray-500">No</span>}
                  {l.reminderSentAt && <div className="text-xs text-gray-500">reminded {when(l.reminderSentAt)}</div>}
                </td>
                <td className="p-3 whitespace-nowrap">{when(l.offerEndsAt)}</td>
                <td className="p-3">{[l.source?.utm_source, l.source?.utm_medium].filter(Boolean).join(" / ") || "direct"}</td>
                <td className="p-3 whitespace-nowrap text-gray-600">{when(l.createdAt)}{l.submissions > 1 && <div className="text-xs">{l.submissions}×</div>}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-2 justify-end">
                    {view === "reminders" && l.offerEndsAt && (
                      <>
                        <Button size="sm" disabled={quietHours} onClick={() => window.open(waLink(l.whatsapp, MESSAGES.reminder(l.name, new Date(l.offerEndsAt!).getTime())), "_blank", "noopener")}><MessageCircle className="h-4 w-4 mr-1" />Remind</Button>
                        <Button size="sm" variant="outline" onClick={() => patch(l, "reminded")}>Sent</Button>
                      </>
                    )}
                    {view === "all" && <Button size="sm" variant="outline" onClick={() => window.open(waLink(l.whatsapp, ""), "_blank", "noopener")}><MessageCircle className="h-4 w-4" /></Button>}
                    {!l.optedOutAt && l.marketingConsent && (
                      <Button size="sm" variant="outline" className="text-red-600" onClick={async () => { if ((await showConfirmAlert("They replied STOP: no more promos to this number.", "Yes, stop")).isConfirmed) patch(l, "opt_out"); }}>STOP</Button>
                    )}
                    {l.optedOutAt && l.consentAt && <Button size="sm" variant="outline" onClick={() => patch(l, "opt_in_undo")}>Undo STOP</Button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view === "all" && pages > 1 && (
        <div className="flex justify-end gap-2 items-center text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>{page} / {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
