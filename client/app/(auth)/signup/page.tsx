import { socialProviders } from "@/lib/auth";
import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm, SocialButtons } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Create account · Timbre" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { email } = await searchParams;
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink">Find your voice</h1>
        <p className="text-muted">Free while we test. About 20 minutes start to finish.</p>
      </div>
      <SocialButtons providers={socialProviders()} />
      <SignupForm email={typeof email === "string" ? email.slice(0, 254) : ""} />
      <p className="text-center text-sm text-muted">
        Already have an account? <Link href="/login" className="font-medium text-ink underline underline-offset-4">Log in</Link>
      </p>
    </div>
  );
}
