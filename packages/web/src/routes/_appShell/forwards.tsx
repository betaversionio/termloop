import { createFileRoute } from "@tanstack/react-router";
import { ForwardsPage } from "@/pages/forwards/forwards-page";

export const Route = createFileRoute("/_appShell/forwards")({
  component: ForwardsPage,
});
