import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * Someone who took the free checklist on /ebooks/panduan-pawrent-baru.
 * One row per WhatsApp number (+62…), the key Pawship uses to match people
 * with shop users and Buloo customers.
 */
export interface IEbookLead extends Document {
  whatsapp: string;
  name: string;
  city: string;
  pet: { species: "dog"; age: string };
  /** latest choice of "Kirimi aku tips dan promo Pawship" */
  marketingConsent: boolean;
  /** when they last ticked the box */
  consentAt?: Date;
  /** replied STOP (set by staff); no promos after this until they tick the box again */
  optedOutAt?: Date;
  /** server's end of the Rp 49.000 offer when they took the checklist */
  offerEndsAt?: Date | null;
  reminderSentAt?: Date;
  source: Record<string, string>;
  /** shop account with the same number, if any */
  userId?: Types.ObjectId;
  submissions: number;
  lastSubmittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EbookLeadSchema = new Schema<IEbookLead>(
  {
    whatsapp: { type: String, required: true, unique: true },
    name: { type: String, required: true, maxlength: 80 },
    city: { type: String, required: true, maxlength: 60 },
    pet: { species: { type: String, default: "dog" }, age: String },
    marketingConsent: { type: Boolean, default: false, index: true },
    consentAt: Date,
    optedOutAt: Date,
    offerEndsAt: { type: Date, default: null, index: true },
    reminderSentAt: Date,
    source: { type: Schema.Types.Mixed, default: {} },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    submissions: { type: Number, default: 1 },
    lastSubmittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
EbookLeadSchema.index({ createdAt: -1 });

const EbookLead =
  (mongoose.models.EbookLead as mongoose.Model<IEbookLead>) || mongoose.model<IEbookLead>("EbookLead", EbookLeadSchema, "ebook_leads");
export default EbookLead;
