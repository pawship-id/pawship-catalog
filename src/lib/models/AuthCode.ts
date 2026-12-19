import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * LL-042: one email OTP request. The code and the one-time login token are
 * stored only as hashes. Documents expire on their own (TTL on `expiresAt`).
 */
export interface IOtpCode extends Document {
  email: string;
  phone: string;
  purpose: "login" | "signup";
  name?: string;
  userId?: Types.ObjectId;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  verifiedAt?: Date;
  loginTokenHash?: string;
  loginTokenExpiresAt?: Date;
  consumedAt?: Date;
  ip?: string;
}

const OtpCodeSchema = new Schema<IOtpCode>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true },
    purpose: { type: String, enum: ["login", "signup"], required: true },
    name: { type: String },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    verifiedAt: { type: Date },
    loginTokenHash: { type: String, index: true, sparse: true },
    loginTokenExpiresAt: { type: Date },
    consumedAt: { type: Date },
    ip: { type: String },
  },
  { timestamps: true },
);
// keep a day for the audit trail, then drop
OtpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 });

/**
 * LL-045: "send PAW-1234 from your WhatsApp". Verified when the inbound
 * WhatsApp webhook sees the code coming from the same number.
 */
export interface IWaVerification extends Document {
  userId: Types.ObjectId;
  phone: string;
  code: string;
  expiresAt: Date;
  verifiedAt?: Date;
}

const WaVerificationSchema = new Schema<IWaVerification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    phone: { type: String, required: true },
    code: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    verifiedAt: { type: Date },
  },
  { timestamps: true },
);
WaVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 7 });

/** LL-047: fixed-window counters for rate limits (works across serverless instances). */
export interface IRateLimit extends Document {
  key: string;
  count: number;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<IRateLimit>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpCode = (mongoose.models.OtpCode as mongoose.Model<IOtpCode>) || mongoose.model<IOtpCode>("OtpCode", OtpCodeSchema, "auth_otp_codes");
export const WaVerification =
  (mongoose.models.WaVerification as mongoose.Model<IWaVerification>) ||
  mongoose.model<IWaVerification>("WaVerification", WaVerificationSchema, "auth_wa_verifications");
export const RateLimit =
  (mongoose.models.RateLimit as mongoose.Model<IRateLimit>) || mongoose.model<IRateLimit>("RateLimit", RateLimitSchema, "rate_limits");
