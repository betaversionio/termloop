import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Sidebar, SidebarProvider } from "@/components/layout/sidebar";
import { AppFrame } from "@/components/layout/app-frame";
import { ConnectionDialogProvider } from "@/features/servers";

export const Route = createFileRoute("/_appShell")({
  component: AppShell,
});

function AppShell() {
  return (
    <SidebarProvider>
      <ConnectionDialogProvider>
        <AppFrame sidebar={<Sidebar />} mainClassName="p-6">
          <Outlet />
        </AppFrame>
      </ConnectionDialogProvider>
    </SidebarProvider>
  );
}
