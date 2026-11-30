import { socialProviders } from "@/lib/auth";
import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm, SocialButtons } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Log in · Timbre" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink">Welcome back</h1>
        <p className="text-muted">Log in to keep working on your voice.</p>
      </div>
      <SocialButtons error={typeof error === "string" ? error : undefined} providers={socialProviders()} />
      <LoginForm />
      <p className="text-center text-sm text-muted">
        New to Timbre? <Link href="/signup" className="font-medium text-ink underline underline-offset-4">Create an account</Link>
      </p>
    </div>
  );
}
