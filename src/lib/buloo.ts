/**
 * Buloo link (LL-046) — STUB.
 *
 * O-12 (open): Buloo's customer API (find a customer by WhatsApp number →
 * pets, membership, grooming quota, stamps) is not available to this repo
 * yet. Until it is, this returns null and the welcome screen shows only the
 * pets saved in this app.
 *
 * Rule that must stay when this is implemented: call it ONLY after the
 * customer's WhatsApp number is verified (user.phoneVerifiedAt is set).
 */
export type BulooCustomer = {
  customerId: string;
  name: string;
  pets: { name: string; photoUrl?: string }[];
};

export async function findBulooCustomerByPhone(_phoneE164: string): Promise<BulooCustomer | null> {
  if (!process.env.BULOO_API_URL) return null;
  // TODO(O-12): call Buloo once the endpoint and auth are agreed.
  return null;
}
