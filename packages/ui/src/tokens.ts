import { cn } from "./cn";

// Moderne-style tokens shared by the admin and doctor portals. Blush paper carries the working surface, white
// cards sit on it, and Deep Indigo is reserved for the rail and the hero bands. Coral is the only filled action
// on light surfaces. UI radii are 4px, featured surfaces take 15px, and nothing carries a drop shadow.
// Keep each string literal so Tailwind's content scanner can see it.

export type Tone = "emerald" | "amber" | "red" | "blue" | "violet" | "neutral";

export const TONE_CLASS: Record<Tone, string> = {
  emerald: "text-accent-emerald bg-accent-emerald/10 border-accent-emerald/25",
  amber: "text-accent-amber bg-accent-amber/10 border-accent-amber/25",
  red: "text-accent-red bg-accent-red/10 border-accent-red/25",
  blue: "text-accent-teal bg-accent-teal/10 border-accent-teal/25",
  violet: "text-accent-violet bg-accent-violet/10 border-accent-violet/25",
  neutral: "text-text-secondary bg-aura-s2 border-aura-line2",
};

export const TONE_TEXT: Record<Tone, string> = {
  emerald: "text-accent-emerald",
  amber: "text-accent-amber",
  red: "text-accent-red",
  blue: "text-accent-teal",
  violet: "text-accent-violet",
  neutral: "text-text-secondary",
};

// The working sheet: blush paper inside the indigo frame. On phones it nearly fills the screen.
export const SHEET = "m-2 flex min-h-[calc(100dvh-1rem)] min-w-0 flex-1 flex-col rounded-featured bg-aura-canvas md:m-4 md:min-h-[calc(100dvh-2rem)]";
// Grouped content: a white card on blush, with 20px padding, no border and no shadow.
export const PANEL = "rounded bg-aura-s1 p-5";
// The figure of the moment: an indigo band with white type.
export const HERO = "relative isolate overflow-hidden rounded-featured bg-frame p-6 text-white md:p-8";
// A soft peach card for a gauge or a status figure. Graphite text on peach clears 8 to 1.
export const PEACH = "relative isolate overflow-hidden rounded-featured bg-peach p-6 text-peach-ink md:p-8";
export const SKELETON = "rounded bg-aura-s3";
export const PILL = "inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2.5 py-1 font-display text-[13px] font-medium";

// Section titles sit above their cards, in the display face at subheading size.
export const SECTION_TITLE = "font-display text-subheading font-medium tracking-tight text-text-primary";
// Captions and table headers stay in sentence case. Figures and identifiers use tabular numerals.
export const LABEL = "text-[13px] font-medium text-text-muted";
export const TABLE_HEAD = "border-b border-aura-line text-[13px] font-medium text-text-muted whitespace-nowrap";
export const NUM = "font-mono tabular-nums whitespace-nowrap text-text-secondary";
export const MONEY = "font-mono tabular-nums whitespace-nowrap font-semibold text-text-primary";

export const INPUT =
  "w-full rounded border border-aura-line2 bg-aura-s1 px-4 py-2.5 text-body text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-blue focus:ring-1 focus:ring-accent-blue transition-colors duration-150";
export const ERROR_TEXT = "text-xs text-accent-red";
export const ERROR_BOX = "rounded border border-accent-red/35 bg-accent-red/10 px-4 py-3 text-xs text-accent-red";

const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-aura-canvas";

// Primary action: coral fill, ink label, 4px radius and the signature 0.2em tracking at 16px.
export const BTN_PRIMARY = cn(
  "inline-flex items-center justify-center gap-2 rounded bg-accent-action px-5 py-3 font-display text-body font-medium tracking-ui text-ink transition-colors duration-150 hover:brightness-95 active:bg-accent-action/85 disabled:opacity-60 disabled:cursor-not-allowed",
  FOCUS_RING,
);
export const BTN_PRIMARY_BLOCK = cn(BTN_PRIMARY, "w-full px-6 py-4");
// Secondary action on light surfaces: a 1px graphite outline and no fill.
export const BTN_SECONDARY_BLOCK =
  "inline-flex w-full items-center justify-center gap-2 rounded border border-aura-line2 bg-transparent px-6 py-4 font-display text-body font-medium tracking-ui text-text-primary transition-colors duration-150 hover:bg-aura-s1 disabled:opacity-60";
export const BTN_DANGER = cn(
  "inline-flex items-center justify-center gap-2 rounded bg-accent-red px-5 py-3 font-display text-body font-medium tracking-ui text-white transition-colors duration-150 hover:bg-accent-red/90 active:bg-accent-red/80 disabled:opacity-60 disabled:cursor-not-allowed",
  FOCUS_RING,
);
export const BTN_DANGER_BLOCK = cn(BTN_DANGER, "w-full px-6 py-4");
export const BTN_OUTLINE_DANGER_BLOCK =
  "inline-flex w-full items-center justify-center gap-2 rounded border border-accent-red/50 px-6 py-4 font-display text-body font-medium tracking-ui text-accent-red transition-colors duration-150 hover:bg-accent-red/10 disabled:opacity-60";
// Text action: violet text over a lilac underline, so links stay quieter than the gradient headlines.
export const BTN_TEXT =
  "rounded px-2 py-1.5 font-display text-[14px] font-medium text-accent-blue underline decoration-accent-lilac decoration-1 underline-offset-4 transition-colors duration-150 hover:text-text-primary disabled:opacity-60";
export const BTN_DANGER_SM =
  "inline-flex items-center gap-1.5 rounded bg-accent-red px-3 py-1.5 font-display text-[14px] font-medium text-white transition-colors duration-150 hover:bg-accent-red/90 disabled:opacity-60";
// Ghost button for the indigo bands: a 1px white outline and no fill.
export const BTN_GHOST_DARK =
  "inline-flex items-center justify-center gap-2 rounded border border-white px-5 py-3 font-display text-body font-medium tracking-ui text-white transition-colors duration-150 hover:bg-white/10 disabled:opacity-60";

// Floating action pill: reveals on row hover, row focus, or when the row is active.
export const ROW_REVEAL = "opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100";
export const ROW_PILL = "inline-flex items-center gap-2 rounded bg-aura-s1 border border-aura-line2 px-4 py-2";
export const ROW_MICRO = cn(
  "p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-aura-s2 transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-text-muted",
  FOCUS_RING,
);
