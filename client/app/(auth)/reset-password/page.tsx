import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";
import { btnPrimary } from "@/lib/ui";

export const metadata: Metadata = { title: "Set new password · Timbre" };

// Better Auth redirects here with ?token=… or ?error=INVALID_TOKEN.
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  const valid = typeof token === "string" && token && !error;
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink">{valid ? "Set a new password" : "Link expired"}</h1>
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <>
          <p className="text-muted">That reset link is invalid or has expired.</p>
          <Link href="/forgot-password" className={`${btnPrimary} w-full`}>Send a new link</Link>
        </>
      )}
    </div>
  );
}
