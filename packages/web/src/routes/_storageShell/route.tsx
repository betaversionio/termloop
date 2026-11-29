import { useEffect } from "react";
import { createFileRoute, Link, Outlet, useParams } from "@tanstack/react-router";
import { openTab } from "@/features/servers/components/server-tabs-context";
import { SidebarProvider } from "@/components/layout/sidebar/sidebar-context";
import { AppFrame } from "@/components/layout/app-frame";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { StorageSidebar } from "@/features/storage/components/storage-sidebar";
import { useStorageCredential } from "@/features/storage";

export const Route = createFileRoute("/_storageShell")({
  component: StorageShell,
});

function StorageHeader() {
  const { id } = useParams({ strict: false });
  const credential = useStorageCredential(id ?? "");

  return (
    <div className="flex h-11 shrink-0 items-center border-b border-border px-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/storage">Storage</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          {credential && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{credential.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}

function StorageShell() {
  const { id } = useParams({ strict: false });
  // Every storage credential you open gets a tab in the top bar, like servers do.
  useEffect(() => {
    if (id) openTab(id, "storage");
  }, [id]);

  return (
    <SidebarProvider>
      <AppFrame sidebar={<StorageSidebar />} subheader={<StorageHeader />} mainClassName="p-6">
        <Outlet />
      </AppFrame>
    </SidebarProvider>
  );
}
