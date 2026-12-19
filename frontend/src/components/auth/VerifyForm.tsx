"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Smartphone } from "lucide-react";
import { sendOtp, verifyOtp } from "@/lib/api/auth";
import { useAuth } from "@/store/auth";
import { useProfile } from "@/store/profile";
import Brand from "@/components/Brand";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";

export function VerifyForm() {
  const router = useRouter(),
    params = useSearchParams(),
    pendingPhone = useAuth((s) => s.pendingPhone),
    setSession = useAuth((s) => s.setSession),
    setProfilePhone = useProfile((s) => s.setPhone);
  const [phone, setPhone] = useState<string | null>(pendingPhone),
    [demoOtp, D] = useState(""),
    [otp, O] = useState(""),
    [seconds, S] = useState(30),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [verified, V] = useState(false);
  const seq = useRef(0),
    boxes = useRef<Array<HTMLInputElement | null>>([]),
    next = params.get("next");
  useEffect(() => {
    if (pendingPhone) setPhone(pendingPhone);
  }, [pendingPhone]);
  const start = useCallback(async () => {
    if (!phone) return;
    const id = ++seq.current;
    O("");
    E("");
    B(false);
    S(30);
    try {
      const { demoOtp: code } = await sendOtp(phone);
      if (id !== seq.current || !code) return;
      D(code);
      for (let i = 1; i <= code.length; i++) {
        await new Promise((resolve) => setTimeout(resolve, 150));
        if (id !== seq.current || !code) return;
        O(code.slice(0, i));
      }
    } catch (e) {
      E((e as Error).message);
    }
  }, [phone]);
  useEffect(() => {
    if (!phone && !pendingPhone) {
      router.replace("/login");
      return;
    }
    if (phone) void start();
    const currentSeq = seq;
    return () => {
      currentSeq.current++;
    };
  }, [phone, pendingPhone, router, start]);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => S(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  const submit = useCallback(
    async (value: string) => {
      if (value.length !== 6 || busy || verified || !phone) return;
      B(true);
      E("");
      const valid = await verifyOtp(phone, value);
      if (!valid) {
        B(false);
        E("That code did not match. Try again or resend a new code.");
        O("");
        boxes.current[0]?.focus();
        return;
      }
      V(true);
      setSession({ phone, token: `demo-${crypto.randomUUID()}`, loginAt: new Date().toISOString() });
      setProfilePhone(phone);
      setTimeout(() => router.replace(next || "/"), 650);
    },
    [busy, verified, phone, setSession, setProfilePhone, router, next],
  );
  useEffect(() => {
    if (otp.length === 6) void submit(otp);
  }, [otp, submit]);
  const update = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1),
      nextOtp = otp.split("");
    nextOtp[index] = digit;
    const joined = nextOtp.join("").slice(0, 6);
    O(joined);
    E("");
    if (digit && index < 5) boxes.current[index + 1]?.focus();
  };
  const onPaste = (event: React.ClipboardEvent) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    O(pasted);
    if (pasted.length < 6) boxes.current[pasted.length]?.focus();
  };
  if (!phone)
    return (
      <div className="auth-loading">
        <span className="spinner" />
      </div>
    );
  return (
    <main className="auth-page">
      <div className="auth-card verify-card">
        <Brand className="auth-brand" />
        <div className={`auth-icon ${verified ? "success-icon" : ""}`}>
          {verified ? <CheckCircle2 size={20} /> : <Smartphone size={19} />}
        </div>
        <h1>{verified ? "Verified" : "Verify your number"}</h1>
        <p>
          {verified ? (
            "Your secure session is ready."
          ) : (
            <>
              Enter the six-digit code sent to <b>******{phone.slice(-4)}</b>
            </>
          )}
        </p>
        {!verified && (
          <>
            <Link className="change-number" href="/login">
              <ArrowLeft size={13} /> Change number
            </Link>
            <div className="demo-otp">
              <span className="demo-otp-label">OTP code</span>
              <b>{demoOtp || "------"}</b>
            </div>
            <div
              className={`otp-boxes ${error ? "shake" : ""}`}
              role="group"
              aria-label="Six-digit one-time password"
              onPaste={onPaste}
            >
              {Array.from({ length: 6 }, (_, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    boxes.current[i] = el;
                  }}
                  aria-label={`OTP digit ${i + 1}`}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  value={otp[i] ?? ""}
                  onChange={(e) => update(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !otp[i] && i > 0) boxes.current[i - 1]?.focus();
                    if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
                    if (e.key === "ArrowRight" && i < 5) boxes.current[i + 1]?.focus();
                  }}
                />
              ))}
            </div>
            {error && (
              <div role="alert" className="field-error otp-error">
                {error}
              </div>
            )}
            <div className="resend-row">
              {seconds > 0 ? (
                <span>
                  Resend code in <b>00:{String(seconds).padStart(2, "0")}</b>
                </span>
              ) : (
                <button onClick={() => void start()} disabled={busy}>
                  Resend OTP
                </button>
              )}
            </div>
            {busy && <span className="verify-progress">Verifying your code…</span>}
          </>
        )}
      </div>
      <span className="auth-copyright">
        {APP_NAME} | {APP_TAGLINE}
      </span>
    </main>
  );
}
