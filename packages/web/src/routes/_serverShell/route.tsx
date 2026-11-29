import { useEffect } from "react";
import { createFileRoute, Outlet, useLocation, useParams } from "@tanstack/react-router";
import { SidebarProvider } from "@/components/layout/sidebar/sidebar-context";
import { AppFrame } from "@/components/layout/app-frame";
import { ConnectionDialogProvider } from "@/features/servers";
import { ServerSidebar } from "@/features/servers/components/server-sidebar";
import { openTab } from "@/features/servers/components/server-tabs-context";

export const Route = createFileRoute("/_serverShell")({
  component: ServerShell,
});

function ServerShell() {
  // strict: false — this layout wraps /server/$id/* but doesn't itself have $id in its
  // own path, so it reads whatever the currently matched child route resolved.
  const { id } = useParams({ strict: false });
  const pathname = useLocation({ select: (l) => l.pathname });
  const isTerminalActive = pathname.endsWith("/terminal");

  // Track every server the user navigates to this session as an open tab.
  useEffect(() => {
    if (id) openTab(id);
  }, [id]);

  return (
    <ConnectionDialogProvider>
      <SidebarProvider>
        <AppFrame sidebar={<ServerSidebar />} mainClassName={isTerminalActive ? undefined : "p-6"}>
          <Outlet />
        </AppFrame>
      </SidebarProvider>
    </ConnectionDialogProvider>
  );
}
