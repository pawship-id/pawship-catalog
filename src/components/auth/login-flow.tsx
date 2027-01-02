"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { ChevronLeft, Eye, EyeOff } from "lucide-react";
import { useT } from "@/context/LanguageContext";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { waLink } from "@/lib/helpers/storefront";
import { FIRST_GROOM_PROMO } from "@/lib/data/services";
import { WA_VERIFICATION } from "@/lib/auth-config";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import FurField from "@/components/pets/fur-field";
import { parseWeight, type FurType } from "@/lib/pets";

/**
 * Log in / sign up (LL-044, LL-050 … LL-053), one page, one step at a time:
 *   phone → (registered) email | (new) name + email → 6-digit email code →
 *   WhatsApp verification (can be skipped) → welcome back | first pet → done.
 * Nothing personal is shown before the email code is right.
 */
type Step = "phone" | "email" | "signup" | "otp" | "wa" | "pet" | "welcome" | "done" | "password";

/** Only same-site paths (bug fix: the old page sent users to any callbackUrl, an open redirect). */
const safeCallback = (raw: string | null) => (raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/login") ? raw : "/");

const BTN = "flex h-12 w-full items-center justify-center rounded-full bg-coral text-[15px] font-extrabold text-white disabled:opacity-50";
const H1 = "mb-2 mt-1 font-display text-[28px] font-extrabold leading-[1.08] tracking-[-.02em] text-ink";
const LEAD = "mb-4 text-sm leading-relaxed text-ink-3";
const LABEL = "mb-1.5 block text-[13px] font-extrabold text-ink";
const INPUT =
  "h-[52px] w-full rounded-2xl border-[1.5px] border-line bg-white px-3.5 text-base font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#ab9f9c] focus:border-coral focus:shadow-[0_0_0_3px_#F8DCD9]";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.json().catch(() => ({ success: false, code: "server_error" }));
}

