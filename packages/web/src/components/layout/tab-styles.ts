import { cn } from "@/lib/utils";

/**
 * Shared look for the top-bar tabs (TermLoop home tab and server/storage tabs): slanted
 * (parallelogram) tabs, like the slanted accents elsewhere in the app. Only the background
 * (::before) is skewed, so text and icons stay upright.
 *
 * Active: raised card with a glowing amber stripe on its left edge (::after) and bold text.
 * Inactive: quiet, dimmed icons that light up on hover.
 */
export function topTabClass(active: boolean, extra?: string) {
  return cn(
    "group relative isolate flex h-8 shrink-0 items-center gap-2 text-sm transition-colors duration-200",
    // slanted background
    "before:absolute before:inset-0 before:-z-10 before:-skew-x-12 before:rounded-md before:border before:transition-all before:duration-200",
    // left accent stripe, slanted to match
    "after:pointer-events-none after:absolute after:inset-y-1 after:left-0 after:w-[3px] after:-skew-x-12 after:rounded-full after:bg-primary after:transition-all after:duration-200",
    active
      ? "font-semibold text-foreground before:border-border before:bg-background before:shadow-[0_1px_2px_rgba(0,0,0,0.08),0_6px_16px_-8px_hsl(var(--primary)/0.5)] dark:before:border-white/10 after:opacity-100 after:shadow-[0_0_10px_hsl(var(--primary)/0.85)] [&_.tab-icon]:opacity-100"
      : "text-muted-foreground before:border-transparent after:scale-y-0 after:opacity-0 hover:text-foreground hover:before:bg-foreground/5 [&_.tab-icon]:opacity-60 [&_.tab-icon]:saturate-50 hover:[&_.tab-icon]:opacity-100 hover:[&_.tab-icon]:saturate-100",
    extra,
  );
}
