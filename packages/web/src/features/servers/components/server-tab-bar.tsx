import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Add } from "iconsax-react";
import { DeveloperCloud } from "@betaversion/icons-react";
import type { ServerConnection, StorageCredential } from "@termloop/shared";
import { cn } from "@/lib/utils";
import { useConnections } from "@/features/servers";
import { useStorage } from "@/features/storage";
import { OsIcon } from "./os-icon";
import { pruneTabs, useServerTabs, type OpenTab } from "./server-tabs-context";
import { TabContextMenu } from "./tab-context-menu";
import { topTabClass } from "@/components/layout/tab-styles";

const keyOf = (t: OpenTab) => `${t.kind}:${t.id}`;
const pathOf = (t: OpenTab) => (t.kind === "server" ? `/server/${t.id}` : `/storage/${t.id}`);

/** The open server and storage tabs in the top bar, after the TermLoop home tab. */
export function ServerTabBar() {
  const { tabs, closeTab, reorderTabs } = useServerTabs();
  const pathname = useLocation({ select: (l) => l.pathname });
  const navigate = useNavigate();
  const { data: serversData } = useConnections();
  const { data: storageData } = useStorage();
  const servers = (serversData?.data as ServerConnection[] | undefined) ?? [];
  const storages = (storageData?.data as StorageCredential[] | undefined) ?? [];
  const [dragged, setDragged] = useState<OpenTab | null>(null);

  // Tabs restored after a reload may point at something deleted since: drop those once
  // both lists have actually loaded.
  const serversLoaded = !!serversData?.success;
  const storageLoaded = !!storageData?.success;
  useEffect(() => {
    if (serversLoaded && storageLoaded) pruneTabs(servers.map((s) => s.id), storages.map((s) => s.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serversLoaded, storageLoaded, servers.length, storages.length]);
  const [dragOver, setDragOver] = useState<string | null>(null);

  const isActive = (t: OpenTab) => pathname === pathOf(t) || pathname.startsWith(`${pathOf(t)}/`);

  // Switching between servers keeps you on the same section (terminal, files…); from
  // anywhere else a server opens on its overview. Storage opens on its own index.
  const serverSection = pathname.startsWith("/server/") ? pathname.split("/")[3] || "overview" : "overview";
  const go = (t: OpenTab) =>
    navigate({ to: t.kind === "server" ? `/server/${t.id}/${serverSection}` : `/storage/${t.id}` });

  /** After tabs close (from the menu): if the active one went, move to the last remaining tab. */
  const afterClose = (closed: OpenTab[]) => {
    if (!closed.some(isActive)) return;
    const remaining = tabs.filter((x) => !closed.some((c) => keyOf(c) === keyOf(x)));
    const next = remaining[remaining.length - 1];
    if (next) go(next);
    else navigate({ to: "/" });
  };

  const handleClose = (e: React.MouseEvent, t: OpenTab) => {
    e.stopPropagation();
    const remaining = tabs.filter((x) => keyOf(x) !== keyOf(t));
    closeTab(t.id, t.kind);
    if (isActive(t)) {
      const next = remaining[remaining.length - 1];
      if (next) go(next);
      else navigate({ to: "/" });
    }
  };

  return (
    <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto px-1 py-1.5 scrollbar-none">
      {tabs.map((t) => {
        const key = keyOf(t);
        const active = isActive(t);
        const server = t.kind === "server" ? servers.find((c) => c.id === t.id) : undefined;
        const storage = t.kind === "storage" ? storages.find((c) => c.id === t.id) : undefined;
        const name = server?.name ?? storage?.name ?? t.id;

        return (
          <TabContextMenu key={key} tab={t} tabs={tabs} name={name} server={server} storage={storage} onClosed={afterClose}>
          <div
            role="button"
            tabIndex={0}
            draggable
            title={name}
            onDragStart={() => setDragged(t)}
            onDragEnd={() => {
              setDragged(null);
              setDragOver(null);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragged && keyOf(dragged) !== key) setDragOver(key);
            }}
            onDragLeave={() => setDragOver((prev) => (prev === key ? null : prev))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged) reorderTabs(dragged, t);
              setDragged(null);
              setDragOver(null);
            }}
            onClick={() => go(t)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") go(t);
            }}
            aria-current={active ? "page" : undefined}
            className={topTabClass(
              active,
              cn(
                "max-w-[200px] cursor-pointer pr-2.5 pl-3.5",
                dragged && keyOf(dragged) === key && "opacity-40",
                dragOver === key && "ring-2 ring-primary/50",
              ),
            )}
          >
            {t.kind === "server" ? (
              // OS logo once detected; until then a 3D server icon tinted with the server's colour.
              <OsIcon systemInfo={server?.systemInfo} size={16} color={server?.color} className="tab-icon rounded-[4px] transition-[opacity,filter]" />
            ) : (
              <DeveloperCloud size={16} className="tab-icon shrink-0 transition-[opacity,filter]" />
            )}
            <span className="truncate">{name}</span>
            <button
              onClick={(e) => handleClose(e, t)}
              className={cn(
                "shrink-0 rounded-md p-0.5 text-muted-foreground transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100",
                active ? "opacity-70" : "opacity-0 group-hover:opacity-100",
              )}
              aria-label={`Close ${name}`}
            >
              <X size={12} />
            </button>
          </div>
          </TabContextMenu>
        );
      })}
      <Link
        to="/"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="New tab"
      >
        <Add size={16} color="currentColor" />
      </Link>
    </div>
  );
}
