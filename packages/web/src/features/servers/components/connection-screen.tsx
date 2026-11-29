import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Danger } from "iconsax-react";
import type { ServerConnection } from "@termloop/shared";
import { Button } from "@/components/ui/button";
import { DeveloperTerminal } from "@betaversion/icons-react";
import { cn } from "@/lib/utils";
import { OsAvatar } from "./os-icon";

/** Shown one after another while connecting. Only things TermLoop really does. */
const TIPS = [
  "Open several servers at once: each gets a tab in the header, and you can drag tabs to reorder them.",
  "Files browses the server over SFTP, no extra setup on the server.",
  "Monitor shows live CPU, memory and disk use, and can kill a runaway process.",
  "Group servers and storage buckets into Projects to keep an environment together.",
  "Keep SSH keys in the Keychain and reuse them across servers.",
  "Desktop turns the server into a macOS-style desktop, with more apps in the App Store.",
];

export type ConnectionStage = "connecting" | "system-info" | "ready" | "error";

const STAGES: Record<Exclude<ConnectionStage, "error">, { label: string; target: number }> = {
  connecting: { label: "Opening SSH connection", target: 0.7 },
  "system-info": { label: "Reading system info", target: 0.95 },
  ready: { label: "Connected", target: 1 },
};

/** Eases the shown value towards the target and never goes backwards (groundtruth's loader). */
function useSmoothed(target: number) {
  const [shown, setShown] = useState(0);
  const value = useRef(0);
  const goal = useRef(target);
  goal.current = Math.max(goal.current, target);
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const g = goal.current;
      // Fast catch-up, plus a slow creep inside the step so the bar never looks frozen.
      value.current += (g - value.current) * (1 - Math.exp(-dt * 4));
      if (g < 1 && value.current > g - 0.01) value.current = Math.min(g + 0.04, value.current + dt * 0.006);
      setShown(value.current);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return shown;
}

/** This machine ── animated link ── the server. */
function ConnectionDiagram({ connection, stage }: { connection: ServerConnection; stage: ConnectionStage }) {
  const failed = stage === "error";
  const done = stage === "ready";
  const live = !failed && !done;

  return (
    <div className="flex w-full max-w-xl items-center gap-4 px-6">
      {/* Local end */}
      <div className="flex flex-col items-center gap-2">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-foreground/10 bg-foreground/5 backdrop-blur">
          <DeveloperTerminal size={40} />
        </div>
        <span className="text-[10px] font-semibold tracking-[0.3em] text-foreground/40 uppercase">You</span>
      </div>

      {/* The link */}
      <div className="relative h-16 flex-1">
        <div className="absolute inset-x-0 top-8 -translate-y-1/2">
          {failed ? (
            <div className="flex items-center gap-2">
              <span className="h-0.5 flex-1 bg-red-500/70" />
              <span className="text-xs font-bold text-red-600 dark:text-red-400">✕</span>
              <span className="h-0.5 flex-1 bg-red-500/20" />
            </div>
          ) : (
            <div
              className={cn(
                "h-0.5 w-full transition-colors duration-500",
                done && "bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)]",
              )}
              style={
                live
                  ? {
                      backgroundImage:
                        "repeating-linear-gradient(90deg, rgb(251 191 36 / 0.85) 0 12px, transparent 12px 24px)",
                      animation: "tl-flow 0.6s linear infinite",
                    }
                  : undefined
              }
            />
          )}
          {/* Packets travelling to the server */}
          {live &&
            [0, 0.6, 1.2].map((delay) => (
              <span
                key={delay}
                className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 shadow-[0_0_10px_3px_rgba(251,191,36,0.7)]"
                style={{ animation: `tl-travel 1.8s ease-in-out ${delay}s infinite` }}
              />
            ))}
        </div>
      </div>

      {/* Remote end */}
      <div className="flex flex-col items-center gap-2">
        <div className="relative">
          {live && (
            <div className="absolute top-1/2 left-1/2">
              {[0, 1.2].map((delay) => (
                <span
                  key={delay}
                  className="absolute size-16 rounded-2xl border-2 border-amber-400"
                  style={{ animation: `tl-ping 2.4s ease-out ${delay}s infinite` }}
                />
              ))}
            </div>
          )}
          <div
            className={cn(
              "relative rounded-2xl border bg-foreground/5 p-2 backdrop-blur transition-colors duration-500",
              failed ? "border-red-500/60" : done ? "border-amber-400/80" : "border-foreground/10",
            )}
          >
            <OsAvatar systemInfo={connection.systemInfo} size={46} color={connection.color} />
          </div>
        </div>
        <span className="max-w-24 truncate text-[10px] font-semibold tracking-[0.3em] text-foreground/40 uppercase">
          {connection.systemInfo?.distro && connection.systemInfo.distro !== "Unknown"
            ? connection.systemInfo.distro.split(" ")[0]
            : "Server"}
        </span>
      </div>
    </div>
  );
}

interface ConnectionScreenProps {
  connection: ServerConnection;
  stage: ConnectionStage;
  error?: string;
  /** Fading out: the server's page is ready underneath. */
  leaving: boolean;
  onRetry: () => void;
  onEdit: () => void;
}

