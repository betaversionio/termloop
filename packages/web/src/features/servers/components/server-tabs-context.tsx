import { useEffect, useState } from "react";
import { closeSession } from "@/features/servers/terminal/lib/terminal-session-manager";
import { resetPanes } from "@/features/servers/terminal/lib/terminal-panes";

/**
 * Open header tabs: servers and storage credentials. Module-level state (not React context)
 * so it survives whichever top-level layout is mounted, e.g. going Home and back keeps your
 * tabs, like the terminal sessions themselves (terminal-session-manager.ts). Also saved to
 * localStorage so the same tabs come back after a reload.
 */
export type TabKind = "server" | "storage";
export interface OpenTab {
  kind: TabKind;
  id: string;
}

const STORAGE_KEY = "termloop:open-tabs";

function load(): OpenTab[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as OpenTab[]) : [];
    return parsed.filter((t) => (t.kind === "server" || t.kind === "storage") && typeof t.id === "string");
  } catch {
    return [];
  }
}

let tabs: OpenTab[] = load();
const listeners: Array<(tabs: OpenTab[]) => void> = [];

const same = (a: OpenTab, b: OpenTab) => a.kind === b.kind && a.id === b.id;

function emit() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tabs));
  } catch {}
  listeners.forEach((listener) => listener(tabs));
}

/**
 * Drops saved tabs whose server/credential no longer exists (deleted since, maybe from the
 * CLI). Call once the lists have loaded.
 */
export function pruneTabs(serverIds: string[], storageIds: string[]) {
  const servers = new Set(serverIds);
  const storages = new Set(storageIds);
  const next = tabs.filter((t) => (t.kind === "server" ? servers.has(t.id) : storages.has(t.id)));
  if (next.length !== tabs.length) {
    tabs = next;
    emit();
  }
}

export function openTab(id: string, kind: TabKind = "server") {
  const tab = { kind, id };
  if (!tabs.some((t) => same(t, tab))) {
    tabs = [...tabs, tab];
    emit();
  }
}

export function closeTab(id: string, kind: TabKind = "server") {
  tabs = tabs.filter((t) => !same(t, { kind, id }));
  emit();
  if (kind === "server") {
    closeSession(id);
    resetPanes(id);
  }
}

/** Moves tab `from` to where tab `to` is (drag-to-reorder). */
export function reorderTabs(from: OpenTab, to: OpenTab) {
  if (same(from, to)) return;
  const a = tabs.findIndex((t) => same(t, from));
  const b = tabs.findIndex((t) => same(t, to));
  if (a === -1 || b === -1) return;
  const next = [...tabs];
  const [moved] = next.splice(a, 1);
  next.splice(b, 0, moved!);
  tabs = next;
  emit();
}

export function useServerTabs() {
  const [state, setState] = useState(tabs);

  useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) listeners.splice(index, 1);
    };
  }, []);

  return { tabs: state, openTab, closeTab, reorderTabs };
}
