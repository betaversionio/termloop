import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TopBar } from "./top-bar";

interface AppFrameProps {
  /** The sidebar for the active tab (home, server or storage). */
  sidebar: ReactNode;
  /** Optional row above the page (e.g. storage breadcrumbs). */
  subheader?: ReactNode;
  /** Extra classes for <main> (padding etc.). */
  mainClassName?: string;
  children: ReactNode;
}

/** Shared layout: the TopBar across the full width, then sidebar + page below it. */
export function AppFrame({ sidebar, subheader, mainClassName, children }: AppFrameProps) {
  return (
    <div className="fixed inset-0 flex flex-col bg-background md:bg-sidebar">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        {sidebar}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background md:rounded-tl-2xl md:border-t md:border-l md:border-border">
          {subheader}
          <main className={cn("relative flex-1 overflow-y-auto", mainClassName)}>{children}</main>
        </div>
      </div>
    </div>
  );
}
