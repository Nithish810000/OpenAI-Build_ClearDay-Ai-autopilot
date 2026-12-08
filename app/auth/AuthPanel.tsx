"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

type AuthPanelProps = { mode: "sign-in" | "sign-up" };

export default function AuthPanel({ mode }: AuthPanelProps) {
  const router = useRouter();
  const signingUp = mode === "sign-up";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);
  const [loading, setLoading] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/config", { cache: "no-store" })
      .then((response) => response.json())
      .then((config) => setGoogleReady(Boolean(config.google)))
      .catch(() => setGoogleReady(false));
  }, []);

  const passwordHint = useMemo(() => {
    if (!signingUp || !password) return "Use at least 10 characters.";
    if (password.length < 10) return `${10 - password.length} more characters needed.`;
    return "Password length looks good.";
  }, [password, signingUp]);

  const submitEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading("email");

    try {
      const response = signingUp
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL: "/app" })
        : await authClient.signIn.email({ email: email.trim(), password, callbackURL: "/app" });

      if (response.error) throw new Error(response.error.message || "We could not complete that request.");
      router.push("/app"); router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not complete that request.");
    } finally {
      setLoading(null);
    }
  };

  const continueWithGoogle = async () => {
    setError("");
    if (!googleReady) {
      setError("Google sign-in is ready in the product and activates when the deployment credentials are added. Use email for this preview.");
      return;
    }
    setLoading("google");
    const response = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/app",
      errorCallbackURL: `/${mode}?google=failed`,
    });
    if (response?.error) {
      setError(response.error.message || "Google sign-in could not start.");
      setLoading(null);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-story">
        <Link className="brand auth-brand" href="/">
          <span className="brand-mark" aria-hidden="true"><i /></span><span>ClearDay</span>
        </Link>
        <div>
          <p className="landing-eyebrow light">Your private plan</p>
          <h1>Less mental load.<br /><em>More clear days.</em></h1>
          <p>Turn the documents already competing for your attention into a calm, evidence-backed plan.</p>
          <ul>
            <li><span>✓</span> Tasks sync securely across sessions</li>
            <li><span>✓</span> Every action includes source evidence</li>
            <li><span>✓</span> Nothing is sent without approval</li>
          </ul>
        </div>
        <blockquote>“ClearDay prepares. You approve.”</blockquote>
      </section>

      <section className="auth-form-side">
        <div className="auth-card">
          <Link className="auth-back" href="/" aria-label="Back to ClearDay">← Back home</Link>
          <p className="landing-eyebrow">{signingUp ? "Create your account" : "Welcome back"}</p>
          <h2>{signingUp ? "Start clearing the backlog." : "Your plan is waiting."}</h2>
          <p className="auth-intro">{signingUp ? "Create a private workspace in under a minute." : "Sign in to continue where you left off."}</p>

          <button className="google-button" type="button" onClick={continueWithGoogle} disabled={loading !== null || googleReady === null}>
            <span className="google-g" aria-hidden="true">G</span>
            {loading === "google" ? "Opening Google…" : "Continue with Google"}
          </button>

          <div className="auth-divider"><span>or continue with email</span></div>

          <form onSubmit={submitEmail} className="auth-form">
            {signingUp && (
              <label><span>Full name</span><input name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Maya Rao" required minLength={2} maxLength={80} /></label>
            )}
            <label><span>Email address</span><input name="email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required maxLength={254} /></label>
            <label>
              <span>Password</span>
              <span className="password-input"><input name="password" type={showPassword ? "text" : "password"} autoComplete={signingUp ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={signingUp ? 10 : 1} maxLength={128} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></span>
              {signingUp && <small className={password.length >= 10 ? "valid" : ""}>{passwordHint}</small>}
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={loading !== null || (signingUp && password.length < 10)}>
              {loading === "email" ? "Securing your account…" : signingUp ? "Create my private plan" : "Sign in to ClearDay"}<span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="auth-switch">
            {signingUp ? "Already have an account?" : "New to ClearDay?"}{" "}
            <Link href={signingUp ? "/sign-in" : "/sign-up"}>{signingUp ? "Sign in" : "Create one"}</Link>
          </p>
          {signingUp && <p className="auth-terms">By continuing, you agree to use ClearDay as an organizational aid and review every prepared action.</p>}
        </div>
      </section>
    </main>
  );
}
