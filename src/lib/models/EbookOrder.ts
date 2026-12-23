import mongoose, { Schema, Document, Types } from "mongoose";
import type { OrderStatus } from "@/lib/ebook";

/**
 * E-book order from /ebooks/panduan-pawrent-baru (or made by staff for a
 * chat order). Paid with the shared store QRIS, so staff match the money to
 * `orderId` and mark it paid by hand. Kept apart from the shop's Order until
 * the book is sold in the pawship.id shop.
 */
export interface IEbookOrder extends Document {
  orderId: string;
  /** sha256 of the secret the page made for this order; null for staff-made orders */
  keyHash?: string | null;
  customer: { name: string; whatsapp: string; email: string; city?: string };
  items: { sku: string; name: string; price: number; qty: number }[];
  /** decided on the server when the order was first saved; never raised later */
  total: number;
  offerEndsAt?: Date | null;
  status: OrderStatus;
  history: { status: OrderStatus; at: Date; by?: string; note?: string }[];
  paidAt?: Date;
  paidBy?: string;
  /** bank / QRIS reference staff checked */
  paymentRef?: string;
  staffNote?: string;
  download?: { tokenHash: string; expiresAt: Date; count: number; lastAt?: Date; createdAt: Date };
  emailSentAt?: Date;
  source: Record<string, string>;
  createdBy: "page" | "staff";
  leadId?: Types.ObjectId;
  userId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const EbookOrderSchema = new Schema<IEbookOrder>(
  {
    orderId: { type: String, required: true, unique: true },
    keyHash: { type: String, default: null, select: false },
    customer: {
      name: { type: String, required: true, maxlength: 80 },
      whatsapp: { type: String, required: true, index: true },
      email: { type: String, required: true, maxlength: 120 },
      city: { type: String, maxlength: 60 },
    },
    items: [{ _id: false, sku: String, name: String, price: Number, qty: Number }],
    total: { type: Number, required: true, min: 0 },
    offerEndsAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["waiting_payment", "waiting_check", "waiting_confirmation", "paid", "cancelled"],
      default: "waiting_payment",
      index: true,
    },
    history: [{ _id: false, status: String, at: Date, by: String, note: String }],
    paidAt: Date,
    paidBy: String,
    paymentRef: { type: String, maxlength: 120 },
    staffNote: { type: String, maxlength: 500 },
    download: {
      type: { _id: false, tokenHash: { type: String, index: true }, expiresAt: Date, count: Number, lastAt: Date, createdAt: Date },
      default: undefined,
    },
    emailSentAt: Date,
    source: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: String, enum: ["page", "staff"], default: "page" },
    leadId: { type: Schema.Types.ObjectId, ref: "EbookLead" },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
EbookOrderSchema.index({ createdAt: -1 });

const EbookOrder =
  (mongoose.models.EbookOrder as mongoose.Model<IEbookOrder>) || mongoose.model<IEbookOrder>("EbookOrder", EbookOrderSchema, "ebook_orders");
export default EbookOrder;
