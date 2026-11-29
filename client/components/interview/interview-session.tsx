"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { rebuildWithInterviewAction, resetInterviewAction } from "@/app/(app)/interview/actions";
import { VoiceOrb } from "@/components/voice-orb";
import { Waveform } from "@/components/waveform";
import { SCENARIOS, sessionVariables, type Segment } from "@/lib/interview";
import { btnPrimary, btnQuiet, btnSecondary, errorText } from "@/lib/ui";

type Props = { initialAnswered: string[]; hasProfile: boolean };

export function InterviewSession(props: Props) {
  return (
    <ConversationProvider>
      <Session {...props} />
    </ConversationProvider>
  );
}

// idle: nothing answered yet. paused: some answered, no call running. finished: user is done.
type Phase = "idle" | "starting" | "live" | "paused" | "finished";

const REBUILD_ERRORS = {
  processing: "Your answers are still being processed. Try again in a minute.",
  nothing: "Answer at least one question or add 3 writing samples first.",
  rate_limited: "You've built several profiles today. Try again tomorrow.",
  unavailable: "The build service isn't reachable right now. Try again in a minute.",
} as const;

function Session({ initialAnswered, hasProfile }: Props) {
  const router = useRouter();
  const total = SCENARIOS.length;
  const [answered, setAnswered] = useState<string[]>(initialAnswered);
  const [phase, setPhase] = useState<Phase>(initialAnswered.length === total ? "finished" : initialAnswered.length ? "paused" : "idle");
  const [current, setCurrent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [confirmRedo, setConfirmRedo] = useState(false);
  const [pending, startTransition] = useTransition();

  const segments = useRef<Segment[]>([]);
  const answeredRef = useRef(answered);
  const intent = useRef<"pause" | "finish" | null>(null);
  const connectedAt = useRef(0);
  const interviewId = useRef<string | null>(null);
  const conversation = useConversation();

  // The audio readers below run every frame; keep them stable and read the latest speaker from a ref.
  const convo = useRef(conversation);
  useEffect(() => {
    convo.current = conversation;
    answeredRef.current = answered;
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
    // A question asked but never answered (paused or finished right after) is marked so resume asks it again.
    const final = segments.current.map((s) => ({ ...s, answered: s.answered ?? false }));
    await fetch(`/api/interviews/${interviewId.current}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segments: final }),
      keepalive: true,
    }).catch(() => {});
  }

  async function start() {
    setError(null);
    setConfirmRedo(false);
    setPhase("starting");
    try {
      // Ask for the mic up front so the browser prompt appears before the agent talks.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setPhase(answeredRef.current.length ? "paused" : "idle");
      return setError("Timbre needs microphone access for the interview. Allow it in your browser and try again.");
    }

    const res = await fetch("/api/elevenlabs/session", { cache: "no-store" });
    if (!res.ok) {
      setPhase(answeredRef.current.length ? "paused" : "idle");
      return setError(res.status === 429 ? "You've started a lot of interview sessions today. Try again tomorrow." : "The voice service isn't available right now. Try again in a minute.");
    }
    const { signedUrl } = (await res.json()) as { signedUrl: string };

    segments.current = [];
    interviewId.current = null;
    intent.current = null;
    setCurrent(null);

    conversation.startSession({
      signedUrl,
      dynamicVariables: sessionVariables(answeredRef.current),
      clientTools: {
        mark_scenario: ({ name }: { name?: unknown }) => {
          if (typeof name !== "string" || !SCENARIOS.some((s) => s.name === name)) return "ignored";
          segments.current.push({ name, atSec: Math.round((Date.now() - connectedAt.current) / 1000) });
          setCurrent(name);
          return "ok";
        },
      },
      onMessage: (m) => {
        // The first thing the user says after a question is asked counts as answering it.
        if (m.source !== "user") return;
        const seg = segments.current.at(-1);
        if (!seg || seg.answered) return;
        seg.answered = true;
        setAnswered((a) => (a.includes(seg.name) ? a : [...a, seg.name]));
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
        saveSegments();
        setCurrent(null);
        const done = answeredRef.current.length;
        // A dropped call is treated like a pause, so nothing answered is lost.
        if (intent.current === "finish" || done === total) setPhase(done ? "finished" : "idle");
        else setPhase(done ? "paused" : "idle");
      },
      onError: (message) => {
        console.error("voice session error", message);
        setError("The call dropped. Your answers so far are kept, so you can resume.");
      },
    });
  }

  function stop(kind: "pause" | "finish") {
    intent.current = kind;
    conversation.endSession();
  }

  function redo() {
    startTransition(async () => {
      await resetInterviewAction();
      setAnswered([]);
      setConfirmRedo(false);
      setError(null);
      setPhase("idle");
    });
  }

  function rebuild() {
    setError(null);
    startTransition(async () => {
      const res = await rebuildWithInterviewAction();
      if (res.jobId) router.push(`/building?job=${res.jobId}`);
      else if (res.error) setError(REBUILD_ERRORS[res.error]);
    });
  }

  const live = phase === "live";
  const agentTalking = live && conversation.isSpeaking;
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const currentQuestion = SCENARIOS.find((s) => s.name === current);
  const count = `${answered.length} of ${total}`;

  const redoControl = confirmRedo ? (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="text-sm text-muted">Delete this interview and start over?</span>
      <button type="button" onClick={redo} disabled={pending} className={btnQuiet}>{pending ? "Deleting…" : "Yes, start over"}</button>
      <button type="button" onClick={() => setConfirmRedo(false)} className={btnQuiet}>Cancel</button>
    </div>
  ) : (
    <button type="button" onClick={() => setConfirmRedo(true)} className={btnQuiet}>Redo interview</button>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <QuestionList answered={answered} current={current} />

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
            {phase === "idle" ? (
              <div className="space-y-4">
                <p className="text-muted">
                  Up to five short questions about you, like where you grew up or a story from when you were a kid. Answer one or all five, pause anytime, and come back later. Headphones help.
                </p>
                <button type="button" onClick={start} className={btnPrimary}>Start interview</button>
              </div>
            ) : phase === "starting" ? (
              <p role="status" className="font-medium text-ink">Connecting…</p>
            ) : live ? (
              <div className="space-y-4">
                <p role="status" aria-live="polite" className="text-sm font-medium text-muted">
                  {agentTalking ? "Interviewer is speaking" : "Listening to you"} · {count} answered
                </p>
                {currentQuestion && <p className="text-lg font-semibold leading-snug text-ink">{currentQuestion.question}</p>}
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => stop("pause")} className={btnSecondary}>Pause</button>
                  <button type="button" onClick={() => stop("finish")} className={btnPrimary}>Finish</button>
                </div>
                <p className="text-xs text-muted">Take your time. The interviewer waits while you think.</p>
              </div>
            ) : phase === "paused" ? (
              <div className="space-y-4">
                <p className="text-lg font-semibold text-ink">Paused. You&rsquo;ve answered {count}.</p>
                <p className="text-muted">Pick up where you left off, or finish here. One answer is already enough to work with.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={start} className={btnPrimary}>Resume</button>
                  <button type="button" onClick={() => setPhase("finished")} className={btnSecondary}>Finish here</button>
                </div>
                {redoControl}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-lg font-semibold text-ink">
                  {answered.length ? `Thanks, you answered ${count}.` : "Interview finished."}
                </p>
                {hasProfile ? (
                  <>
                    <p className="text-muted">Rebuild your profile to include your answers. Give it a minute after finishing so your answers are processed.</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={rebuild} disabled={pending || !answered.length} className={btnPrimary}>
                        {pending ? "Starting…" : "Rebuild my profile"}
                      </button>
                      {answered.length < total && <button type="button" onClick={start} className={btnSecondary}>Answer more</button>}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-muted">
                      {answered.length
                        ? "Build your profile from your answers now, or add a few things you've written first for a fuller profile."
                        : "Add a few things you've written to build your profile."}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {answered.length > 0 && (
                        <button type="button" onClick={rebuild} disabled={pending} className={btnPrimary}>
                          {pending ? "Starting…" : "Build my profile"}
                        </button>
                      )}
                      <Link href="/samples" className={answered.length ? btnSecondary : btnPrimary}>Add writing samples</Link>
                      {answered.length > 0 && answered.length < total && <button type="button" onClick={start} className={btnSecondary}>Answer more</button>}
                    </div>
                  </>
                )}
                {redoControl}
              </div>
            )}
            {error && <p role="alert" className={`mt-3 ${errorText}`}>{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function QuestionList({ answered, current }: { answered: string[]; current: string | null }) {
  return (
    <aside aria-labelledby="questions-h" className="rounded-panel bg-tray p-4">
      <h2 id="questions-h" className="px-2 pb-1 pt-1 font-semibold text-ink">Questions</h2>
      <p className="px-2 pb-3 text-sm text-muted">{answered.length} of {SCENARIOS.length} answered · any number is fine</p>
      <ol className="space-y-2">
        {SCENARIOS.map((s) => {
          const done = answered.includes(s.name);
          const now = current === s.name && !done;
          return (
            <li
              key={s.name}
              aria-current={now ? "step" : undefined}
              className={`flex items-center gap-3 rounded-full px-4 py-3 text-[15px] transition-colors duration-500 ${
                done ? "bg-ember-deep font-medium text-white" : now ? "bg-surface font-medium text-ink ring-2 ring-ember-500" : "bg-surface text-muted"
              }`}
            >
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${done ? "bg-white" : now ? "bg-ember-500" : "border border-faint"}`} />
              {s.label}
              <span className="sr-only">{done ? ", answered" : now ? ", being asked now" : ", not yet"}</span>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
