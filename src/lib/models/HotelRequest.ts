import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * Pet hotel stay request (design `hotel` / `hotelok`, owner update 15 Dec:
 * "Hotel is bookable in P1 as a request"). Staff confirm room and price on
 * WhatsApp; Buloo's hotel module takes over later.
 */
export interface IHotelRequest extends Document {
  ref: string;
  ownerId: Types.ObjectId;
  petIds: Types.ObjectId[];
  /** BULOO_DATA_SOURCE=buloo: the pets' Buloo ids (petIds stays empty) */
  bulooPetIds?: string[];
  /** pet names at the time of the request, for staff */
  petNames: string[];
    /** where the pet stays (STORE_BRANCHES key); missing on requests made before 30 Dec 2026 */
  branch?: "barat" | "timur";
  checkIn: Date;
  checkOut: Date;
  nights: number;
  carePlan: string[];
  notes?: string;
  status: "requested" | "confirmed" | "cancelled";
}

const HotelRequestSchema = new Schema<IHotelRequest>(
  {
    ref: { type: String, required: true, unique: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    petIds: [{ type: Schema.Types.ObjectId, ref: "Pet" }],
    bulooPetIds: { type: [String], default: undefined },
    petNames: [String],
    branch: { type: String, enum: ["barat", "timur"] },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, required: true },
    nights: { type: Number, required: true, min: 1, max: 60 },
    carePlan: [String],
    notes: { type: String, maxlength: 500 },
    status: { type: String, enum: ["requested", "confirmed", "cancelled"], default: "requested", index: true },
  },
  { timestamps: true },
);

const HotelRequest =
  (mongoose.models.HotelRequest as mongoose.Model<IHotelRequest>) ||
  mongoose.model<IHotelRequest>("HotelRequest", HotelRequestSchema, "hotel_requests");
export default HotelRequest;
