/**
 * WhatsApp number normalisation (LL-007). Safe on server and client.
 *
 * Indonesian input in any common shape becomes E.164:
 *   "0812 3456 7890" · "812-3456-7890" · "62812…" · "+62 812…" → "+6281234567890"
 * Input that starts with "+" and another country code is kept as typed
 * (visitors outside Indonesia, open question O-4).
 */
export function normalizePhone(input: string, defaultCountryCode = "62"): string | null {
  if (!input) return null;
  const raw = String(input).trim();
  const hasPlus = raw.startsWith("+") || raw.startsWith("00");
  let digits = raw.replace(/\D/g, "");
  if (raw.startsWith("00")) digits = digits.slice(2);

  if (!hasPlus) {
    if (digits.startsWith(defaultCountryCode)) {
      // already has the country code
    } else if (digits.startsWith("0")) {
      digits = defaultCountryCode + digits.slice(1);
    } else {
      digits = defaultCountryCode + digits;
    }
  }

  // Indonesian mobile numbers: +62 8xx, 9–13 digits after the 62
  if (digits.startsWith("62")) {
    const rest = digits.slice(2).replace(/^0+/, "");
    if (!/^8\d{8,12}$/.test(rest)) return null;
    return `+62${rest}`;
  }

  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

/** "+6281234567890" → "+62 812-3456-7890" (display only). */
export function formatPhone(e164: string): string {
  const m = /^\+62(\d{3})(\d{4})(\d+)$/.exec(e164 || "");
  if (!m) return e164;
  return `+62 ${m[1]}-${m[2]}-${m[3]}`;
}
