import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Clock,
  CommandSquare,
  Cpu,
  Driver,
  FolderOpen,
  Monitor,
  Ram,
  RefreshCircle,
  Chart,
} from "iconsax-react";
import type { Icon } from "iconsax-react";
import type { ServerConnection, ServerStats, ServerSystemInfo } from "@termloop/shared";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatUptime } from "@/lib/utils";
import { useStats, useSystemInfo } from "@/features/servers/monitor";
import { statsApi } from "@/features/servers/monitor/api";
import { connectionsApi } from "@/features/servers/api";
import { toast } from "@/hooks/use-toast";
import { OsAvatar } from "@/features/servers/components/os-icon";

interface OverviewPageProps {
  connectionId: string;
  connection: ServerConnection;
}

type Status = "connected" | "connecting" | "disconnected";

/** Amber while healthy, orange when busy, red when nearly full. */
function levelColor(pct: number) {
  if (pct >= 90) return { stroke: "stroke-red-500", text: "text-red-500", bar: "bg-red-500" };
  if (pct >= 70) return { stroke: "stroke-orange-500", text: "text-orange-500", bar: "bg-orange-500" };
  return { stroke: "stroke-primary", text: "text-primary", bar: "bg-primary" };
}

function formatMB(mb: number) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
}

function StatusPill({ status }: { status: Status }) {
  const tone =
    status === "connected"
      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-emerald-500/20"
      : status === "connecting"
        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-amber-500/20"
        : "bg-destructive/10 text-destructive ring-destructive/20";
  const dot = status === "connected" ? "bg-emerald-500" : status === "connecting" ? "bg-amber-500" : "bg-destructive";
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset", tone)}>
      <span className="relative flex size-2">
        {status !== "disconnected" && (
          <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", dot)} />
        )}
        <span className={cn("relative inline-flex size-2 rounded-full", dot)} />
      </span>
      {status === "connected" ? "Connected" : status === "connecting" ? "Connecting" : "Disconnected"}
    </span>
  );
}

function Chip({ icon: ChipIcon, children, mono }: { icon: Icon; children: ReactNode; mono?: boolean }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-background/60 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur">
      <ChipIcon size={13} color="currentColor" className="shrink-0" />
      <span className={cn("truncate", mono && "font-mono")}>{children}</span>
    </span>
  );
}