export default function LoginFlow() {
  const t = useT();
  const params = useSearchParams();
  const callbackUrl = safeCallback(params.get("callbackUrl"));
  const { update } = useSession();

  const [step, setStep] = useState<Step>(params.get("staff") ? "password" : "phone"); // staff log in with a password (/login?staff=1)
  const [history, setHistory] = useState<Step[]>([]);
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState(""); // normalised +62…
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [firstName, setFirstName] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [pets, setPets] = useState<string[]>([]);

  const go = (next: Step, remember = true) => {
    setError(null);
    if (remember) setHistory((h) => [...h, step]);
    setStep(next);
  };
  const back = () => {
    setError(null);
    setHistory((h) => {
      const prev = h[h.length - 1];
      if (prev) setStep(prev);
      return h.slice(0, -1);
    });
  };

  // resend countdown
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  const errText = (res: any): string => {
    const c = res?.code as string;
    if (c === "bad_phone") return t("login.badPhone");
    if (c === "bad_email") return t("login.badEmail");
    if (c === "bad_name") return t("login.badName");
    if (c === "wrong_code") return t("err.wrong_code", { left: res.attemptsLeft ?? 0 });
    if (c === "cooldown") return t("err.cooldown", { s: res.retryIn ?? 45 });
    const key = `err.${c}` as MessageKey;
    const s = t(key);
    return s === key ? t("login.error") : s;
  };

  /* 1. phone */
  const submitPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = normalizePhone(phoneInput);
    if (!n) return setError(t("login.badPhone"));
    setBusy(true);
    const res = await post("/api/auth/phone/check", { phone: n });
    setBusy(false);
    if (!res.success) return setError(errText(res));
    setPhone(res.normalized);
    go(res.registered ? "email" : "signup");
  };

  /* 2. email (+ name) → send code */
  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (step === "signup" && !name.trim()) return setError(t("login.badName"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError(t("login.badEmail"));
    setBusy(true);
    const res = await post("/api/auth/otp/request", { phone, email: email.trim(), name: step === "signup" || isNew ? name.trim() : undefined });
    setBusy(false);
    if (!res.success) return setError(errText(res));
    setIsNew(res.purpose === "signup");
    setResendIn(res.resendIn ?? 45);
    setCode("");
    if (step !== "otp") go("otp");
  };

  /* 3. code → session */
  const verify = async (e?: React.FormEvent, typed?: string) => {
    e?.preventDefault();
    const value = typed ?? code;
    if (value.length !== 6 || busy) return;
    setBusy(true);
    const res = await post("/api/auth/otp/verify", { email: email.trim(), code: value });
    if (!res.success) {
      setBusy(false);
      setCode("");
      return setError(errText(res));
    }
    const signed = await signIn("email-otp", { token: res.loginToken, redirect: false });
    setBusy(false);
    if (!signed || signed.error) return setError(signed?.error || t("login.error"));
    await update();
    setFirstName(res.firstName || "");
    setIsNew(!!res.isNew);
    // after login there is no going back to the code screens
    setHistory([]);
    // WhatsApp step only when it is switched on (WA_VERIFICATION); otherwise the email code is enough
    if (res.phoneVerified || !WA_VERIFICATION) go(res.isNew ? "pet" : "welcome", false);
    else go("wa", false);
  };

  const afterWa = () => go(isNew ? "pet" : "welcome", false);

  // top padding leaves room for "Back" (56px phone, 80px tablet/desktop); even gap to the footer
  return (
    <div className="mx-auto relative min-h-[70vh] w-full max-w-[440px] px-[18px] pb-16 pt-14 md:min-h-0 md:py-20">
      {history.length > 0 && (
        // "Back" as text in the top padding (phone and desktop), so every step's
        // content starts where "Log in or sign up" does on the first page
        <div className="absolute left-[18px] top-1.5 flex h-11 items-center md:top-8">
          <button type="button" onClick={back} className="-ml-1 inline-flex h-11 items-center gap-1 px-1 text-sm font-bold text-ink-2 underline-offset-4 hover:text-ink hover:underline">
            <ChevronLeft className="size-4" strokeWidth={2.4} aria-hidden />
            {t("common.back")}
          </button>
        </div>
      )}

      {step === "phone" && (
        <form onSubmit={submitPhone} noValidate>
          <h1 className={H1}>{t("login.title")}</h1>
          <p className={LEAD}>{t("login.lead")}</p>
          <label htmlFor="wa" className={LABEL}>{t("login.wa")}</label>
          <div className="mb-2 flex gap-2">
            <span className="grid h-[52px] shrink-0 place-items-center rounded-2xl border border-line bg-white px-3.5 font-extrabold">+62</span>
            <input
              id="wa"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              autoFocus
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="812 3456 7890"
              className={INPUT}
              aria-invalid={!!error}
              aria-describedby="wa-hint login-error"
            />
          </div>
          <p id="wa-hint" className="mb-4 text-xs leading-snug text-ink-3">{t("login.waHint")}</p>
          <ErrorLine text={error} />
          <button className={BTN} disabled={busy || !phoneInput.trim()}>{busy ? t("login.checking") : t("login.continue")}</button>
          <p className="mt-4 rounded-2xl bg-white px-3 py-2.5 text-[12.5px] font-semibold text-ink-2">🔒 {t(WA_VERIFICATION ? "login.safe" : "login.safeEmail")}</p>
        </form>
      )}

      {step === "email" && (
        <form onSubmit={sendCode} noValidate>
          <span className="inline-flex rounded-full bg-[#BFE6D3] px-2.5 py-1 text-xs font-bold text-[#2F7A57]">✓ {formatPhone(phone)}</span>
          <h1 className={cn(H1, "mt-3")}>{t("login.registered")}</h1>
          <p className={LEAD}>{t("login.registeredLead")}</p>
          <label htmlFor="em" className={LABEL}>Email</label>
          <input id="em" type="email" inputMode="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className={cn(INPUT, "mb-3")} aria-describedby="login-error" />
          <ErrorLine text={error} />
          {error === t("err.email_mismatch") && (
            <a href={waLink(t("login.notMineWa", { phone: formatPhone(phone) }))} target="_blank" rel="noopener" className="mb-3 block text-center text-[13px] font-bold text-coral-dark">
              {t("login.chatUs")} →
            </a>
          )}
          <button className={BTN} disabled={busy}>{busy ? t("login.sending") : t("login.sendCode")}</button>
          {/* O-1 default: "Not my number" goes back, with a WhatsApp line to report it */}
          <div className="mt-2 grid gap-1 text-center">
            <button type="button" onClick={back} className="min-h-11 text-[13.5px] font-extrabold text-coral-dark">{t("login.notMine")}</button>
          </div>
        </form>
      )}

      {step === "signup" && (
        <form onSubmit={sendCode} noValidate>
          <span className="inline-flex rounded-full bg-[#CFE3FF] px-2.5 py-1 text-xs font-bold text-[#1d4f91]">{formatPhone(phone)} · {t("login.new")}</span>
          <h1 className={cn(H1, "mt-3")}>{t("login.createTitle")}</h1>
          <p className={LEAD}>{t("login.createLead")}</p>
          <label htmlFor="nm" className={LABEL}>{t("login.name")}</label>
          <input id="nm" autoComplete="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t("login.namePh")} className={cn(INPUT, "mb-3")} />
          <label htmlFor="em2" className={LABEL}>Email</label>
          <input id="em2" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className={cn(INPUT, "mb-3")} aria-describedby="login-error" />
          <ErrorLine text={error} />
          <button className={BTN} disabled={busy}>{busy ? t("login.sending") : t("login.sendCode")}</button>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={verify} noValidate>
          <h1 className={H1}>{t("login.checkEmail")}</h1>
          <p className={LEAD}>{t("login.checkEmailLead", { email: email.trim() })}</p>
          <OtpInput value={code} onChange={setCode} onComplete={(v) => verify(undefined, v)} />
          <ErrorLine text={error} />
          <button className={BTN} disabled={busy || code.length !== 6}>{busy ? t("login.verifying") : t("login.verify")}</button>
          <p className="mt-3 text-center text-xs text-ink-3">
            {resendIn > 0 ? (
              t("login.resendIn", { s: `0:${String(resendIn).padStart(2, "0")}` })
            ) : (
              <button type="button" onClick={() => sendCode()} className="min-h-11 font-bold text-coral-dark">{t("login.resend")}</button>
            )}
          </p>
        </form>
      )}

      {step === "wa" && <WaStep phone={phone} onDone={afterWa} onSkip={afterWa} />}

      {step === "pet" && <PetStep onSaved={(n) => { setPets(n ? [n] : []); go("done", false); }} />}

      {step === "welcome" && <Welcome firstName={firstName} callbackUrl={callbackUrl} />}

      {step === "done" && (
        <div className="grid justify-items-center pt-10 text-center">
          <div className="grid size-24 place-items-center rounded-full bg-[#BFE6D3] text-[44px] text-[#2F7A57]">✓</div>
          <h1 className={cn(H1, "mt-4")}>{pets[0] ? t("login.petReady", { pet: pets[0] }) : t("login.accountReady")}</h1>
          <p className="max-w-[280px] text-sm leading-relaxed text-ink-3">{t(WA_VERIFICATION ? "login.readyLead" : "login.readyLeadEmail")}</p>
          {FIRST_GROOM_PROMO && <span className="mt-4 inline-flex rounded-2xl bg-[#F8DCD9] px-3.5 py-2.5 text-[13px] font-extrabold text-coral-dark">🎁 {t("login.voucher")}</span>}
          <a href={callbackUrl} className={cn(BTN, "mt-6")}>{callbackUrl === "/" ? t("login.toHome") : t("login.continueShopping")}</a>
        </div>
      )}

      {step === "password" && <PasswordForm callbackUrl={callbackUrl} onCode={() => go("phone", false)} />}
    </div>
  );
}

