import mongoose, { Schema, Document, Types } from "mongoose";
import bcrypt from "bcryptjs";
import softDelete from "mongoose-delete";
import crypto from "crypto";

// Profile interfaces based on role
export interface IResellerProfile {
  businessName?: string;
  businessType?: "offline shop" | "online store" | "groomer" | "reseller";
  socialMedia?: {
    instagram?: string;
    youtube?: string;
    tiktok?: string;
  };
  shippingAddress?: {
    address?: string;
    country?: string;
    city?: string;
    district?: string;
    zipCode?: string;
  };
  taxLegalInfo?: string; // Optional, hidden for now
  remarks?: string; // For internal use
}

export interface IRetailProfile {
  shippingAddress?: {
    address?: string;
    country?: string;
    city?: string;
    district?: string;
    zipCode?: string;
  };
  remarks?: string; // For internal use
}

export interface IUser extends Document {
  fullName: string;
  phoneNumber: string;
  email: string;
  password?: string;
  confirmPassword?: string;
  role: "admin" | "reseller" | "retail";
  resellerCategoryId?: Types.ObjectId;
  resellerProfile?: IResellerProfile;
  retailProfile?: IRetailProfile;
  deleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  /** LL-040: set when the email OTP is entered correctly */
  emailVerifiedAt?: Date;
  /** LL-045: set when the customer sent the PAW-code from this WhatsApp number */
  phoneVerifiedAt?: Date;
  /** LL-046: Buloo customer this account is linked to (rule K1: email matches Buloo, or WhatsApp verified) */
  bulooCustomerId?: string;
  /** why the Buloo link is on hold: the shop must add/fix the customer's email (or verify WA) */
  bulooLinkIssue?: "email_mismatch" | "duplicate_phone" | "email_taken" | "customer_removed";
  /** a profile change did not reach Buloo yet (sent again on the next profile open) */
  bulooSyncPending?: boolean;
  /** Buloo pets the user removed on the website: not brought back by the pet sync */
  hiddenBulooPetIds?: string[];
  /** signed up through a shared pet link (pawship.id/<pet>): who gets the referral credit */
  referredBy?: { petId?: Types.ObjectId; bulooPetId?: string; userId?: Types.ObjectId; at: Date };
}

const UserSchema = new Schema<IUser>(
  {
    fullName: {
      type: String,
      required: [true, "Please input a full name"],
    },
    phoneNumber: {
      type: String,
      index: true, // looked up on every login (findUserByPhone)
      required: [true, "Please input a phone number"],
      maxLength: [25, "Phone number cannot exceed 25 characters"],
    },
    email: {
      type: String,
      required: [true, "Please input an email"],
      match: [/.+@.+\..+/, "Invalid email format"],
      unique: true,
    },
    // LL-040: optional — customers log in with an email code. Admins and
    // older accounts keep their password.
    password: {
      type: String,
      required: false,
      minlength: [6, "Password must be at least 6 characters long"],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ["admin", "reseller", "retail"],
        message: "Role must be one of: admin, reseller, or retail",
      },
      default: "retail",
    },
    resellerCategoryId: {
      type: Schema.Types.ObjectId,
      ref: "ResellerCategory",
      required: false,
    },
    resellerProfile: {
      businessName: { type: String },
      businessType: {
        type: String,
        enum: ["offline shop", "online store", "groomer", "reseller"],
      },
      socialMedia: {
        instagram: { type: String },
        youtube: { type: String },
        tiktok: { type: String },
      },
      shippingAddress: {
        address: { type: String },
        country: { type: String },
        city: { type: String },
        district: { type: String },
        zipCode: { type: String },
      },
      taxLegalInfo: { type: String },
      remarks: { type: String },
    },
    retailProfile: {
      shippingAddress: {
        address: { type: String },
        country: { type: String },
        city: { type: String },
        district: { type: String },
        zipCode: { type: String },
      },
      remarks: { type: String },
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    emailVerifiedAt: { type: Date },
    phoneVerifiedAt: { type: Date },
    bulooCustomerId: { type: String },
    bulooLinkIssue: { type: String, enum: ["email_mismatch", "duplicate_phone", "email_taken", "customer_removed"] },
    bulooSyncPending: { type: Boolean },
    hiddenBulooPetIds: { type: [String], default: undefined },
    referredBy: {
      petId: { type: Schema.Types.ObjectId, ref: "Pet" },
      /** BULOO_DATA_SOURCE=buloo: the shared pet's Buloo id */
      bulooPetId: { type: String },
      userId: { type: Schema.Types.ObjectId, ref: "User" },
      at: { type: Date },
    },
  },
  {
    timestamps: true,
  },
);

// mongoose-delete plugin for soft delete
UserSchema.plugin(softDelete, {
  deletedAt: true,
  deletedBy: true,
  overrideMethods: "all",
});

UserSchema.virtual("confirmPassword")
  .get(function () {
    // @ts-ignore
    return this._confirmPassword;
  })
  .set(function (value) {
    // @ts-ignore
    this._confirmPassword = value;
  });

// middleware to encrypt passwords before they are stored
UserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) {
    return next();
  }

  if (!this.confirmPassword) {
    return next(
      this.invalidate("confirmPassword", "Please input a confirm password"),
    );
  }

  if (this.password !== this.confirmPassword) {
    return next(this.invalidate("confirmPassword", "Passwords do not match"));
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// method to create password reset token
UserSchema.methods.createPasswordResetToken = function () {
  // create random token
  const resetToken = crypto.randomBytes(32).toString("hex");

  // encrypt tokens before storing them in the database (optional)
  this.passwordResetToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  // set an expiration date (e.g., 1 hour from now)
  this.passwordResetExpires = Date.now() + 60 * 60 * 1000;

  // return the original unencrypted token to be sent via email.
  return resetToken;
};

UserSchema.virtual("resellerSchema", {
  ref: "ResellerCategory",
  localField: "resellerCategoryId",
  foreignField: "_id",
  justOne: true,
});

UserSchema.set("toObject", { virtuals: true });
UserSchema.set("toJSON", { virtuals: true });

const User = mongoose.models.User || mongoose.model("User", UserSchema);

export default User;
