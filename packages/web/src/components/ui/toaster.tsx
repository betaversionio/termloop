"use client";

import { Danger, InfoCircle, TickCircle } from "iconsax-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";

/** Auto-close time; the countdown bar under each toast runs for the same length. */
const DURATION = 5000;

const TONES = {
  default: { icon: InfoCircle, tile: "bg-primary/10 text-primary", bar: "bg-primary" },
  success: { icon: TickCircle, tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500" },
  destructive: { icon: Danger, tile: "bg-destructive/10 text-destructive", bar: "bg-destructive" },
} as const;

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider duration={DURATION}>
      {toasts.map(function ({ id, title, description, action, variant, duration, ...props }) {
        const tone = TONES[variant ?? "default"];
        const ToneIcon = tone.icon;
        return (
          <Toast key={id} variant={variant} duration={duration} {...props}>
            {/* Slanted accent on the left edge */}
            <span className={cn("absolute inset-y-3 left-0 w-1 -skew-x-12 rounded-r-full", tone.bar)} />
            <div className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", tone.tile)}>
              <ToneIcon size={17} color="currentColor" variant="Bulk" />
            </div>
            <div className="grid min-w-0 flex-1 gap-0.5 pt-0.5">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose />
            {/* Countdown; pauses while hovered, like Radix's own timer. */}
            <span
              className={cn(
                "absolute bottom-0 left-0 h-0.5 origin-left opacity-60 group-hover:[animation-play-state:paused]",
                tone.bar,
              )}
              style={{ width: "100%", animation: `tl-toast-countdown ${duration ?? DURATION}ms linear forwards` }}
            />
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}
