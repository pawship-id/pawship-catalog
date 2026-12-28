import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * LL-046 (PLAN §0, §3a): share-link analytics stay on the website when the pet
 * lives in Buloo. Keyed by the public slug, because `GET /pets/by-share-slug`
 * returns no ids; the share route / migration fill in who owns it, so a
 * sign-up through the link can be credited (referredBy).
 */
export interface IPetShareStat extends Document {
  slug: string;
  bulooPetId?: string;
  bulooCustomerId?: string;
  /** website account of the owner (referral credit) */
  ownerUserId?: Types.ObjectId;
  views: number;
  signups: number;
}

const PetShareStatSchema = new Schema<IPetShareStat>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    bulooPetId: { type: String, index: true },
    bulooCustomerId: { type: String },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User" },
    views: { type: Number, default: 0 },
    signups: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const PetShareStat =
  (mongoose.models.PetShareStat as mongoose.Model<IPetShareStat>) ||
  mongoose.model<IPetShareStat>("PetShareStat", PetShareStatSchema, "pet_share_stats");
export default PetShareStat;
