import { ArrowRight2, Copy, ExportSquare, Global, StopCircle, Warning2 } from "iconsax-react";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import type { TunnelInfo } from "@termloop/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { cn, formatBytes } from "@/lib/utils";

dayjs.extend(relativeTime);

interface TunnelCardProps {
  tunnel: TunnelInfo;
  onStop: (id: string) => void;
  stopping?: boolean;
  /** Show which server it goes through (on the all-servers page). */
  showServer?: boolean;
}

/** One active forward: local address → remote target, live traffic, open/copy/stop. */
export function TunnelCard({ tunnel: t, onStop, stopping, showServer }: TunnelCardProps) {
  const exposed = t.bindHost !== "127.0.0.1" && t.bindHost !== "localhost";
  const local = `localhost:${t.localPort}`;
  const busy = t.activeConnections > 0;

  const copy = async () => {
    await navigator.clipboard.writeText(local);
    toast({ variant: "success", title: "Copied", description: local, duration: 2000 });
  };

  return (
    <div
      className={cn(
        "group rounded-xl border bg-card p-4 transition-colors animate-rise",
        t.lastError ? "border-destructive/30" : "border-border hover:border-primary/40",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* local → remote */}
        <div className="flex min-w-0 items-center gap-2 font-mono text-sm">
          <span className="rounded-md bg-primary/10 px-2 py-1 font-semibold text-primary">{local}</span>
          <ArrowRight2 size={14} color="currentColor" className="shrink-0 text-muted-foreground" />
          <span className="truncate rounded-md bg-muted px-2 py-1">
            {t.remoteHost}:{t.remotePort}
          </span>
          {showServer && (
            <span className="hidden truncate font-sans text-xs text-muted-foreground sm:inline">
              via <span className="font-medium text-foreground">{t.connectionName}</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={copy} aria-label={`Copy ${local}`} title="Copy address">
            <Copy size={15} color="currentColor" />
          </Button>
          <Button variant="ghost" size="icon-sm" asChild title="Open in browser">
            <a href={`http://${local}`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${local}`}>
              <ExportSquare size={15} color="currentColor" />
            </a>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onStop(t.id)}
            disabled={stopping}
            className="h-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <StopCircle size={15} color="currentColor" />
            Stop
          </Button>
        </div>
      </div>

      {/* status + traffic */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className={cn("size-1.5 rounded-full", busy ? "bg-emerald-500" : "bg-muted-foreground/40")} />
          {busy ? `${t.activeConnections} open` : "Idle"}
        </span>
        <span className="font-mono">{t.totalConnections} total</span>
        <span className="font-mono">↓ {formatBytes(t.bytesIn)}</span>
        <span className="font-mono">↑ {formatBytes(t.bytesOut)}</span>
        <span>started {dayjs(t.createdAt).fromNow()}</span>
        {showServer && <span className="sm:hidden">via {t.connectionName}</span>}
        {exposed && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-600 dark:text-amber-400">
            <Global size={12} color="currentColor" />
            Exposed on {t.bindHost}
          </span>
        )}
      </div>

      {t.lastError && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <Warning2 size={14} color="currentColor" className="mt-px shrink-0" />
          <span className="break-words">{t.lastError}</span>
        </div>
      )}
    </div>
  );
}
