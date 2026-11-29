import { useEffect, useState } from "react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useConnectionDialog, useServerConnection } from "@/features/servers";
import { connectionsApi } from "@/features/servers/api";
import { statsApi } from "@/features/servers/monitor/api";
import { ConnectionScreen, type ConnectionStage } from "@/features/servers/components/connection-screen";

export const Route = createFileRoute("/_serverShell/server/$id")({
  component: ServerDetailLayout,
});

/**
 * Connects once per server per session (cached forever in react-query, so switching tabs
 * back to a server doesn't replay the screen), then reads system info, which also detects
 * the OS for its logo. The server's pages only mount once the session is up, so they don't
 * all race to open their own SSH client.
 */
function useServerSession(id: string) {
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ["server-session", id],
    queryFn: async () => {
      const res = await connectionsApi.connect(id);
      if (!res.success) throw new Error(res.error || "Connection failed");
      return true;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });
  // Same key as useSystemInfo, so the overview reuses this result.
  const systemInfo = useQuery({
    queryKey: ["system-info", id],
    queryFn: () => statsApi.getSystemInfo(id),
    enabled: session.isSuccess,
    staleTime: Infinity,
  });

  // A newly detected OS changes the server's logo in the cards and tabs.
  useEffect(() => {
    if (systemInfo.isSuccess) queryClient.invalidateQueries({ queryKey: ["connections"] });
  }, [systemInfo.isSuccess, queryClient]);

  // A retry keeps `isError` until it settles, so treat an in-flight retry as connecting.
  const stage: ConnectionStage = session.isError && !session.isFetching
    ? "error"
    : !session.isSuccess
      ? "connecting"
      : systemInfo.isPending
        ? "system-info"
        : "ready"; // a failed system-info read doesn't block the server
  return { stage, error: session.error?.message, retry: () => session.refetch() };
}

function ServerDetailLayout() {
  const { id } = Route.useParams();
  const connection = useServerConnection(id);
  const { openEditDialog } = useConnectionDialog();
  const { stage, error, retry } = useServerSession(id);

  // Already connected when we arrive (e.g. switching tabs): skip the screen entirely.
  const [screen, setScreen] = useState<"show" | "leaving" | "gone">(stage === "ready" ? "gone" : "show");
  useEffect(() => {
    if (stage !== "ready") {
      setScreen("show");
      return;
    }
    if (screen !== "show") return;
    const t1 = setTimeout(() => setScreen("leaving"), 450);
    const t2 = setTimeout(() => setScreen("gone"), 450 + 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  if (!connection) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        Server not found
      </div>
    );
  }

  return (
    <>
      {stage === "ready" && <Outlet />}
      {screen !== "gone" && (
        <ConnectionScreen
          key={id}
          connection={connection}
          stage={stage}
          error={error}
          leaving={screen === "leaving"}
          onRetry={retry}
          onEdit={() => openEditDialog(connection)}
        />
      )}
    </>
  );
}
