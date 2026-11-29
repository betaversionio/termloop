import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TunnelInput } from "@termloop/shared";
import { tunnelApi } from "./api";

/** Active forwards (one server's, or all), refreshed every 2s for live traffic numbers. */
export function useTunnels(connectionId?: string) {
  return useQuery({
    queryKey: ["tunnels", connectionId ?? "all"],
    queryFn: () => tunnelApi.list(connectionId),
    refetchInterval: 2000,
  });
}

/** TCP ports listening on the server. */
export function useRemotePorts(connectionId: string) {
  return useQuery({
    queryKey: ["remote-ports", connectionId],
    queryFn: () => tunnelApi.remotePorts(connectionId),
    staleTime: 15_000,
  });
}

export function useStartTunnel(connectionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    /**
     * Without an explicit local port, first try the same port as the remote one (what people
     * expect: 5432 → 5432), and fall back to any free port if that's taken.
     */
    mutationFn: async (input: TunnelInput & { sameAsRemote?: boolean }) => {
      const { sameAsRemote, ...rest } = input;
      if (sameAsRemote && !rest.localPort) {
        const res = await tunnelApi.start(connectionId, { ...rest, localPort: rest.remotePort });
        if (res.success) return res;
      }
      return tunnelApi.start(connectionId, rest);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tunnels"] }),
  });
}

export function useStopTunnel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => tunnelApi.stop(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tunnels"] }),
  });
}
