"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { errorText } from "@/lib/ui";

type State = { kind: "idle" | "sending" | "sent" } | { kind: "error"; message: string };

export function SignInForm({ id = "signin", label = "Find your voice" }: { id?: string; label?: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setState({ kind: "sending" });
    const { error } = await authClient.signIn.magicLink({ email, callbackURL: "/consent" });
    if (!error) return setState({ kind: "sent" });
    setState({
      kind: "error",
      message: error.status === 429 ? "Too many tries. Wait a few minutes, then try again." : "We couldn't send that link. Check the address and try again.",
    });
  }

  if (state.kind === "sent") {
    return (
      <p role="status" className="w-full max-w-lg rounded-card border border-line bg-surface px-6 py-5 text-ink shadow-soft">
        Check your inbox. The link works once and expires in 10 minutes.
      </p>
    );
  }

  return (
    <form id={id} onSubmit={onSubmit} className="w-full max-w-lg">
      <div className="flex flex-col gap-2 rounded-[30px] border border-line bg-surface p-1.5 shadow-soft transition-shadow focus-within:border-ember-500 focus-within:ring-4 focus-within:ring-ember-500/15 sm:flex-row sm:rounded-full">
        <label htmlFor={`${id}-email`} className="sr-only">Email</label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          placeholder="you@example.com"
          className="min-h-12 flex-1 rounded-full bg-transparent px-5 text-ink placeholder:text-faint focus:outline-none"
        />
        <button
          type="submit"
          disabled={state.kind === "sending"}
          className="min-h-12 cursor-pointer rounded-full bg-ember-deep px-6 font-bold text-white transition-[box-shadow,transform] hover:shadow-glow-ember active:scale-[0.98] disabled:opacity-60"
        >
          {state.kind === "sending" ? "Sending…" : label}
        </button>
      </div>
      {state.kind === "error" && <p role="alert" className={`mt-2 px-5 ${errorText}`}>{state.message}</p>}
    </form>
  );
}
