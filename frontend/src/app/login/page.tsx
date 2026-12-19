"use client";
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Moon, Phone, ShieldCheck, Sun } from "lucide-react";
import { phoneSchema } from "@/lib/utils/validators";
import { authMode } from "@/lib/api/auth";
import { useAuth } from "@/store/auth";
import { useProfile } from "@/store/profile";
import { useTheme } from "next-themes";
import { z } from "zod";
import Brand from "@/components/Brand";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
const schema = z.object({ phone: phoneSchema });
type Values = z.infer<typeof schema>;
function LoginForm() {
  const router = useRouter(),
    params = useSearchParams(),
    session = useAuth((s) => s.session),
    hydrated = useAuth((s) => s.hydrated),
    setPending = useAuth((s) => s.setPendingPhone),
    setProfilePhone = useProfile((s) => s.setPhone),
    { theme, setTheme } = useTheme();
  const {
    control,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onChange", defaultValues: { phone: "" } });
  useEffect(() => {
    if (hydrated && session) router.replace("/");
  }, [hydrated, session, router]);
  const submit = (values: Values) => {
    setPending(values.phone);
    setProfilePhone(values.phone);
    const next = params.get("next");
    router.push(`/verify${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  };
  if (!hydrated || session)
    return (
      <div className="auth-loading">
        <span className="spinner" />
      </div>
    );
  return (
    <main className="auth-page">
      <button
        className="auth-theme"
        aria-label="Toggle color theme"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
        {theme === "dark" ? "Light" : "Dark"} mode
      </button>
      <div className="auth-card">
        <Brand className="auth-brand" />
        <header className="auth-intro">
          <div className="auth-icon">
            <ShieldCheck size={20} />
          </div>
          <h1>Welcome back</h1>
          <p className="auth-description">Sign in to your secure fraud intelligence workspace.</p>
        </header>
        <form onSubmit={handleSubmit(submit)}>
          <label htmlFor="phone">Phone number</label>
          <div className="phone-input">
            <Phone size={16} />
            <span>+91</span>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <input
                  {...field}
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  placeholder="10-digit phone number"
                  aria-invalid={!!errors.phone}
                  onChange={(e) => field.onChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
              )}
            />
          </div>
          {errors.phone && <small className="field-error">{errors.phone.message}</small>}
          <button className="button primary auth-submit" type="submit" disabled={!isValid}>
            Send OTP <ArrowRight size={15} />
          </button>
        </form>
        {authMode === "demo" ? (
          <p className="auth-footnote auth-demo-banner">
            Demo sign-in. No text message is sent.
          </p>
        ) : (
          <p className="auth-footnote">Secure OTP verification enabled.</p>
        )}
      </div>
      <span className="auth-copyright">
        {APP_NAME} | {APP_TAGLINE}
      </span>
    </main>
  );
}
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="auth-loading">
          <span className="spinner" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
