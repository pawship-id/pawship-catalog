"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Copy, MessageCircle, Plus, RefreshCw, Search } from "lucide-react";
import { showConfirmAlert, showErrorAlert, showSuccessAlert } from "@/lib/helpers/sweetalert2";
import { EBOOK_PRICE, MESSAGES, ORDER_STATUSES, STATUS_LABEL, rupiah, waLink, type OrderStatus } from "@/lib/ebook-shared";
import { formatPhone } from "@/lib/phone";

type Order = {
  _id: string;
  orderId: string;
  customer: { name: string; whatsapp: string; email: string; city?: string };
  total: number;
  offerEndsAt?: string | null;
  status: OrderStatus;
  history: { status: string; at: string; by?: string; note?: string }[];
  paidAt?: string;
  paidBy?: string;
  paymentRef?: string;
  staffNote?: string;
  download: { expiresAt: string; count: number; lastAt?: string } | null;
  emailSentAt?: string;
  source?: Record<string, string>;
  createdBy: "page" | "staff";
  createdAt: string;
};

const TONE: Record<OrderStatus, string> = {
  waiting_payment: "bg-gray-100 text-gray-700",
  waiting_check: "bg-amber-100 text-amber-800",
  waiting_confirmation: "bg-blue-100 text-blue-800",
  paid: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};
const when = (d?: string) => (d ? new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "–");

async function api(url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.message || `Request failed (${r.status})`);
  return j;
}

