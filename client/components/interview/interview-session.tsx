"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { VoiceOrb } from "@/components/voice-orb";
import { Waveform } from "@/components/waveform";
import { SCENARIOS, type Segment } from "@/lib/interview";
import { btnPrimary, btnSecondary, errorText } from "@/lib/ui";

export function InterviewSession() {
  return (
    <ConversationProvider>
      <Session />
    </ConversationProvider>
  );
}

type Phase = "idle" | "starting" | "live" | "ended" | "error";

function Session() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [covered, setCovered] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const segments = useRef<Segment[]>([]);
  const connectedAt = useRef(0);
  const interviewId = useRef<string | null>(null);
  const conversation = useConversation();

  // The audio readers below run every frame; keep them stable and read the latest speaker from a ref.
  const convo = useRef(conversation);
  useEffect(() => {
    convo.current = conversation;
  });
  const volume = useCallback(() => {
    const c = convo.current;
    return c.isSpeaking ? c.getOutputVolume() : c.getInputVolume();
  }, []);
  const frequencies = useCallback(() => {
    const c = convo.current;
    return c.isSpeaking ? c.getOutputByteFrequencyData() : c.getInputByteFrequencyData();
  }, []);

  useEffect(() => {
    if (phase !== "live") return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - connectedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  async function saveSegments() {
    if (!interviewId.current) return;
    await fetch(`/api/interviews/${interviewId.current}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segments: segments.current }),
      keepalive: true,
    }).catch(() => {});
  }

  async function start() {
    setError(null);
    setPhase("starting");
    try {
      // Ask for the mic up front so the browser prompt appears before the agent talks.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setPhase("error");
      return setError("Timbre needs microphone access for the interview. Allow it in your browser and try again.");
    }

    const res = await fetch("/api/elevenlabs/session", { cache: "no-store" });
    if (!res.ok) {
      setPhase("error");
      return setError(res.status === 429 ? "You've started several interviews today. Try again tomorrow." : "The voice service isn't available right now. Try again in a minute.");
    }
    const { signedUrl } = (await res.json()) as { signedUrl: string };

    conversation.startSession({
      signedUrl,
      clientTools: {
        mark_scenario: ({ name }: { name?: unknown }) => {
          if (typeof name !== "string") return "ignored";
          segments.current.push({ name, atSec: Math.round((Date.now() - connectedAt.current) / 1000) });
          setCovered((c) => (c.includes(name) ? c : [...c, name]));
          return "ok";
        },
      },
      onConnect: async ({ conversationId }) => {
        connectedAt.current = Date.now();
        setElapsed(0);
        setPhase("live");
        const r = await fetch("/api/interviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId }),
        });
        if (r.ok) interviewId.current = ((await r.json()) as { id: string }).id;
      },
      onDisconnect: () => {
        setPhase("ended");
        saveSegments();
      },
      onError: (message) => {
        console.error("voice session error", message);
        setError("The call dropped. Your answers so far are kept.");
      },
    });
  }

  const live = phase === "live";
  const agentTalking = live && conversation.isSpeaking;
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <ScenarioChecklist covered={covered} />

      <div className="relative min-h-[520px] overflow-hidden rounded-panel border border-line bg-surface shadow-soft">
        <Image src="/assets/hero-mesh-dusk.webp" alt="" fill sizes="(min-width: 1024px) 860px, 100vw" className="scale-110 object-cover opacity-60 blur-2xl" />
        <div className="relative flex min-h-[520px] flex-col items-center justify-center gap-6 p-6 text-center sm:p-10">
          {live && (
            <p className="absolute left-5 top-5 flex items-center gap-2.5 rounded-full bg-ink-950 px-4 py-2 font-mono text-[13px] text-white">
              <span aria-hidden className="size-2.5 rounded-full bg-acid-400 shadow-glow-acid" />
              <span className="sr-only">Recording, </span>
              <span className="tabular-nums">{clock}</span>
            </p>
          )}

          <VoiceOrb tone={agentTalking ? "dusk" : "ember"} volume={live ? volume : undefined} />

          {live && <Waveform read={frequencies} bars={48} tone={agentTalking ? "dusk" : "ember"} className="-mt-4 h-12 w-full max-w-sm" />}

          <div className="w-full max-w-md rounded-card border border-white/70 bg-white/75 p-5 backdrop-blur-xl">
            {phase === "idle" || phase === "error" ? (
              <div className="space-y-4">
                <p className="text-muted">Find a quiet spot and use headphones if you can. The interviewer will guide you through a few situations. Just talk the way you normally would.</p>
                <button type="button" onClick={start} className={btnPrimary}>Start interview</button>
              </div>
            ) : phase === "starting" ? (
              <p role="status" className="font-medium text-ink">Connecting…</p>
            ) : live ? (
              <div className="space-y-4">
                <p role="status" aria-live="polite" className="text-lg font-semibold text-ink">{agentTalking ? "Interviewer is speaking" : "Listening to you"}</p>
                <button type="button" onClick={() => conversation.endSession()} className={btnSecondary}>End interview</button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-lg font-semibold text-ink">Thanks, that&rsquo;s the interview done.</p>
                <p className="text-muted">Your transcript is being processed now. Next, add a few things you&rsquo;ve written.</p>
                <Link href="/samples" className={`${btnPrimary} mt-2`}>Continue to writing samples</Link>
              </div>
            )}
            {error && <p role="alert" className={`mt-3 ${errorText}`}>{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScenarioChecklist({ covered }: { covered: string[] }) {
  return (
    <aside aria-labelledby="scenarios-h" className="rounded-panel bg-tray p-4">
      <h2 id="scenarios-h" className="px-2 pb-1 pt-1 font-semibold text-ink">Situations</h2>
      <p className="px-2 pb-3 text-sm text-muted">{covered.length} of {SCENARIOS.length} covered</p>
      <ul className="space-y-2">
        {SCENARIOS.map((s) => {
          const done = covered.includes(s.name);
          return (
            <li
              key={s.name}
              className={`flex items-center gap-3 rounded-full px-4 py-3 text-[15px] transition-colors duration-500 ${done ? "bg-ember-deep font-medium text-white" : "bg-surface text-muted"}`}
            >
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${done ? "bg-white" : "border border-faint"}`} />
              {s.label}
              <span className="sr-only">{done ? ", covered" : ", not yet"}</span>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
