import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Copy, CopySuccess, Edit2, CloseSquare, RowHorizontal, RowVertical, Setting2 } from "iconsax-react";
import type { ServerConnection, ServerConnectionInput, StorageCredential, StorageCredentialInput } from "@termloop/shared";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useConnections } from "@/features/servers/hooks/use-connections";
import { OsIcon } from "./os-icon";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { useCreateConnection, useUpdateConnection } from "@/features/servers/hooks/use-connections";
import { connectionsApi } from "@/features/servers/api";
import { useCreateStorage, useUpdateStorage } from "@/features/storage/hooks/use-storage";
import { storageApi } from "@/features/storage/api";
import { splitTerminal } from "@/features/servers/terminal/lib/terminal-panes";
import { closeTab, openTab, type OpenTab } from "./server-tabs-context";

interface TabContextMenuProps {
  tab: OpenTab;
  /** All open tabs, in order (for "close others / to the right"). */
  tabs: OpenTab[];
  name: string;
  server?: ServerConnection;
  storage?: StorageCredential;
  /** Navigates away if the active tab gets closed. */
  onClosed: (closed: OpenTab[]) => void;
  children: ReactNode;
}

function Item({ icon: Icon, children, ...props }: { icon: typeof Copy; children: ReactNode } & React.ComponentProps<typeof ContextMenuItem>) {
  return (
    <ContextMenuItem className="gap-2.5" {...props}>
      <Icon size={15} color="currentColor" className="shrink-0 text-muted-foreground" />
      {children}
    </ContextMenuItem>
  );
}

