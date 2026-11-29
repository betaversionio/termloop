import { useState, type FormEvent } from "react";
import { DevicesRouter } from "@betaversion/icons-react";
import { RefreshCircle, Routing } from "iconsax-react";
import type { RemotePort, TunnelInfo } from "@termloop/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useServerConnection } from "@/features/servers/hooks/use-server-connection";
import { useRemotePorts, useStartTunnel, useStopTunnel, useTunnels } from "../hooks";
import { TunnelCard } from "./tunnel-card";

const LOCAL_TARGETS = new Set(["localhost", "127.0.0.1", "::1"]);

/** Port forwarding for one server: its active forwards, a new-forward form, and its listening ports. */
export function PortsPage({ connectionId }: { connectionId: string }) {
  const connection = useServerConnection(connectionId);
  const { data: tunnelsData, isLoading: tunnelsLoading } = useTunnels(connectionId);
  const { data: portsData, isLoading: portsLoading, isFetching: portsFetching, refetch: refetchPorts } =
    useRemotePorts(connectionId);
  const start = useStartTunnel(connectionId);
  const stop = useStopTunnel();

  const tunnels = (tunnelsData?.data as TunnelInfo[] | undefined) ?? [];
  const ports = (portsData?.data as RemotePort[] | undefined) ?? [];
  const portsError = portsData && !portsData.success ? portsData.error : undefined;

  // New-forward form
  const [remoteHost, setRemoteHost] = useState("localhost");
  const [remotePort, setRemotePort] = useState("");
  const [localPort, setLocalPort] = useState("");
  const [expose, setExpose] = useState(false);

  const launch = (host: string, rPort: number, lPort?: number, exposeIt = false) =>
    start.mutate(
      { remoteHost: host, remotePort: rPort, localPort: lPort, bindHost: exposeIt ? "0.0.0.0" : undefined, sameAsRemote: !lPort },
      {
        onSuccess: (res) => {
          if (res.success && res.data) {
            toast({
              variant: "success",
              title: "Forward started",
              description: `localhost:${res.data.localPort} → ${host}:${rPort}`,
            });
          } else {
            toast({ variant: "destructive", title: "Couldn't start forward", description: res.error });
          }
        },
        onError: () => toast({ variant: "destructive", title: "Couldn't start forward" }),
      },
    );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const r = Number(remotePort);
    const l = localPort ? Number(localPort) : undefined;
    if (!remoteHost.trim() || !Number.isInteger(r) || r < 1 || r > 65535) {
      toast({ variant: "destructive", title: "Enter a remote port between 1 and 65535" });
      return;
    }
    if (l !== undefined && (!Number.isInteger(l) || l < 1 || l > 65535)) {
      toast({ variant: "destructive", title: "Local port must be between 1 and 65535" });
      return;
    }
    launch(remoteHost.trim(), r, l, expose);
    setRemotePort("");
    setLocalPort("");
  };

  const onStop = (id: string) =>
    stop.mutate(id, {
      onSuccess: (res) =>
        res.success
          ? toast({ variant: "success", title: "Forward stopped", duration: 2500 })
          : toast({ variant: "destructive", title: "Couldn't stop forward", description: res.error }),
    });

  /** The forward already running for a listening port, if any. */
  const forwardFor = (port: number) =>
    tunnels.find((t) => t.remotePort === port && LOCAL_TARGETS.has(t.remoteHost));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Port forwarding"
        eyebrow={connection?.name ?? "Server"}
        description="Reach ports on this server from your machine, like ssh -L"
        icon={<DevicesRouter size={36} />}
      />

      {/* Active forwards */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">
          Active forwards
          {tunnels.length > 0 && <span className="ml-2 font-normal text-muted-foreground">({tunnels.length})</span>}
        </h2>
        {tunnelsLoading ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : tunnels.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No forwards yet. Pick a listening port below, or add one by hand.
          </div>
        ) : (
          <div className="space-y-2.5">
            {tunnels.map((t) => (
              <TunnelCard key={t.id} tunnel={t} onStop={onStop} stopping={stop.isPending && stop.variables === t.id} />
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* New forward */}
        <section className="overflow-hidden rounded-xl border border-border bg-card animate-rise lg:col-span-2">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Routing size={15} color="currentColor" variant="Bulk" />
            </div>
            <h2 className="text-sm font-semibold">New forward</h2>
          </div>
          <form onSubmit={onSubmit} className="space-y-3 p-4">
            <div className="grid grid-cols-[1fr_6.5rem] gap-2">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Remote host</span>
                <Input value={remoteHost} onChange={(e) => setRemoteHost(e.target.value)} className="font-mono text-sm" />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Remote port</span>
                <Input
                  value={remotePort}
                  onChange={(e) => setRemotePort(e.target.value.replace(/\D/g, ""))}
                  placeholder="5432"
                  inputMode="numeric"
                  className="font-mono text-sm"
                />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">Local port</span>
              <Input
                value={localPort}
                onChange={(e) => setLocalPort(e.target.value.replace(/\D/g, ""))}
                placeholder="Same as remote, or any free port"
                inputMode="numeric"
                className="font-mono text-sm"
              />
            </label>
            <p className="text-xs text-muted-foreground">
              The remote host is resolved on the server: keep <code className="font-mono">localhost</code> for
              services on the server itself, or use a host it can reach (e.g. a private database).
            </p>
            <label className="flex cursor-pointer items-start gap-2 text-xs">
              <Checkbox checked={expose} onCheckedChange={(v) => setExpose(v === true)} className="mt-px" />
              <span>
                <span className="font-medium">Expose to my network</span>
                <span className="block text-muted-foreground">Listen on 0.0.0.0 so other devices can use it.</span>
              </span>
            </label>
            <Button type="submit" className="w-full" isLoading={start.isPending}>
              Start forward
            </Button>
          </form>
        </section>

        {/* Listening on the server */}
        <section className="overflow-hidden rounded-xl border border-border bg-card animate-rise lg:col-span-3">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Listening on {connection?.name ?? "the server"}</h2>
              <p className="text-xs text-muted-foreground">TCP ports open on the server right now</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetchPorts()}
              disabled={portsFetching}
              className="h-7 px-2 text-xs"
            >
              <RefreshCircle size={14} color="currentColor" className={cn(portsFetching && "animate-spin")} />
              Refresh
            </Button>
          </div>
          {portsLoading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : portsError ? (
            <p className="p-4 text-sm text-destructive">{portsError}</p>
          ) : ports.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No listening TCP ports found.</p>
          ) : (
            <ul className="max-h-[26rem] divide-y divide-border overflow-y-auto">
              {ports.map((p) => {
                const existing = forwardFor(p.port);
                return (
                  <li key={p.port} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="w-16 shrink-0 font-mono text-sm font-semibold">{p.port}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">{p.process ?? <span className="text-muted-foreground">unknown process</span>}</div>
                      <div className="truncate font-mono text-[11px] text-muted-foreground">{p.address}</div>
                    </div>
                    {existing ? (
                      <span className="shrink-0 rounded-full bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        → localhost:{existing.localPort}
                      </span>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0"
                        disabled={start.isPending}
                        onClick={() => launch("localhost", p.port)}
                      >
                        Forward
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
