/**
 * Buloo link (LL-046) — STUB.
 *
 * O-12 (open): Buloo's customer API (find a customer by WhatsApp number →
 * pets, membership, grooming quota, stamps) is not available to this repo
 * yet. Until it is, this returns null and the welcome screen shows only the
 * pets saved in this app.
 *
 * Rule that must stay when this is implemented (K1, 23 Dec 2026): Buloo data
 * may be used for an account ONLY when one of these is proven:
 *   (a) the email code was correct AND that email is the Buloo customer's email, or
 *   (b) the WhatsApp number is verified (user.phoneVerifiedAt is set).
 * Always go through `linkBulooCustomer`, never use `findBulooCustomerByPhone`'s
 * result on its own.
 */
export type BulooCustomer = {
  customerId: string;
  name: string;
  /** used for rule (a); Buloo may not have one */
  email?: string | null;
  pets: { name: string; photoUrl?: string }[];
};

/** Raw lookup. Buloo tidies the number format itself (K6). Do not show the result without `linkBulooCustomer`. */
export async function findBulooCustomerByPhone(_phoneE164: string): Promise<BulooCustomer | null> {
  if (!process.env.BULOO_API_URL) return null;
  // TODO(O-12): call Buloo once the endpoint and auth are agreed.
  return null;
}

const sameEmail = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Returns the Buloo customer for this number only when rule (a) or (b) holds,
 * otherwise null. Never throws: a Buloo outage must not block login.
 */
export async function linkBulooCustomer(opts: {
  phone: string;
  /** email whose code was just proven (or a verified email on the account) */
  verifiedEmail?: string | null;
  phoneVerified: boolean;
}): Promise<BulooCustomer | null> {
  if (!opts.phone || (!opts.phoneVerified && !opts.verifiedEmail)) return null;
  const customer = await findBulooCustomerByPhone(opts.phone).catch(() => null);
  if (!customer) return null;
  if (opts.phoneVerified) return customer; // (b)
  if (sameEmail(customer.email, opts.verifiedEmail)) return customer; // (a)
  return null;
}
