import { useParams, useLocation } from "@tanstack/react-router";
import { Category, Setting2, Bucket, type Icon } from "iconsax-react";
import { cn } from "@/lib/utils";
import { SidebarShell } from "@/components/ui/sidebar";
import { DeveloperCloud } from "@betaversion/icons-react";
import { useStorageCredential } from "@/features/storage/hooks/use-storage-credential";
import { SidebarNavGroup } from "@/components/layout/sidebar/sidebar-nav-group";
import { SidebarNavLink } from "@/components/layout/sidebar/sidebar-nav-link";
import { useSidebar } from "@/components/layout/sidebar/sidebar-context";
import { useStorageBucketList } from "@/features/storage/hooks/use-storage-explorer";
import { Skeleton } from "@/components/ui/skeleton";

interface TabItem {
  icon: Icon;
  label: string;
  value: string;
}

const tabs: TabItem[] = [
  { icon: Category, label: "Overview", value: "overview" },
  { icon: Setting2, label: "Settings", value: "settings" },
];

const PROVIDER_LABELS: Record<string, string> = {
  s3: "Amazon S3",
  r2: "Cloudflare R2",
  minio: "MinIO",
  other: "S3-compatible",
  gcs: "Google Cloud Storage",
};

export function StorageSidebar() {
  const { collapsed } = useSidebar();
  const { id } = useParams({ strict: false });
  const pathname = useLocation({ select: (l) => l.pathname });

  const credential = useStorageCredential(id ?? "");
  const { data: bucketsData, isLoading: bucketsLoading } = useStorageBucketList(id!);
  const buckets = bucketsData?.data ?? [];

  const segments = pathname.split("/");
  const afterId = segments[3] ?? "overview";
  const activeTab = afterId === "b" ? null : afterId;
  const activeBucket =
    afterId === "b" ? decodeURIComponent(segments[4] ?? "") : null;

  return (
    <SidebarShell>
      {/* Whose sidebar this is: the storage credential being browsed */}
      {credential && (
        <div
          className={cn(
            "mx-2 mt-1 flex items-center gap-2.5 rounded-xl border border-border bg-background/60 shadow-sm",
            collapsed ? "justify-center p-1.5" : "p-2.5",
          )}
          title={collapsed ? credential.name : undefined}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <DeveloperCloud size={26} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold leading-tight">{credential.name}</div>
              <div className="truncate text-[11px] text-muted-foreground">{PROVIDER_LABELS[credential.provider] ?? "Cloud storage"}</div>
            </div>
          )}
        </div>
      )}

      <nav
        className={cn(
          "scrollbar-none flex-1 overflow-y-auto px-2 py-4",
          collapsed ? "space-y-0.5" : "space-y-4",
        )}
      >
        <SidebarNavGroup>
          {tabs.map((item) => (
            <SidebarNavLink
              key={item.value}
              to={`/storage/${id}/${item.value}`}
              icon={item.icon}
              label={item.label}
              isActive={activeTab === item.value}
            />
          ))}
        </SidebarNavGroup>

        <SidebarNavGroup title="Buckets">
          {bucketsLoading ? (
            !collapsed && (
              <div className="space-y-1 px-3">
                <Skeleton className="h-7 w-full" />
                <Skeleton className="h-7 w-full" />
              </div>
            )
          ) : buckets.length === 0 ? (
            !collapsed && (
              <p className="px-3 text-xs text-muted-foreground">
                No buckets found
              </p>
            )
          ) : (
            buckets.map((b) => (
              <SidebarNavLink
                key={b.name}
                to={`/storage/${id}/b/${encodeURIComponent(b.name)}`}
                icon={Bucket}
                label={b.name}
                isActive={activeBucket === b.name}
                size="sm"
              />
            ))
          )}
        </SidebarNavGroup>
      </nav>
    </SidebarShell>
  );
}
