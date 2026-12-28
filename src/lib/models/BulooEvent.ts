import mongoose, { Schema, Document } from "mongoose";

/**
 * LL-046 (PLAN §2c): Buloo webhook events received (a delivery can come more
 * than once). `processedAt` empty + `error` = failed, handled again on Buloo's
 * retry. Kept 30 days (TTL on receivedAt).
 */
export interface IBulooEvent extends Document {
  eventId: string;
  type: string;
  occurredAt?: Date;
  receivedAt: Date;
  processedAt?: Date;
  error?: string;
}

const BulooEventSchema = new Schema<IBulooEvent>({
  eventId: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  occurredAt: { type: Date },
  receivedAt: { type: Date, default: Date.now, expires: 30 * 86400 },
  processedAt: { type: Date },
  error: { type: String, maxlength: 300 },
});

const BulooEvent =
  (mongoose.models.BulooEvent as mongoose.Model<IBulooEvent>) || mongoose.model<IBulooEvent>("BulooEvent", BulooEventSchema, "buloo_events");
export default BulooEvent;
