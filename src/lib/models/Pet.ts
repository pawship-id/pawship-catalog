import mongoose, { Schema, Document, Types } from "mongoose";
import { FUR_TYPES, PET_SIZES } from "@/lib/pets";

/**
 * A pawrent's pet (LL-052 "Meet your pet", review BO 19 Des P0-1 pet page).
 * The pet lives here AND in Buloo (LL-046, src/lib/buloo.ts): `bulooPetId`
 * connects the two. Shared fields (name, sex, breed, birth date, weight,
 * clothing size, allergies, vet) follow Buloo; the rest is website-only.
 * Grooms, stamps, membership and points come from Buloo and are NOT stored here.
 *
 * Privacy (03-p1-pawrent-experience): health, food and address are private.
 * Only `name`, `photo`, `breed`, `species`, `sex`, `size`, `personality`,
 * `loves` and the year of birth may appear on the public share card / page.
 */

export interface IPetVaccine {
  name: string;
  /** date it was given (required by Buloo; missing on vaccines saved before 28 Dec 2026) */
  given?: Date;
  /** next due date */
  due?: Date;
}

export interface IPet extends Document {
  ownerId: Types.ObjectId;
  name: string;
  species: "dog" | "cat";
  bulooPetId?: string;
  /** archived by staff in Buloo: hidden on the website */
  bulooArchived?: boolean;
  /** an edit did not reach Buloo yet (sent again when the pet is opened) */
  bulooSyncPending?: boolean;
  /** website-only fields (app profile, vaccines, meds, photo, slug, stats) copied to Buloo (migrate:to-buloo) */
  bulooMigratedAt?: Date;

  /** public link pawship.id/<slug>, made on first share */
  slug?: string;
  photo?: { url: string; publicId: string };
  breed?: string;
  sex?: "girl" | "boy";
  birthDate?: Date;
  weightKg?: number;
  size?: (typeof PET_SIZES)[number];
  furType?: (typeof FUR_TYPES)[number];
  personality: string[];
  loves: string[];
  careful: string[];
  note?: string;

  food: { main?: string; portion?: string; times: string[]; treats?: string };
  /** Walk times "07:30" (Mochi's day on the homescreen) */
  walks: string[];
  allergies: string[];
  severeAllergies?: string[];
  vaccines: IPetVaccine[];
  meds?: string;
  medsTime?: string;
  vet?: string;

  measurements: { neckCm?: number; chestCm?: number; backCm?: number };

  /** referral link stats (lead report) */
  share: { views: number; signups: number };
}

const PetSchema = new Schema<IPet>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    species: { type: String, enum: ["dog", "cat"], required: true },
    bulooPetId: { type: String },
    bulooArchived: { type: Boolean },
    bulooSyncPending: { type: Boolean },
    bulooMigratedAt: { type: Date },

    slug: { type: String, trim: true, lowercase: true },
    photo: { url: String, publicId: String },
    breed: { type: String, trim: true, maxlength: 60 },
    sex: { type: String, enum: ["girl", "boy"] },
    birthDate: { type: Date },
    weightKg: { type: Number, min: 0, max: 150 },
    size: { type: String, enum: PET_SIZES },
    furType: { type: String, enum: FUR_TYPES },
    personality: { type: [String], default: [] },
    loves: { type: [String], default: [] },
    careful: { type: [String], default: [] },
    note: { type: String, trim: true, maxlength: 300 },

    food: {
      main: { type: String, trim: true, maxlength: 80 },
      portion: { type: String, trim: true, maxlength: 40 },
      times: { type: [String], default: [] },
      treats: { type: String, trim: true, maxlength: 80 },
    },
    walks: { type: [String], default: [] },
    allergies: { type: [String], default: [] },
    severeAllergies: { type: [String], default: undefined },
    vaccines: { type: [{ name: { type: String, trim: true, maxlength: 120 }, given: Date, due: Date }], default: [] },
    meds: { type: String, trim: true, maxlength: 120 },
    medsTime: { type: String, trim: true, maxlength: 5 },
    vet: { type: String, trim: true, maxlength: 80 },

    measurements: {
      neckCm: { type: Number, min: 0, max: 200 },
      chestCm: { type: Number, min: 0, max: 300 },
      backCm: { type: Number, min: 0, max: 300 },
    },

    share: {
      views: { type: Number, default: 0 },
      signups: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

// one website pet per Buloo pet per owner (two syncs at once must not make a copy)
PetSchema.index({ ownerId: 1, bulooPetId: 1 }, { unique: true, partialFilterExpression: { bulooPetId: { $type: "string" } } });
PetSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { slug: { $type: "string" } } });

const Pet = (mongoose.models.Pet as mongoose.Model<IPet>) || mongoose.model<IPet>("Pet", PetSchema, "pets");
export default Pet;
