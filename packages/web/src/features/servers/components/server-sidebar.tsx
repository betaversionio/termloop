import { useParams, useLocation } from "@tanstack/react-router";
import { Category, CommandSquare, FolderOpen, Activity, Setting2, Monitor, Routing, type Icon } from "iconsax-react";
import { cn } from "@/lib/utils";
import { SidebarShell } from "@/components/ui/sidebar";
import { useServerConnection } from "@/features/servers/hooks/use-server-connection";
import { OsAvatar } from "./os-icon";
import { SidebarNavLink } from "@/components/layout/sidebar/sidebar-nav-link";
import { useSidebar } from "@/components/layout/sidebar/sidebar-context";

interface TabItem {
  icon: Icon;
  label: string;
  value: string;
  newTab?: boolean;
}

const tabs: TabItem[] = [
  { icon: Category, label: "Overview", value: "overview" },
  { icon: CommandSquare, label: "Terminal", value: "terminal" },
  { icon: FolderOpen, label: "Files", value: "files" },
  { icon: Activity, label: "Monitor", value: "monitor" },
  { icon: Routing, label: "Ports", value: "ports" },
  { icon: Monitor, label: "OS", value: "os", newTab: true },
  { icon: Setting2, label: "Settings", value: "settings" },
];

export function ServerSidebar() {
  const { collapsed } = useSidebar();
  const { id } = useParams({ strict: false });
  const pathname = useLocation({ select: (l) => l.pathname });

  const activeTab = pathname.split("/").pop() ?? "terminal";
  const connection = useServerConnection(id ?? "");

  return (
    <SidebarShell>
      {/* Whose sidebar this is: the server of the active tab */}
      {connection && (
        <div
          className={cn(
            "mx-2 mt-1 flex items-center gap-2.5 rounded-xl border border-border bg-background/60 shadow-sm",
            collapsed ? "justify-center p-1.5" : "p-2.5",
          )}
          title={collapsed ? connection.name : undefined}
        >
          <OsAvatar systemInfo={connection.systemInfo} size={collapsed ? 32 : 36} color={connection.color} />
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold leading-tight">{connection.name}</div>
              <div className="truncate font-mono text-[11px] text-muted-foreground">
                {connection.username}@{connection.host}
              </div>
            </div>
          )}
        </div>
      )}

      <nav
        className={cn(
          "scrollbar-none flex-1 overflow-y-auto px-2 py-4",
          collapsed ? "space-y-0.5" : "space-y-1"
        )}
      >
        {tabs.map((item) => (
          <SidebarNavLink
            key={item.value}
            to={`/server/${id}/${item.value}`}
            icon={item.icon}
            label={item.label}
            isActive={activeTab === item.value}
            newTab={item.newTab}
          />
        ))}
      </nav>
    </SidebarShell>
  );
}