function ErrorLine({ text }: { text: string | null }) {
  return (
    <p id="login-error" role="alert" className={cn("text-[13px] font-semibold text-coral-dark", text ? "mb-3" : "sr-only")}>
      {text || ""}
    </p>
  );
}

/** One real input (keyboard, paste, SMS/email autofill) drawn as 6 boxes. */
function OtpInput({ value, onChange, onComplete }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative mb-5 mt-1.5" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        aria-label="6-digit code"
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(v);
          if (v.length === 6) onComplete(v);
        }}
        className="absolute inset-0 z-[1] h-full w-full opacity-0"
      />
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {Array.from({ length: 6 }).map((_, i) => (
          <i
            key={i}
            className={cn(
              "grid h-[54px] place-items-center rounded-[14px] border-[1.5px] bg-white font-display text-2xl font-extrabold not-italic text-ink",
              value[i] ? "border-coral" : i === value.length ? "border-ink-3" : "border-line",
            )}
          >
            {value[i] || ""}
          </i>
        ))}
      </div>
    </div>
  );
}

/** LL-045 / LL-051: send PAW-code from WhatsApp; poll until the webhook marks it verified. */
export function WaStep({ phone, onDone, onSkip }: { phone: string; onDone: () => void; onSkip: () => void }) {
  const t = useT();
  const { update } = useSession();
  const [info, setInfo] = useState<{ code: string; to: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);
  const [verified, setVerified] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const start = useCallback(async () => {
    setFailed(false);
    const res = await post("/api/auth/wa/start", {});
    if (res.verified) return setVerified(true);
    if (!res.success) return setFailed(true);
    setInfo({ code: res.code, to: res.to });
  }, []);

  useEffect(() => {
    start();
  }, [start]);

  // poll every 3s once the customer has opened WhatsApp (stop after 30 min)
  useEffect(() => {
    if (!sent || verified) return;
    const started = Date.now();
    const id = setInterval(async () => {
      if (Date.now() - started > 30 * 60 * 1000) return clearInterval(id);
      const res = await fetch("/api/auth/wa/status", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      if (res?.verified) {
        clearInterval(id);
        setVerified(true);
      }
    }, 3000);
    return () => clearInterval(id);
  }, [sent, verified]);

  useEffect(() => {
    if (!verified) return;
    update();
    const id = setTimeout(() => doneRef.current(), 1800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verified]);

  const msg = info ? `${t("login.waMsg")} ${info.code}` : "";

  return (
    <div>
      <h1 className={H1}>{t("login.waTitle")}</h1>
      <p className={LEAD}>{t("login.waLead")}</p>
      <div className="mb-4 rounded-[20px] border border-line bg-white p-3.5">
        <small className="mb-2 block text-[11.5px] font-bold text-ink-3">{t("login.waMsgLabel")}</small>
        <div className="ml-auto max-w-[88%] rounded-[14px_14px_4px_14px] bg-[#DCF8C6] px-3 py-2.5 text-[13.5px] font-semibold leading-snug">
          {info ? (
            <>
              {t("login.waMsg")} <b>{info.code}</b>
            </>
          ) : (
            "…"
          )}
        </div>
      </div>
      {failed && <ErrorLine text={t("login.error")} />}
      <a
        href={info ? waLink(msg, info.to) : undefined}
        target="_blank"
        rel="noopener"
        aria-disabled={!info}
        onClick={() => info && setSent(true)}
        className={cn(BTN, "bg-[#1F7A4D]", !info && "pointer-events-none opacity-50")}
      >
        💬 {t("login.waSend")}
      </a>
      {sent && !verified && <p className="mt-3 text-center text-[13px] font-semibold text-ink-3" aria-live="polite">{t("login.waWaiting")}</p>}
      <button type="button" onClick={onSkip} className="mt-1 block min-h-12 w-full text-center text-[13.5px] font-extrabold text-coral-dark">
        {t("login.waLater")}
      </button>
      <div
        role="status"
        className={cn(
          "fixed inset-x-4 top-[68px] z-[60] mx-auto flex max-w-[420px] items-center gap-2.5 rounded-[18px] bg-ink px-3.5 py-3 text-[13px] font-semibold text-white transition-[transform,visibility] duration-300 ease-[steps(4)]",
          verified ? "visible translate-y-0" : "pointer-events-none invisible -translate-y-[calc(100%+80px)]",
        )}
      >
        ✅ {t("login.waDone", { phone: formatPhone(phone) })}
      </div>
    </div>
  );
}

/** LL-052: pet's name + dog/cat (+ weight, optional). Can be skipped. */
function PetStep({ onSaved }: { onSaved: (name: string | null) => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<"dog" | "cat" | null>(null);
  const [weight, setWeight] = useState("");
  const [fur, setFur] = useState<FurType | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kg = parseWeight(weight);
  const badWeight = !!weight.trim() && kg === null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !species || (weight.trim() && kg === null)) return;
    setBusy(true);
    const res = await post("/api/public/pets", { name: name.trim(), species, ...(kg !== null ? { weightKg: kg } : {}), ...(fur ? { furType: fur } : {}) });
    setBusy(false);
    if (!res.success) {
      // LL-046 (BULOO_DATA_SOURCE=buloo): the pet goes straight to Buloo; say why it did not
      const code = res.code as string;
      return setError(t(code === "not_linked" || code === "needs_shop" ? "pets.notLinked" : code === "buloo_unavailable" ? "pets.errBuloo" : "login.error"));
    }
    onSaved(res.data.name);
  };

  return (
    <form onSubmit={save} noValidate>
      <h1 className={H1}>{t("login.petTitle")}</h1>
      <p className={LEAD}>{t("login.petLead")}</p>
      <label htmlFor="pn" className={LABEL}>{t("login.petName")}</label>
      <input id="pn" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Mochi" maxLength={40} className={cn(INPUT, "mb-3")} />
      <div role="radiogroup" className="mb-4 flex rounded-2xl border border-line bg-white p-1">
        {(["dog", "cat"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={species === s}
            onClick={() => setSpecies(s)}
            className={cn("h-11 flex-1 rounded-xl text-sm font-bold", species === s ? "bg-ink text-white" : "text-ink-3")}
          >
            {s === "dog" ? `🐶 ${t("login.dog")}` : `🐱 ${t("login.cat")}`}
          </button>
        ))}
      </div>
      <label htmlFor="pw" className={LABEL}>{t("pets.weightOpt")}</label>
      <input id="pw" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={t("pets.weightPh")} aria-describedby="pw-hint" aria-invalid={badWeight} className={cn(INPUT, badWeight && "border-coral")} />
      {badWeight ? (
        <p id="pw-hint" role="alert" className="mb-4 mt-1.5 text-xs font-semibold text-coral-dark">{t("pets.bad.weight")}</p>
      ) : (
        <p id="pw-hint" className="mb-4 mt-1.5 text-xs text-ink-3">{t("pets.weightHint")}</p>
      )}
      <div className="mb-4">
        <FurField value={fur} onChange={setFur} labelClass={LABEL} />
      </div>
      <ErrorLine text={error} />
      <button className={BTN} disabled={busy || !name.trim() || !species || (!!weight.trim() && kg === null)}>{busy ? t("common.saving") : t("common.save")}</button>
      <button type="button" onClick={() => onSaved(null)} className="mt-1 block min-h-12 w-full text-center text-[13.5px] font-extrabold text-coral-dark">
        {t("login.skip")}
      </button>
    </form>
  );
}

/** LL-046: welcome back. Lists pets saved here; Buloo pets come once O-12 is done. */
function Welcome({ firstName, callbackUrl }: { firstName: string; callbackUrl: string }) {
  const t = useT();
  const { data: session } = useSession();
  const [pets, setPets] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/public/pets")
      .then((r) => r.json())
      .then((r) => setPets((r?.data || []).map((p: any) => p.name)))
      .catch(() => {});
  }, []);

  // pets listed here were added by this account itself, so with WhatsApp
  // verification off they can be shown right after the email code
  const verified = !!session?.user?.phoneVerified || !WA_VERIFICATION;
  const list = pets.length > 1 ? `${pets.slice(0, -1).join(", ")} & ${pets[pets.length - 1]}` : pets[0];

  return (
    <div className="grid justify-items-center pt-10 text-center">
      {pets.length > 0 ? (
        <div className="mb-1 flex gap-4">
          {pets.slice(0, 3).map((p) => (
            <div key={p} className="grid justify-items-center gap-1.5 text-[13px] font-extrabold">
              <span className="grid size-[78px] place-items-center rounded-full border-[3px] border-coral bg-white text-3xl">🐾</span>
              {p}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid size-24 place-items-center rounded-full bg-[#BFE6D3] text-[44px] text-[#2F7A57]">✓</div>
      )}
      <h1 className={cn(H1, "mt-4")}>{t("login.welcomeBack", { name: firstName })}</h1>
      <p className="max-w-[300px] text-sm leading-relaxed text-ink-3">
        {verified && list ? t("login.foundPets", { pets: list }) : t(WA_VERIFICATION ? "login.welcomeBackLead" : "login.welcomeBackLeadEmail")}
      </p>
      <a href={callbackUrl} className={cn(BTN, "mt-6")}>{callbackUrl === "/" ? t("login.toHome") : t("login.continueShopping")}</a>
    </div>
  );
}

/** Email + password, for staff only (BO 28 Dec 2026). */
function PasswordForm({ callbackUrl, onCode }: { callbackUrl: string; onCode: () => void }) {
  const t = useT();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") || "");
    const password = String(form.get("password") || "");
    if (!email || !password) return setError(t("login.badEmail"));
    setBusy(true);
    const res = await signIn("credentials", { email, password, redirect: false });
    if (res?.error) {
      setBusy(false);
      return setError(res.error);
    }
    const session = await fetch("/api/auth/session").then((r) => r.json());
    window.location.href = session?.user?.role === "admin" ? "/dashboard" : callbackUrl;
  };

  return (
    <form onSubmit={submit} noValidate autoComplete="on">
      <h1 className={H1}>{t("login.withPassword")}</h1>
      <label htmlFor="pe" className={LABEL}>Email</label>
      <input id="pe" name="email" type="email" autoComplete="email" autoFocus className={cn(INPUT, "mb-3")} />
      <label htmlFor="pp" className={LABEL}>{t("login.password")}</label>
      <div className="relative mb-2">
        <input id="pp" name="password" type={show ? "text" : "password"} autoComplete="current-password" className={cn(INPUT, "pr-12")} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-1 grid w-11 place-items-center text-ink-3">
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      <Link href="/forgot-password" className="mb-4 inline-flex min-h-11 items-center text-[13px] font-semibold text-ink-3 underline underline-offset-2">
        {t("login.forgot")}
      </Link>
      <ErrorLine text={error} />
      <button className={BTN} disabled={busy}>{busy ? "…" : t("nav.login")}</button>
      <button type="button" onClick={onCode} className="mt-2 block min-h-11 w-full text-center text-[13.5px] font-extrabold text-coral-dark">
        {t("login.withCode")}
      </button>
    </form>
  );
}

