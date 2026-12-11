"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { btnPrimary, btnSecondary, errorText, field } from "@/lib/ui";

const AFTER_AUTH = "/consent"; // consent forwards to onboarding once accepted

type State = { kind: "idle" | "busy" | "done" } | { kind: "error"; message: string };
type AuthError = { status: number; message?: string } | null;

function messageFor(error: NonNullable<AuthError>, fallback: string) {
  if (error.status === 429) return "Too many tries. Wait a few minutes, then try again.";
  if (error.status === 403) return "Confirm your email first. We just sent you a new link.";
  return error.message || fallback;
}

function useAuthForm() {
  const [state, setState] = useState<State>({ kind: "idle" });
  // Full load that replaces this history entry: Back can't restore the auth form
  // from the client router cache, and the server sees the new session cookie.
  // Mid-way through connecting an AI app (the URL carries its signed request), the auth client
  // continues to /oauth/consent on its own; going to the app here would drop the request.
  const enterApp = () => {
    if (!new URLSearchParams(window.location.search).has("sig")) window.location.replace(AFTER_AUTH);
  };
  async function run(call: () => Promise<{ error: AuthError }>, fallback: string, onOk: () => void) {
    setState({ kind: "busy" });
    const { error } = await call();
    if (error) return setState({ kind: "error", message: messageFor(error, fallback) });
    onOk();
  }
  return { state, setState, run, enterApp, busy: state.kind === "busy" };
}

const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>;

function Field({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-ink">{label}</span>
      <input id={props.name} required className={field} {...props} />
    </label>
  );
}

function Alert({ state }: { state: State }) {
  return state.kind === "error" ? <p role="alert" className={errorText}>{state.message}</p> : null;
}

const OAUTH_ERRORS: Record<string, string> = {
  account_not_linked: "That email already has a password account. Log in with your password.",
};

export type SocialProviders = { google: boolean; github: boolean };

/** Only configured providers get a button (server passes which have keys). */
export function SocialButtons({ error, providers }: { error?: string; providers: SocialProviders }) {
  const [message, setMessage] = useState(error ? (OAUTH_ERRORS[error] ?? "That sign-in didn't work. Try again.") : "");

  async function go(provider: "github" | "google") {
    setMessage("");
    const { error } = await authClient.signIn.social({ provider, callbackURL: AFTER_AUTH, errorCallbackURL: "/login" });
    if (error?.status === 404) setMessage("That sign-in option isn't set up yet. Use email for now.");
    else if (error) setMessage(messageFor(error, "That sign-in didn't work. Try again."));
  }

  if (!providers.google && !providers.github) return null;

  return (
    <div className="space-y-3">
      <div className={`grid gap-3 ${providers.google && providers.github ? "sm:grid-cols-2" : ""}`}>
        {providers.google && (
        <button type="button" onClick={() => go("google")} className={btnSecondary}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-5">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
          </svg>
          Google
        </button>
        )}
        {providers.github && (
        <button type="button" onClick={() => go("github")} className={btnSecondary}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor">
            <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.6.3 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.3v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3" />
          </svg>
          GitHub
        </button>
        )}
      </div>
      {message && <p role="alert" className={errorText}>{message}</p>}
      <div className="flex items-center gap-3 py-2 text-sm text-faint">
        <span className="h-px flex-1 bg-line" />
        or with email
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}

export function LoginForm() {
  const { state, run, enterApp, busy } = useAuthForm();
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const { email, password } = values(e.currentTarget);
        run(() => authClient.signIn.email({ email, password, callbackURL: AFTER_AUTH }), "Wrong email or password.", enterApp);
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" maxLength={128} />
      <div className="flex justify-end -mt-2">
        <Link href="/forgot-password" className="text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline">Forgot password?</Link>
      </div>
      <Alert state={state} />
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>{busy ? "Logging in…" : "Log in"}</button>
    </form>
  );
}

export function SignupForm({ email = "" }: { email?: string }) {
  const { state, setState, run, busy } = useAuthForm();
  if (state.kind === "done") {
    return <p role="status" className="rounded-card border border-line bg-surface px-5 py-4 text-ink">Check your inbox. We sent a link to confirm your email. It expires in 24 hours.</p>;
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const { name, email, password } = values(e.currentTarget);
        run(() => authClient.signUp.email({ name: name.trim(), email, password, callbackURL: AFTER_AUTH }), "We couldn't create that account.", () => setState({ kind: "done" }));
      }}
    >
      <Field label="Name" name="name" autoComplete="name" maxLength={100} placeholder="Ada Lovelace" />
      <Field label="Email" name="email" type="email" autoComplete="email" maxLength={254} defaultValue={email} placeholder="you@example.com" />
      <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} placeholder="At least 8 characters" />
      <Alert state={state} />
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>{busy ? "Creating account…" : "Create account"}</button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { state, setState, run, busy } = useAuthForm();
  if (state.kind === "done") {
    return <p role="status" className="rounded-card border border-line bg-surface px-5 py-4 text-ink">If an account uses that email, a reset link is on its way. It expires in 30 minutes.</p>;
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const { email } = values(e.currentTarget);
        run(() => authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }), "We couldn't send that link.", () => setState({ kind: "done" }));
      }}
    >
      <Field label="Email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" />
      <Alert state={state} />
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>{busy ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const { state, setState, run, busy } = useAuthForm();
  if (state.kind === "done") {
    return (
      <div className="space-y-5">
        <p role="status" className="text-ink">Password updated. You were signed out everywhere else.</p>
        <Link href="/login" className={`${btnPrimary} w-full`}>Log in</Link>
      </div>
    );
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const { password, confirm } = values(e.currentTarget);
        if (password !== confirm) return setState({ kind: "error", message: "Passwords don't match." });
        run(() => authClient.resetPassword({ newPassword: password, token }), "That link is invalid or expired. Ask for a new one.", () => setState({ kind: "done" }));
      }}
    >
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} placeholder="At least 8 characters" />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} />
      <Alert state={state} />
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>{busy ? "Saving…" : "Set new password"}</button>
    </form>
  );
}
