import { createFileRoute } from "@tanstack/react-router";
import { PortsPage } from "@/features/servers/tunnel/components/ports-page";

export const Route = createFileRoute("/_serverShell/server/$id/ports")({
  component: PortsRoute,
});

function PortsRoute() {
  const { id } = Route.useParams();
  return <PortsPage connectionId={id} />;
}