export default function EbookOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [counts, setCounts] = useState<Record<string, { n: number; sum: number }>>({});
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("waiting_check");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<Order | null>(null);
  const [linkFor, setLinkFor] = useState<{ order: Order; link: string; emailed: boolean; emailError: string | null; fileReady: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ page: String(page) });
      if (query) sp.set("q", query);
      if (status !== "all") sp.set("status", status);
      const j = await api(`/api/admin/ebooks/orders?${sp}`);
      setOrders(j.data);
      setCounts(j.counts);
      setPages(j.pagination.totalPages || 1);
    } catch (e: any) {
      showErrorAlert("Error", e.message);
    } finally {
      setLoading(false);
    }
  }, [page, query, status]);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (o: Order, body: Record<string, unknown>) => {
    const j = await api(`/api/admin/ebooks/orders/${o._id}`, { method: "PATCH", body: JSON.stringify(body) });
    if (j.link) setLinkFor({ order: j.data, link: j.link, emailed: j.emailed, emailError: j.emailError, fileReady: j.fileReady });
    await load();
    return j;
  };

  const paidSum = counts.paid?.sum ?? 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(["waiting_check", "waiting_payment", "paid", "cancelled"] as OrderStatus[]).map((s) => (
          <button key={s} onClick={() => { setStatus(s); setPage(1); }} className={`text-left rounded-lg border p-3 ${status === s ? "border-primary ring-1 ring-primary" : ""}`}>
            <div className="text-xs text-gray-500">{STATUS_LABEL[s]}</div>
            <div className="text-2xl font-bold">{counts[s]?.n ?? 0}</div>
            {s === "paid" && <div className="text-xs text-gray-500">{rupiah(paidSum)}</div>}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <form className="relative flex-1 min-w-[220px]" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); if (q.trim()) setStatus("all"); }}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input className="pl-9" placeholder="Order code (PB-…), name, WhatsApp or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select className="h-9 rounded-md border px-3 text-sm" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="all">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <Button variant="outline" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4 mr-1" />Chat order</Button>
      </div>

      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="p-3">Code</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3">Made</th><th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="p-6 text-center text-gray-500">Loading…</td></tr>}
            {!loading && !orders.length && <tr><td colSpan={6} className="p-6 text-center text-gray-500">No orders</td></tr>}
            {!loading && orders.map((o) => (
              <FragmentRow key={o._id} o={o} open={open === o._id} onToggle={() => setOpen(open === o._id ? null : o._id)} onPay={() => setPaying(o)} act={act} />
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex justify-end gap-2 items-center text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>{page} / {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}

      <MarkPaidDialog order={paying} onClose={() => setPaying(null)} onConfirm={async (paymentRef, sendEmail) => { await act(paying!, { action: "mark_paid", paymentRef, sendEmail }); setPaying(null); }} />
      <LinkDialog data={linkFor} onClose={() => setLinkFor(null)} />
      <CreateDialog open={creating} onClose={() => setCreating(false)} onDone={() => { setCreating(false); setStatus("waiting_check"); load(); }} />
    </div>
  );
}

function FragmentRow({ o, open, onToggle, onPay, act }: { o: Order; open: boolean; onToggle: () => void; onPay: () => void; act: (o: Order, b: Record<string, unknown>) => Promise<any> }) {
  const run = async (label: string, body: Record<string, unknown>) => {
    const ok = await showConfirmAlert(`${label} ${o.orderId}?`, `Yes, ${label.toLowerCase()}`);
    if (!ok.isConfirmed) return;
    try {
      await act(o, body);
      if (!("sendEmail" in body)) showSuccessAlert("Done", `${o.orderId} updated`);
    } catch (e: any) {
      showErrorAlert("Error", e.message);
    }
  };
  const wa = (msg: string) => window.open(waLink(o.customer.whatsapp, msg), "_blank", "noopener");
  const open_ = o.status !== "paid" && o.status !== "cancelled";
  return (
    <>
      <tr className="border-t align-top">
        <td className="p-3 font-mono font-semibold"><button onClick={onToggle} className="underline-offset-2 hover:underline">{o.orderId}</button>{o.createdBy === "staff" && <div className="text-xs text-gray-500 font-sans">chat order</div>}</td>
        <td className="p-3">
          <div className="font-medium">{o.customer.name}</div>
          <div className="text-gray-500">{formatPhone(o.customer.whatsapp)}</div>
          <div className="text-gray-500 break-all">{o.customer.email}</div>
        </td>
        <td className="p-3 font-semibold whitespace-nowrap">{rupiah(o.total)}{o.total === EBOOK_PRICE.today && <div className="text-xs font-normal text-gray-500">24-hour price</div>}</td>
        <td className="p-3"><Badge className={`${TONE[o.status]} border-0`}>{STATUS_LABEL[o.status]}</Badge></td>
        <td className="p-3 whitespace-nowrap text-gray-600">{when(o.createdAt)}</td>
        <td className="p-3">
          <div className="flex flex-wrap gap-2 justify-end">
            {open_ && <Button size="sm" onClick={onPay}>Mark paid</Button>}
            {o.status === "paid" && <Button size="sm" variant="outline" onClick={() => run("New download link for", { action: "new_link", sendEmail: true })}>New link</Button>}
            <Button size="sm" variant="outline" onClick={onToggle}>{open ? "Less" : "More"}</Button>
          </div>
        </td>
      </tr>
      {open && (
        <tr className="bg-gray-50/60">
          <td colSpan={6} className="p-4">
            <div className="grid md:grid-cols-3 gap-4 text-sm">
              <div className="space-y-1">
                <div className="font-semibold">Payment</div>
                <div>Paid: {when(o.paidAt)} {o.paidBy && `by ${o.paidBy}`}</div>
                <div>Reference: {o.paymentRef || "–"}</div>
                <div>Offer ended: {when(o.offerEndsAt || undefined)}</div>
                <div>Download link: {o.download ? `${o.download.count} downloads, valid until ${when(o.download.expiresAt)}` : "–"}</div>
                <div>Email sent: {when(o.emailSentAt)}</div>
                <div>Source: {[o.source?.utm_source, o.source?.utm_medium].filter(Boolean).join(" / ") || o.source?.page || "–"}</div>
              </div>
              <div className="space-y-1">
                <div className="font-semibold">History</div>
                {o.history.map((h, i) => (
                  <div key={i} className="text-gray-600">{when(h.at)} · {STATUS_LABEL[h.status as OrderStatus] ?? h.status}{h.by && ` · ${h.by}`}{h.note && ` · ${h.note}`}</div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="font-semibold">WhatsApp</div>
                <div className="flex flex-wrap gap-2">
                  {open_ && <Button size="sm" variant="outline" onClick={() => wa(MESSAGES.proofReceived(o.customer.name))}><MessageCircle className="h-4 w-4 mr-1" />Proof received</Button>}
                  {open_ && <Button size="sm" variant="outline" onClick={() => wa(MESSAGES.notFound(o.customer.name, o.orderId))}><MessageCircle className="h-4 w-4 mr-1" />Payment not found</Button>}
                  {open_ && <Button size="sm" variant="outline" onClick={() => wa(MESSAGES.noProof(o.customer.name, o.orderId, o.total))}><MessageCircle className="h-4 w-4 mr-1" />No proof yet</Button>}
                  {!open_ && <Button size="sm" variant="outline" onClick={() => wa("")}><MessageCircle className="h-4 w-4 mr-1" />Open chat</Button>}
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {open_ && <Button size="sm" variant="outline" className="text-red-600" onClick={() => run("Cancel", { action: "cancel" })}>Cancel order</Button>}
                  {!open_ && <Button size="sm" variant="outline" onClick={() => run("Reopen", { action: "reopen" })}>Reopen</Button>}
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function MarkPaidDialog({ order, onClose, onConfirm }: { order: Order | null; onClose: () => void; onConfirm: (ref: string, email: boolean) => Promise<void> }) {
  const [ref, setRef] = useState("");
  const [email, setEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setRef(""); setEmail(true); }, [order]);
  if (!order) return null;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark {order.orderId} paid</DialogTitle>
          <DialogDescription>
            Check in the bank or QRIS app that <b>{rupiah(order.total)}</b> really arrived, at the right time, with this order. A screenshot is not proof: the store QRIS is shared with other sales.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium">Bank / QRIS reference you checked</label>
            <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. QRIS ref 123456, 23/12 14.05" />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />Also email the download link to {order.customer.email}</label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Back</Button>
          <Button disabled={!ref.trim() || busy} onClick={async () => { setBusy(true); try { await onConfirm(ref.trim(), email); } catch (e: any) { showErrorAlert("Error", e.message); } finally { setBusy(false); } }}>{busy ? "Saving…" : "Money arrived: mark paid"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LinkDialog({ data, onClose }: { data: { order: Order; link: string; emailed: boolean; emailError: string | null; fileReady: boolean } | null; onClose: () => void }) {
  if (!data) return null;
  const { order, link } = data;
  const msg = MESSAGES.paid(order.customer.name, link);
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Download link for {order.orderId}</DialogTitle>
          <DialogDescription>It is shown only now. Valid 7 days, 20 downloads. You can make a new one later (the old one then stops).</DialogDescription>
        </DialogHeader>
        {!data.fileReady && <div className="rounded-md bg-red-50 text-red-800 text-sm p-3">The paid PDF is not set up on the server yet (EBOOK_PANDUAN_CLOUDINARY_ID or EBOOK_PANDUAN_PDF_PATH), so this link shows &quot;bukunya lagi disiapkan&quot;. Tell the developer before sending it.</div>}
        <div className="flex gap-2">
          <Input readOnly value={link} onFocus={(e) => e.target.select()} />
          <Button variant="outline" onClick={() => navigator.clipboard.writeText(link)}><Copy className="h-4 w-4" /></Button>
        </div>
        <div className="text-sm">
          {data.emailed ? <span className="text-green-700">Email sent to {order.customer.email}.</span> : data.emailError ? <span className="text-red-700">Email failed: {data.emailError}. Send it on WhatsApp.</span> : <span className="text-gray-600">No email sent.</span>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={() => window.open(waLink(order.customer.whatsapp, msg), "_blank", "noopener")}><MessageCircle className="h-4 w-4 mr-1" />Send on WhatsApp</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: "", whatsapp: "", email: "", total: String(EBOOK_PRICE.today), note: "" });
  const [busy, setBusy] = useState(false);
  if (!open) return null;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Order from the WhatsApp chat</DialogTitle>
          <DialogDescription>For someone who ordered in the chat, e.g. their 24 hours were still running but the page showed Rp 199.000 on another device. The order gets a PB code; mark it paid after the money arrives.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Input placeholder="Name" value={f.name} onChange={set("name")} />
          <Input placeholder="WhatsApp (0812…)" value={f.whatsapp} onChange={set("whatsapp")} />
          <Input placeholder="Email" type="email" value={f.email} onChange={set("email")} />
          <select className="h-9 rounded-md border px-3 text-sm" value={f.total} onChange={set("total")}>
            <option value={EBOOK_PRICE.today}>{rupiah(EBOOK_PRICE.today)} (24-hour price still running)</option>
            <option value={EBOOK_PRICE.normal}>{rupiah(EBOOK_PRICE.normal)} (normal price)</option>
          </select>
          <Input placeholder="Note (optional)" value={f.note} onChange={set("note")} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Back</Button>
          <Button disabled={busy} onClick={async () => {
            setBusy(true);
            try {
              const j = await api("/api/admin/ebooks/orders", { method: "POST", body: JSON.stringify({ ...f, total: Number(f.total) }) });
              showSuccessAlert("Order made", `Code ${j.data.orderId}`);
              setF({ name: "", whatsapp: "", email: "", total: String(EBOOK_PRICE.today), note: "" });
              onDone();
            } catch (e: any) {
              showErrorAlert("Error", e.message);
            } finally {
              setBusy(false);
            }
          }}>Make order</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