/** Server identity, live status, quick facts and the main actions. */
function Hero({
  connection,
  connectionId,
  status,
  stats,
  systemInfo,
  onReconnect,
  reconnecting,
}: {
  connection: ServerConnection;
  connectionId: string;
  status: Status;
  stats?: ServerStats;
  systemInfo?: ServerSystemInfo;
  onReconnect: () => void;
  reconnecting: boolean;
}) {
  const navigate = useNavigate();
  const go = (path: string) => navigate({ to: `/server/${connectionId}/${path}` });
  const distro = systemInfo?.distro && systemInfo.distro !== "Unknown" ? systemInfo.distro : undefined;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-card animate-rise">
      {/* Dot grid + amber glow, like the connection screen */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.07)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-primary/15 blur-3xl" />

      <div className="relative flex flex-col gap-6 p-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className="rounded-2xl border border-border bg-background/60 p-1.5 backdrop-blur">
            <OsAvatar systemInfo={connection.systemInfo ?? systemInfo} size={56} color={connection.color} />
          </div>
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold tracking-[0.35em] text-primary uppercase">
              <span className="h-px w-6 bg-primary" />
              Server overview
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="truncate text-3xl leading-none font-black tracking-tight">{connection.name}</h1>
              <StatusPill status={reconnecting ? "connecting" : status} />
              {status === "disconnected" && (
                <Button variant="outline" size="sm" onClick={onReconnect} disabled={reconnecting} className="h-7">
                  <RefreshCircle size={14} color="currentColor" className={cn(reconnecting && "animate-spin")} />
                  {reconnecting ? "Reconnecting" : "Reconnect"}
                </Button>
              )}
            </div>
            <p className="mt-2 font-mono text-sm text-muted-foreground">
              {connection.username}@{connection.host}
              <span className="text-muted-foreground/60">:{connection.port}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {distro && <Chip icon={Monitor}>{distro}</Chip>}
              {stats?.hostname && <Chip icon={CommandSquare} mono>{stats.hostname}</Chip>}
              {stats && <Chip icon={Clock}>up {formatUptime(stats.uptime)}</Chip>}
              {connection.tags?.map((t) => (
                <span key={t} className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button onClick={() => go("terminal")}>
            <CommandSquare size={16} color="currentColor" variant="Bulk" />
            Terminal
          </Button>
          <Button variant="outline" onClick={() => go("files")}>
            <FolderOpen size={16} color="currentColor" />
            Files
          </Button>
          <Button variant="outline" onClick={() => go("monitor")}>
            <Activity size={16} color="currentColor" />
            Monitor
          </Button>
          <Button
            variant="outline"
            onClick={() => window.open(`/server/${connectionId}/os`, "_blank", "noopener,noreferrer")}
          >
            <Monitor size={16} color="currentColor" />
            Desktop
          </Button>
        </div>
      </div>
    </section>
  );
}

/** Ring gauge with the value in the middle. */
function Ring({ pct }: { pct: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const { stroke } = levelColor(clamped);
  return (
    <svg viewBox="0 0 72 72" className="size-[72px] -rotate-90">
      <circle cx="36" cy="36" r={r} fill="none" strokeWidth="7" className="stroke-muted" />
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamped / 100)}
        className={cn(stroke, "transition-[stroke-dashoffset] duration-700 ease-out")}
      />
    </svg>
  );
}

function GaugeCard({
  icon: GaugeIcon,
  label,
  pct,
  value,
  details,
  delay,
}: {
  icon: Icon;
  label: string;
  /** 0–100; drives the ring and colour. */
  pct: number;
  /** Shown in the middle of the ring. */
  value: string;
  details: { label: string; value: string }[];
  delay: number;
}) {
  const { text } = levelColor(pct);
  return (
    <div
      className="group rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 animate-rise"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-muted-foreground uppercase">
        <GaugeIcon size={14} color="currentColor" variant="Bulk" className={text} />
        {label}
      </div>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <Ring pct={pct} />
          <div className={cn("absolute inset-0 flex items-center justify-center font-mono text-sm font-bold tabular-nums", text)}>
            {value}
          </div>
        </div>
        <dl className="min-w-0 flex-1 space-y-1.5 text-xs">
          {details.map((d) => (
            <div key={d.label} className="flex items-baseline justify-between gap-2">
              <dt className="shrink-0 text-muted-foreground">{d.label}</dt>
              <dd className="truncate font-mono font-medium" title={d.value}>
                {d.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function Panel({
  title,
  icon: PanelIcon,
  action,
  delay,
  children,
}: {
  title: string;
  icon: Icon;
  action?: ReactNode;
  delay: number;
  children: ReactNode;
}) {
  return (
    <section
      className="overflow-hidden rounded-xl border border-border bg-card animate-rise"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
            <PanelIcon size={15} color="currentColor" variant="Bulk" />
          </div>
          <h2 className="text-sm font-semibold">{title}</h2>
        </div>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function OverviewPage({ connectionId, connection }: OverviewPageProps) {
  const { data: statsData, isLoading: statsLoading } = useStats(connectionId);
  const { data: sysData, isLoading: sysLoading } = useSystemInfo(connectionId);
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const stats = statsData?.data as ServerStats | undefined;
  const systemInfo = sysData?.data as ServerSystemInfo | undefined;
  const status: Status = statsLoading ? "connecting" : stats ? "connected" : "disconnected";
  const statsError = statsData && !statsData.success ? statsData.error : undefined;

  /** Re-opens the SSH session (reusing it if it's still alive), then reloads stats and system info. */
  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      const res = await connectionsApi.connect(connectionId);
      if (!res.success) {
        toast({ variant: "destructive", title: "Couldn't reconnect", description: res.error || "Connection failed" });
        return;
      }
      queryClient.setQueryData(["server-session", connectionId], true);
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["stats", connectionId] }),
        queryClient.invalidateQueries({ queryKey: ["system-info", connectionId] }),
      ]);
      const fresh = queryClient.getQueryData<{ success: boolean }>(["stats", connectionId]);
      if (fresh?.success) toast({ variant: "success", title: "Reconnected", description: `${connection.name} is back online.` });
      else toast({ variant: "destructive", title: "Connected, but no stats", description: "The server answered but didn't return live stats." });
    } finally {
      setReconnecting(false);
    }
  };

  const handleRefreshSystemInfo = async () => {
    setIsRefreshing(true);
    try {
      await statsApi.refreshSystemInfo(connectionId);
      await queryClient.invalidateQueries({ queryKey: ["system-info", connectionId] });
      queryClient.invalidateQueries({ queryKey: ["connections"] });
    } finally {
      setIsRefreshing(false);
    }
  };

  const rootDisk = stats?.disk.find((d) => d.mount === "/") ?? stats?.disk[0];
  // Load per core, as a share of full use (1.0 per core = 100%).
  const loadPct = stats ? Math.min(100, ((stats.loadAverage[0] ?? 0) / Math.max(1, stats.cpu.cores)) * 100) : 0;

  return (
    <div className="space-y-4">
      <Hero
        connection={connection}
        connectionId={connectionId}
        status={status}
        stats={stats}
        systemInfo={systemInfo}
        onReconnect={handleReconnect}
        reconnecting={reconnecting}
      />

      {/* Live gauges */}
      {statsLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-3 rounded-xl border border-border bg-card p-4">
              <Skeleton className="h-3 w-20" />
              <div className="flex items-center gap-4">
                <Skeleton className="size-[72px] rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <GaugeCard
            icon={Cpu}
            label="CPU"
            pct={stats.cpu.usagePercent}
            value={`${Math.round(stats.cpu.usagePercent)}%`}
            details={[
              { label: "Cores", value: String(stats.cpu.cores) },
              { label: "Model", value: stats.cpu.model || "—" },
            ]}
            delay={60}
          />
          <GaugeCard
            icon={Ram}
            label="Memory"
            pct={stats.memory.usagePercent}
            value={`${Math.round(stats.memory.usagePercent)}%`}
            details={[
              { label: "Used", value: formatMB(stats.memory.usedMB) },
              { label: "Free", value: formatMB(stats.memory.freeMB) },
              { label: "Total", value: formatMB(stats.memory.totalMB) },
            ]}
            delay={110}
          />
          {rootDisk && (
            <GaugeCard
              icon={Driver}
              label={`Disk ${rootDisk.mount}`}
              pct={rootDisk.usagePercent}
              value={`${Math.round(rootDisk.usagePercent)}%`}
              details={[
                { label: "Used", value: `${rootDisk.usedGB} GB` },
                { label: "Free", value: `${rootDisk.freeGB} GB` },
                { label: "Total", value: `${rootDisk.totalGB} GB` },
              ]}
              delay={160}
            />
          )}
          <GaugeCard
            icon={Chart}
            label="Load"
            pct={loadPct}
            value={(stats.loadAverage[0] ?? 0).toFixed(2)}
            details={[
              { label: "1 min", value: (stats.loadAverage[0] ?? 0).toFixed(2) },
              { label: "5 min", value: (stats.loadAverage[1] ?? 0).toFixed(2) },
              { label: "15 min", value: (stats.loadAverage[2] ?? 0).toFixed(2) },
            ]}
            delay={210}
          />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-destructive/30 bg-destructive/5 p-6 text-center animate-rise">
          <div>
            <p className="text-sm font-semibold">Lost connection to {connection.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Live stats couldn&apos;t be loaded.
              {statsError && <span className="mt-1 block font-mono text-xs break-words">{statsError}</span>}
            </p>
          </div>
          <Button onClick={handleReconnect} disabled={reconnecting}>
            <RefreshCircle size={16} color="currentColor" className={cn(reconnecting && "animate-spin")} />
            {reconnecting ? "Reconnecting" : "Reconnect"}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* System information */}
        <Panel
          title="System"
          icon={Monitor}
          delay={260}
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefreshSystemInfo}
              disabled={isRefreshing}
              className="h-7 px-2 text-xs"
            >
              <RefreshCircle size={14} color="currentColor" className={cn(isRefreshing && "animate-spin")} />
              {isRefreshing ? "Refreshing" : "Refresh"}
            </Button>
          }
        >
          {sysLoading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </div>
          ) : systemInfo ? (
            <dl className="divide-y divide-border">
              {[
                ["Operating system", systemInfo.distro],
                ["Kernel", systemInfo.kernel],
                ["Architecture", systemInfo.architecture],
                ["Platform", systemInfo.platform],
                ...(stats?.hostname ? [["Hostname", stats.hostname]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                  <dt className="shrink-0 text-xs text-muted-foreground">{k}</dt>
                  <dd className="truncate font-mono text-sm" title={v}>
                    {v || "—"}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">System info isn&apos;t available.</p>
          )}
        </Panel>

        {/* Every mounted disk */}
        <Panel title="Storage" icon={Driver} delay={310}>
          {stats && stats.disk.length > 0 ? (
            <ul className="space-y-3.5">
              {stats.disk.map((d) => {
                const { bar, text } = levelColor(d.usagePercent);
                return (
                  <li key={`${d.filesystem}-${d.mount}`}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
                      <span className="min-w-0 truncate">
                        <span className="font-mono font-medium">{d.mount}</span>
                        <span className="ml-2 text-muted-foreground">{d.filesystem}</span>
                      </span>
                      <span className="shrink-0 font-mono text-muted-foreground">
                        {d.usedGB} / {d.totalGB} GB
                        <span className={cn("ml-2 font-semibold", text)}>{Math.round(d.usagePercent)}%</span>
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-[width] duration-700", bar)}
                        style={{ width: `${Math.min(100, d.usagePercent)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : statsLoading ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No disk information.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
