import Link from "next/link";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`font-display text-[26px] font-bold leading-none tracking-[-0.045em] text-ink ${className}`}>
      timbre<span className="text-ember-gradient">.</span>
    </Link>
  );
}
