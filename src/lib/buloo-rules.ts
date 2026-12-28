/**
 * LL-046: rules that wait for a BO decision (kontrak Buloo 27 Des 2026, "aturan
 * menunggu BO"). Each is one constant so a decision is a one-line change.
 * No database or network imports: also used by client components.
 */
export const BULOO_RULES = {
  /** 1. A pet with an active membership may be archived ("Hapus pet"). Buloo enforces this; the website only explains it. */
  archiveWithActiveMembership: true,
  /** 2. A vaccine may be saved with only the next due date (no "given" date). The website does not ask for the given date. */
  vaccineNextDueOnly: true,
  /** 3. A phone change takes effect right after the OTP to the new number (no staff approval). */
  phoneChangeAfterOtp: true,
  /** 4. appProfile (tags, food, walks, note) is shown to staff read-only, never to other customers except personality/loves on the share page. */
  appProfileStaffOnly: true,
  /** XXS is not a Buloo clothing size: not offered in the pet size choices until BO decides. */
  offerXXS: false,
} as const;

/**
 * Where customer + pet data is read from and written to (PLAN §7):
 *  - "local": website collections (`pets`, `users` profile), copied to Buloo (the way since f7457ef);
 *  - "buloo": Buloo only, cached by Next (src/lib/buloo-data.ts) and refreshed by the webhook.
 * Server only (process.env).
 */
export const dataSource = (): "local" | "buloo" => (process.env.BULOO_DATA_SOURCE === "buloo" ? "buloo" : "local");
