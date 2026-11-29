import { useMemo, useState } from "react";
import { DeveloperServer, StatesNoResults } from "@betaversion/icons-react";
import { Grid2, RowVertical } from "iconsax-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import type { ServerConnection } from "@termloop/shared";
import {
  useConnections,
  useDeleteConnection,
  AddServerDropdown,
  ServerCard,
  ServerListRow,
  ServerTagFilter,
  useServerTagFilter,
} from "@/features/servers";

const VIEW_MODE_KEY = "termloop-servers-view-mode";

type ViewMode = "grid" | "list";

function loadViewMode(): ViewMode {
  try {
    const stored = localStorage.getItem(VIEW_MODE_KEY);
    if (stored === "grid" || stored === "list") return stored;
  } catch {}
  return "grid";
}

export function ServersPage() {
  const { data, isLoading } = useConnections();
  const deleteMutation = useDeleteConnection();
  const [viewMode, setViewMode] = useState<ViewMode>(loadViewMode);
  const [selectedTags] = useServerTagFilter();

  const connections = (data?.data as ServerConnection[] | undefined) ?? [];

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    for (const conn of connections) {
      for (const tag of conn.tags ?? []) tags.add(tag);
    }
    return [...tags].sort();
  }, [connections]);

  const filteredConnections = useMemo(() => {
    if (selectedTags.length === 0) return connections;
    return connections.filter((conn) => conn.tags?.some((tag) => selectedTags.includes(tag)));
  }, [connections, selectedTags]);

  const setMode = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {}
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Servers"
        eyebrow="Remote machines"
        description="Manage your remote servers"
        icon={<DeveloperServer size={36} />}
      >
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-border p-0.5">
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={() => setMode("grid")}
              aria-label="Grid view"
            >
              <Grid2 size={16} color="currentColor" />
            </Button>
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="icon-sm"
              onClick={() => setMode("list")}
              aria-label="List view"
            >
              <RowVertical size={16} color="currentColor" />
            </Button>
          </div>
          <ServerTagFilter availableTags={availableTags} />
          <AddServerDropdown />
        </div>
      </PageHeader>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-40 rounded-lg border border-border bg-card animate-pulse"
            />
          ))}
        </div>
      ) : connections.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center animate-rise">
          <DeveloperServer size={96} className="mb-4" />
          <h2 className="text-lg font-semibold">No servers yet</h2>
          <p className="text-muted-foreground mb-6 max-w-sm">
            Add your first server to start managing it through the browser.
          </p>
          <AddServerDropdown />
        </div>
      ) : filteredConnections.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center animate-rise">
          <StatesNoResults size={96} className="mb-4" />
          <h2 className="text-lg font-semibold">No matching servers</h2>
          <p className="text-muted-foreground max-w-sm">
            No servers have any of the selected tags.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredConnections.map((conn, i) => (
            // Cards rise in one after another (capped so long lists don't drag).
            <div key={conn.id} className="h-full animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
              <ServerCard
                connection={conn}
                onDelete={(id) => deleteMutation.mutate(id)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filteredConnections.map((conn) => (
            <ServerListRow
              key={conn.id}
              connection={conn}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