/**
 * Full-screen connect sequence when a server is opened, styled after groundtruth's loading
 * screen: big italic name, mono address, live link diagram, shimmer progress bar.
 */
export function ConnectionScreen({ connection, stage, error, leaving, onRetry, onEdit }: ConnectionScreenProps) {
  const failed = stage === "error";
  const step = failed ? undefined : STAGES[stage];
  const shown = useSmoothed(leaving ? 1 : (step?.target ?? 0));
  const pct = Math.min(100, Math.floor(shown * 100));

  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  useEffect(() => {
    const id = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 6000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className={cn(
        "absolute inset-0 z-30 flex flex-col overflow-hidden bg-background text-foreground transition-opacity duration-700",
        leaving && "pointer-events-none opacity-0",
      )}
    >
      {/* Backdrop: dot grid, amber glow, vignette, scanlines */}
      <div className="absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.09)_1px,transparent_1px)] [background-size:22px_22px]" />
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-700",
          failed
            ? "bg-[radial-gradient(ellipse_at_center,rgba(239,68,68,0.16),transparent_60%)]"
            : "bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.18),transparent_60%)]",
        )}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,hsl(var(--background)/0.9)_100%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,hsl(var(--foreground)/0.025)_0px,hsl(var(--foreground)/0.025)_1px,transparent_1px,transparent_3px)]" />

      {/* Top bar */}
      <div className="relative flex items-center justify-between p-5 md:p-8">
        <div className="flex items-center gap-3">
          <span className="h-6 w-1.5 -skew-x-12 bg-amber-400" />
          <span className="text-sm font-black tracking-[0.35em] text-foreground/90 uppercase">TermLoop</span>
        </div>
        <Button variant="ghost" size="sm" asChild className="text-foreground/60 hover:bg-foreground/10 hover:text-foreground">
          <Link to="/">Back to servers</Link>
        </Button>
      </div>

      {/* Middle: the link */}
      <div className="relative flex flex-1 items-center justify-center">
        <ConnectionDiagram connection={connection} stage={stage} />
      </div>

      {/* Bottom block */}
      <div className="relative flex flex-col gap-6 p-5 md:p-8 md:pb-10">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="min-w-0 animate-rise">
            <div
              className={cn(
                "mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.4em] uppercase",
                failed ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400",
              )}
            >
              <span className={cn("h-px w-8", failed ? "bg-red-400" : "bg-amber-400")} />
              {failed ? "Connection lost" : stage === "ready" ? "Connected" : "Now connecting"}
            </div>
            <h1 className="max-w-[18ch] truncate text-4xl leading-none font-black tracking-tight uppercase italic md:text-6xl">
              {connection.name}
            </h1>
            <div className="mt-3 font-mono text-xs tracking-widest text-foreground/50">
              {connection.username}@{connection.host}:{connection.port}
            </div>
          </div>

          {!failed && (
            <div
              key={tip}
              className="hidden max-w-sm border-l-2 border-amber-400/80 bg-background/60 px-4 py-3 backdrop-blur-sm animate-rise sm:block"
            >
              <div className="mb-1.5 text-[10px] font-bold tracking-[0.3em] text-amber-600 dark:text-amber-400 uppercase">Tip</div>
              <p className="text-sm leading-snug text-foreground/80">{TIPS[tip]}</p>
            </div>
          )}
        </div>

        {failed ? (
          <div className="flex max-w-xl flex-col gap-4 border-l-2 border-red-500 bg-red-500/10 dark:bg-red-950/40 p-4 backdrop-blur-sm animate-rise">
            <div className="flex items-start gap-3">
              <Danger size={20} color="currentColor" className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
              <div className="min-w-0">
                <div className="font-semibold">Couldn&apos;t reach {connection.host}</div>
                <div className="mt-1 font-mono text-xs break-words text-foreground/70">{error || "Connection failed"}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={onRetry}>Try again</Button>
              <Button variant="outline" onClick={onEdit} className="border-foreground/15 bg-transparent text-foreground hover:bg-foreground/10">
                Edit connection
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold tracking-wider text-foreground/90 uppercase">{step?.label}</div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-foreground/40">
                  {stage === "connecting"
                    ? `ssh ${connection.username}@${connection.host} -p ${connection.port}`
                    : stage === "system-info"
                      ? "uname · /etc/os-release"
                      : "session ready"}
                </div>
              </div>
              <div className="font-mono text-3xl leading-none font-bold tabular-nums">
                {pct}
                <span className="text-lg text-foreground/50">%</span>
              </div>
            </div>
            {/* Progress bar */}
            <div className="relative h-2 w-full overflow-hidden bg-foreground/10 [clip-path:polygon(0_0,100%_0,calc(100%-6px)_100%,0_100%)]">
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 shadow-[0_0_16px_rgba(251,191,36,0.8)]"
                style={{ width: `${shown * 100}%` }}
              >
                <div
                  className="absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                  style={{ animation: "tl-shimmer 1.6s linear infinite" }}
                />
              </div>
              {/* Segment ticks */}
              <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_calc(10%-2px),rgba(0,0,0,0.6)_calc(10%-2px),rgba(0,0,0,0.6)_10%)]" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
