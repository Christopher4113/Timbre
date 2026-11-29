// Shared class strings so pages stay consistent with docs/design-instructions.md.
const press = "transition-[box-shadow,transform,border-color,background-color] duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

export const btnPrimary = `inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-ember-deep px-6 text-base font-bold text-white hover:shadow-glow-ember disabled:shadow-none ${press}`;
export const btnSecondary = `inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 font-medium text-ink hover:border-ink ${press}`;
export const btnInk = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-white hover:bg-ink-800 ${press}`;
export const btnDanger = `inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-ember-800 px-5 font-bold text-white ${press}`;
export const btnQuiet = "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted transition-colors hover:bg-chip hover:text-ink";

export const card = "rounded-card border border-line bg-surface shadow-soft";
export const tray = "rounded-panel bg-tray p-3 sm:p-4";
export const field =
  "w-full rounded-[20px] border border-line bg-surface px-5 py-4 text-ink placeholder:text-faint transition-shadow focus:border-ember-500 focus:outline-none focus:ring-4 focus:ring-ember-500/15";

export const chip = "inline-flex w-fit items-center rounded-full bg-chip px-3 py-1 font-mono text-[13px] font-medium text-muted";
export const h1 = "font-display text-[40px] font-semibold leading-[1.02] tracking-[-0.03em] text-ink sm:text-[56px]";
export const h2 = "font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[28px]";
export const lede = "max-w-2xl text-[17px] leading-relaxed text-muted";
export const errorText = "text-sm font-medium text-ember-800";

/** Colored tag per writing context. Literal strings so Tailwind sees every class. */
export const CONTEXT_TONE: Record<string, { chip: string; checked: string }> = {
  casual: { chip: "bg-ember-peach/35 text-ink", checked: "peer-checked:border-ember-peach peer-checked:bg-ember-peach/35 peer-checked:text-ink" },
  email: { chip: "bg-dusk-50 text-dusk-500", checked: "peer-checked:border-dusk-500 peer-checked:bg-dusk-50 peer-checked:text-dusk-500" },
  social: { chip: "bg-ember-50 text-ember-800", checked: "peer-checked:border-ember-500 peer-checked:bg-ember-50 peer-checked:text-ember-800" },
  longform: { chip: "bg-ink text-white", checked: "peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white" },
  outreach: { chip: "bg-ember-50 text-ember-800", checked: "" },
  application: { chip: "bg-dusk-50 text-dusk-500", checked: "" },
  technical: { chip: "bg-ink text-white", checked: "peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white" },
  other: { chip: "bg-chip text-muted", checked: "peer-checked:border-faint peer-checked:bg-chip peer-checked:text-ink" },
  general: { chip: "bg-chip text-muted", checked: "" },
};
