import { redirect } from "next/navigation";
import { Wordmark } from "@/components/wordmark";
import { getUser } from "@/lib/session";

// Signed-in users skip the auth pages. Checked against the DB, not the cookie,
// so a stale cookie can't bounce between here and requireUser().
export default async function AuthLayout({ children }: LayoutProps<"/">) {
  if (await getUser()) redirect("/consent");
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <div aria-hidden className="mesh-ember pointer-events-none absolute -top-40 right-[-20%] h-[640px] w-[80%] rounded-full opacity-25 blur-3xl" />
      <header className="relative mx-auto w-full max-w-[1200px] px-4 pt-6 sm:px-8">
        <Wordmark />
      </header>
      <main className="relative flex flex-1 items-start justify-center px-4 py-12 sm:items-center">
        <div className="animate-fade-up w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-soft sm:p-8">{children}</div>
      </main>
    </div>
  );
}
