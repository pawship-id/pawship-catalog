import mongoose, { Schema, Document, Types } from "mongoose";

/**
 * LL-052: first pet from sign-up ("Meet your pet").
 * O-12 (open): pets may move to Buloo later; `bulooPetId` links them then.
 */
export interface IPet extends Document {
  ownerId: Types.ObjectId;
  name: string;
  species: "dog" | "cat";
  bulooPetId?: string;
}

const PetSchema = new Schema<IPet>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    species: { type: String, enum: ["dog", "cat"], required: true },
    bulooPetId: { type: String },
  },
  { timestamps: true },
);

const Pet = (mongoose.models.Pet as mongoose.Model<IPet>) || mongoose.model<IPet>("Pet", PetSchema, "pets");
export default Pet;
