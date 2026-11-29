import { useEffect, useState } from "react";
import { closePaneSession } from "./terminal-session-manager";

/**
 * Split layout of each server tab's Terminal page. A pane can run a shell on *any* server
 * (to compare servers side by side), but belongs to the tab it was opened in: closing that
 * tab closes it. Module-level like the sessions, and saved to localStorage so splits come
 * back after a reload (each pane reconnects with a fresh shell).
 *
 * Pane keys: the host server's id for its main terminal, `${hostId}#n` for added panes.
 */
export type SplitDirection = "horizontal" | "vertical";
export interface Pane {
  key: string;
  /** Server whose shell runs in this pane. */
  connectionId: string;
}
export interface PaneLayout {
  direction: SplitDirection;
  panes: Pane[];
}

const STORAGE_KEY = "termloop:terminal-panes";
const layouts = new Map<string, PaneLayout>(load());
const listeners = new Set<() => void>();
let counter = Math.max(
  0,
  ...[...layouts.values()].flatMap((l) => l.panes.map((p) => Number(p.key.split("#")[1]) || 0)),
);

function load(): [string, PaneLayout][] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as [string, PaneLayout][]) : [];
  } catch {
    return [];
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...layouts]));
  } catch {}
}

const emit = () => {
  persist();
  listeners.forEach((l) => l());
};

export function getLayout(hostId: string): PaneLayout {
  return layouts.get(hostId) ?? { direction: "horizontal", panes: [{ key: hostId, connectionId: hostId }] };
}

/**
 * Adds a pane to `hostId`'s terminal with a new shell on `connectionId` (the same server by
 * default). "horizontal" = side by side, "vertical" = stacked.
 */
export function splitTerminal(hostId: string, direction: SplitDirection, connectionId: string = hostId) {
  const current = getLayout(hostId);
  layouts.set(hostId, {
    direction,
    panes: [...current.panes, { key: `${hostId}#${++counter}`, connectionId }],
  });
  emit();
}

/** Lays the existing panes out the other way (side by side ↔ stacked) without adding one. */
export function setSplitDirection(hostId: string, direction: SplitDirection) {
  const current = getLayout(hostId);
  if (current.panes.length < 2 || current.direction === direction) return;
  layouts.set(hostId, { ...current, direction });
  emit();
}

/** Closes one pane and its shell; closing the last one leaves a fresh main terminal. */
export function closePane(hostId: string, key: string) {
  const current = getLayout(hostId);
  closePaneSession(key);
  const panes = current.panes.filter((p) => p.key !== key);
  if (panes.length === 0) layouts.delete(hostId);
  else layouts.set(hostId, { ...current, panes });
  emit();
}

/** Forgets a tab's splits (the tab was closed; its sessions are closed separately). */
export function resetPanes(hostId: string) {
  if (layouts.delete(hostId)) emit();
}

export function usePaneLayout(hostId: string): PaneLayout {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return getLayout(hostId);
}
