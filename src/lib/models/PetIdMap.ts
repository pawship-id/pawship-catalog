import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * LL-046 (PLAN §5–§6): old website pet id / slug → Buloo pet, written by
 * `npm run migrate:to-buloo`. Used to redirect /pets/<mongoId> and an old
 * pawship.id/<slug> for at least 6 months.
 */
export interface IPetIdMap extends Document {
  mongoId: Types.ObjectId;
  bulooPetId: string;
  ownerUserId: Types.ObjectId;
  oldSlug?: string;
  newSlug?: string;
}

const PetIdMapSchema = new Schema<IPetIdMap>(
  {
    mongoId: { type: Schema.Types.ObjectId, required: true, unique: true },
    bulooPetId: { type: String, required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    oldSlug: { type: String, lowercase: true, trim: true },
    newSlug: { type: String, lowercase: true, trim: true },
  },
  { timestamps: true },
);
PetIdMapSchema.index({ oldSlug: 1 }, { partialFilterExpression: { oldSlug: { $type: "string" } } });

const PetIdMap = (mongoose.models.PetIdMap as mongoose.Model<IPetIdMap>) || mongoose.model<IPetIdMap>("PetIdMap", PetIdMapSchema, "pet_id_map");
export default PetIdMap;
