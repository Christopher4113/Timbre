/** "123 / 8,000 characters" under a text field. Turns ember near the limit. */
export function CharCount({ value, max }: { value: string; max: number }) {
  const n = value.length;
  return (
    <p className={`mt-1.5 text-right font-mono text-[12px] tabular-nums ${n >= max * 0.9 ? "text-ember-800" : "text-faint"}`}>
      {n.toLocaleString()} / {max.toLocaleString()} characters
    </p>
  );
}