/** Right-click menu on a header tab: split terminal, rename, duplicate, copy, close… */
export function TabContextMenu({ tab, tabs, name, server, storage, onClosed, children }: TabContextMenuProps) {
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(name);
  const updateServer = useUpdateConnection();
  const createServer = useCreateConnection();
  const updateStorage = useUpdateStorage();
  const createStorage = useCreateStorage();
  const isServer = tab.kind === "server";
  const { data: serversData } = useConnections();
  const allServers = (serversData?.data as ServerConnection[] | undefined) ?? [];
  // This server first, then the others (for comparing side by side).
  const splitChoices = [
    ...allServers.filter((s) => s.id === tab.id),
    ...allServers.filter((s) => s.id !== tab.id),
  ];

  const split = (direction: "horizontal" | "vertical", connectionId: string = tab.id) => {
    splitTerminal(tab.id, direction, connectionId);
    navigate({ to: `/server/${tab.id}/terminal` });
  };

  const rename = () => {
    const next = draft.trim();
    if (!next || next === name) return setRenaming(false);
    const done = {
      onSuccess: () => {
        toast({ variant: "success", title: "Renamed", description: `${name} → ${next}`, duration: 2500 });
        setRenaming(false);
      },
      onError: () => toast({ variant: "destructive", title: "Couldn't rename" }),
    };
    if (isServer) updateServer.mutate({ id: tab.id, data: { name: next } }, done);
    else updateStorage.mutate({ id: tab.id, data: { name: next } }, done);
  };

  /** Copies the full saved entry (secrets included, fetched fresh) under a new name, and opens it. */
  const duplicate = async () => {
    try {
      if (isServer) {
        const res = await connectionsApi.get(tab.id);
        if (!res.success || !res.data) throw new Error(res.error);
        const { id: _id, createdAt: _c, updatedAt: _u, systemInfo: _s, ...rest } = res.data;
        const created = await createServer.mutateAsync({ ...rest, name: `${rest.name} (copy)` } as ServerConnectionInput);
        if (!created.success || !created.data) throw new Error(created.error);
        openTab(created.data.id, "server");
        navigate({ to: `/server/${created.data.id}/overview` });
      } else {
        const res = await storageApi.get(tab.id);
        if (!res.success || !res.data) throw new Error(res.error);
        const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = res.data;
        const created = await createStorage.mutateAsync({ ...rest, name: `${rest.name} (copy)` } as StorageCredentialInput);
        if (!created.success || !created.data) throw new Error(created.error);
        openTab(created.data.id, "storage");
        navigate({ to: `/storage/${created.data.id}` });
      }
      toast({ variant: "success", title: "Duplicated", description: `${name} (copy)` });
    } catch (err) {
      toast({ variant: "destructive", title: "Couldn't duplicate", description: err instanceof Error ? err.message : undefined });
    }
  };

  const copyAddress = async () => {
    const text = server ? `${server.username}@${server.host}${server.port !== 22 ? ` -p ${server.port}` : ""}` : name;
    await navigator.clipboard.writeText(text);
    toast({ variant: "success", title: "Copied", description: text, duration: 2000 });
  };

  const close = (which: OpenTab[]) => {
    which.forEach((t) => closeTab(t.id, t.kind));
    onClosed(which);
  };
  const index = tabs.findIndex((t) => t.kind === tab.kind && t.id === tab.id);
  const others = tabs.filter((_, i) => i !== index);
  const toRight = tabs.slice(index + 1);

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
        <ContextMenuContent className="w-56">
          <div className="truncate px-2 pt-1 pb-1.5 text-[10px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
            {name}
          </div>
          {isServer && (
            <>
              {(["horizontal", "vertical"] as const).map((dir) => (
                <ContextMenuSub key={dir}>
                  <ContextMenuSubTrigger className="gap-2.5">
                    {dir === "horizontal" ? (
                      <RowHorizontal size={15} color="currentColor" className="shrink-0 text-muted-foreground" />
                    ) : (
                      <RowVertical size={15} color="currentColor" className="shrink-0 text-muted-foreground" />
                    )}
                    {dir === "horizontal" ? "Split terminal right" : "Split terminal down"}
                  </ContextMenuSubTrigger>
                  <ContextMenuSubContent className="w-60">
                    {splitChoices.map((s, i) => (
                      <ContextMenuItem key={s.id} className="gap-2.5" onSelect={() => split(dir, s.id)}>
                        <OsIcon systemInfo={s.systemInfo} size={16} color={s.color} className="rounded-[4px]" />
                        <span className="min-w-0 flex-1 truncate">{s.name}</span>
                        {i === 0 && s.id === tab.id && (
                          <span className="shrink-0 text-[10px] text-muted-foreground">this server</span>
                        )}
                      </ContextMenuItem>
                    ))}
                  </ContextMenuSubContent>
                </ContextMenuSub>
              ))}
              <ContextMenuSeparator />
            </>
          )}
          <Item
            icon={Edit2}
            onSelect={() => {
              setDraft(name);
              setRenaming(true);
            }}
          >
            Rename…
          </Item>
          <Item icon={CopySuccess} onSelect={duplicate}>
            Duplicate {isServer ? "server" : "credential"}
          </Item>
          <Item icon={Copy} onSelect={copyAddress}>
            {isServer ? "Copy user@host" : "Copy name"}
          </Item>
          <Item
            icon={Setting2}
            onSelect={() => navigate({ to: isServer ? `/server/${tab.id}/settings` : `/storage/${tab.id}/settings` })}
          >
            Settings
          </Item>
          <ContextMenuSeparator />
          <Item icon={CloseSquare} onSelect={() => close([tab])}>
            Close
          </Item>
          <Item icon={CloseSquare} disabled={others.length === 0} onSelect={() => close(others)}>
            Close others
          </Item>
          <Item icon={CloseSquare} disabled={toRight.length === 0} onSelect={() => close(toRight)}>
            Close tabs to the right
          </Item>
        </ContextMenuContent>
      </ContextMenu>

      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename {isServer ? "server" : "storage credential"}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename();
            }}
            className="space-y-4"
          >
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus onFocus={(e) => e.target.select()} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenaming(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateServer.isPending || updateStorage.isPending}>
                Rename
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
