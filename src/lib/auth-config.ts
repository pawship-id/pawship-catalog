/**
 * Login settings shared by server and client.
 *
 * WhatsApp verification (LL-045) needs a paid WhatsApp provider to receive
 * the customer's PAW-code. Until Pawship picks one (O-11) it is OFF and the
 * email code is the only verification. Turn it back on with
 * NEXT_PUBLIC_WA_VERIFICATION=1 once the inbound webhook is connected.
 */
export const WA_VERIFICATION = process.env.NEXT_PUBLIC_WA_VERIFICATION === "1";
