import { Link } from "@tanstack/react-router";
import { DevicesRouter } from "@betaversion/icons-react";
import type { TunnelInfo } from "@termloop/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { toast } from "@/hooks/use-toast";
import { useStopTunnel, useTunnels } from "@/features/servers/tunnel/hooks";
import { TunnelCard } from "@/features/servers/tunnel/components/tunnel-card";

/** Every active port forward across all servers (they live in the daemon, so CLI ones show too). */
export function ForwardsPage() {
  const { data, isLoading } = useTunnels();
  const stop = useStopTunnel();
  const tunnels = (data?.data as TunnelInfo[] | undefined) ?? [];

  // Group by server, keeping first-seen order.
  const groups = new Map<string, { name: string; items: TunnelInfo[] }>();
  for (const t of tunnels) {
    const g = groups.get(t.connectionId) ?? { name: t.connectionName, items: [] };
    g.items.push(t);
    groups.set(t.connectionId, g);
  }

  const onStop = (id: string) =>
    stop.mutate(id, {
      onSuccess: (res) =>
        res.success
          ? toast({ variant: "success", title: "Forward stopped", duration: 2500 })
          : toast({ variant: "destructive", title: "Couldn't stop forward", description: res.error }),
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Port forwards"
        eyebrow="Tunnels"
        description="Every active forward, from the web UI or the CLI"
        icon={<DevicesRouter size={36} />}
      />

      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : tunnels.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-center animate-rise">
          <DevicesRouter size={96} className="mb-4" />
          <h2 className="text-lg font-semibold">No active forwards</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Open a server and go to <span className="font-medium text-foreground">Ports</span>, or run{" "}
            <code className="font-mono text-foreground">termloop forward</code> in your terminal.
          </p>
        </div>
      ) : (
        [...groups.entries()].map(([connectionId, g]) => (
          <section key={connectionId} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                {g.name} <span className="font-normal text-muted-foreground">({g.items.length})</span>
              </h2>
              <Link
                to="/server/$id/ports"
                params={{ id: connectionId }}
                className="text-xs font-medium text-primary hover:underline"
              >
                Manage ports
              </Link>
            </div>
            {g.items.map((t) => (
              <TunnelCard key={t.id} tunnel={t} onStop={onStop} stopping={stop.isPending && stop.variables === t.id} />
            ))}
          </section>
        ))
      )}
    </div>
  );
}
