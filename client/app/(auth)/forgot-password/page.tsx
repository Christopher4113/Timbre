import { socialProviders } from "@/lib/auth";
import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm, SocialButtons } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Reset password · Timbre" };

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink">Forgot your password?</h1>
        <p className="text-muted">Sign in with Google or GitHub, or we&apos;ll email you a reset link.</p>
      </div>
      <SocialButtons providers={socialProviders()} />
      <ForgotPasswordForm />
      <p className="text-center text-sm text-muted">
        Remembered it? <Link href="/login" className="font-medium text-ink underline underline-offset-4">Log in</Link>
      </p>
    </div>
  );
}
