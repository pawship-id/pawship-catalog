/**
 * LL-046: rules that wait for a BO decision (kontrak Buloo 27 Des 2026, "aturan
 * menunggu BO"). Each is one constant so a decision is a one-line change.
 * No database or network imports: also used by client components.
 */
export const BULOO_RULES = {
  /** 1. A pet with a running membership may NOT be removed ("Hapus pet"): Buloo answers 409 pet_has_active_membership, the website explains it. */
  archiveWithActiveMembership: false,
  /** 2. BO refused "next due date only" (27 Dec 2026): every vaccine needs the date it was given, so the form asks for it. */
  vaccineNextDueOnly: false,
  /** 3. A phone change takes effect right after the OTP to the new number (no staff approval). */
  phoneChangeAfterOtp: true,
  /** 4. appProfile (tags, food, walks, note) is shown to staff read-only, never to other customers except personality/loves on the share page. */
  appProfileStaffOnly: true,
  /** XXS is not a Buloo clothing size: not offered in the pet size choices until BO decides. */
  offerXXS: false,
  /**
   * Coat type → the Buloo option to use, first one found wins. Pawship has each option twice
   * ("Long Hair" and "Bulu panjang", seen on staging 31 Dec 2026) and grooming prices hang on
   * one of them; BO picks the English ones. Change the order here when the shop keeps the other.
   */
  furTypeNames: { short: ["Short Hair", "Bulu pendek"], long: ["Long Hair", "Bulu panjang"] },
} as const;

/**
 * Where customer + pet data is read from and written to (PLAN §7):
 *  - "local": website collections (`pets`, `users` profile), copied to Buloo (the way since f7457ef);
 *  - "buloo": Buloo only, cached by Next (src/lib/buloo-data.ts) and refreshed by the webhook.
 * Server only (process.env).
 */
export const dataSource = (): "local" | "buloo" => (process.env.BULOO_DATA_SOURCE === "buloo" ? "buloo" : "local");
