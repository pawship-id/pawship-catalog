/**
 * Masks personal data before it goes to logs (Vercel logs are visible to the
 * whole team). sa***@gmail.com · +62812****890.
 */
export const maskEmail = (e?: string | null) => {
  if (!e || !e.includes("@")) return "***";
  const [user, domain] = e.split("@");
  return `${user.slice(0, 2)}***@${domain}`;
};

export const maskPhone = (p?: string | null) => (p && p.length > 9 ? `${p.slice(0, 6)}****${p.slice(-3)}` : "****");

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

/** Any email address inside a text (an error message, a mail server reply) is masked. */
export const maskEmailsIn = (text: unknown) => String(text ?? "").replace(EMAIL_RE, (m) => maskEmail(m));
