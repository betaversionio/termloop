import { Link, useLocation } from "@tanstack/react-router";
import { HambergerMenu, SidebarLeft } from "iconsax-react";
import { DeveloperTerminal } from "@betaversion/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/layout/sidebar/sidebar-context";
import { HeaderActions } from "@/components/layout/header-actions";
import { ServerTabBar } from "@/features/servers/components/server-tab-bar";
import { topTabClass } from "./tab-styles";

/**
 * The one header every page shares: sidebar toggle, the TermLoop home tab, a separator,
 * then a tab per open server, with full-screen/theme on the right. The sidebar and page sit
 * below it and follow the active tab (home sidebar for TermLoop, server sidebar for a server).
 */
export function TopBar() {
  const { collapsed, toggle, setMobileOpen } = useSidebar();
  const pathname = useLocation({ select: (l) => l.pathname });
  // Everything that isn't an open server or storage tab (servers list, projects, the
  // storage list, settings…) is "home".
  const onHome = !pathname.startsWith("/server/") && !pathname.startsWith("/storage/");

  return (
    <header className="app-titlebar flex h-12 shrink-0 items-center gap-1.5 border-b border-border bg-background px-2 md:border-b-0 md:bg-sidebar md:px-3">
      <Button
        variant="ghost"
        size="icon-sm"
        className="shrink-0 text-muted-foreground md:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open menu"
      >
        <HambergerMenu size={18} color="currentColor" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className="hidden shrink-0 text-muted-foreground hover:text-foreground md:mr-1 md:ml-0.5 md:flex"
        onClick={toggle}
        aria-label="Toggle sidebar"
      >
        <SidebarLeft size={18} color="currentColor" className={cn("transition-transform", collapsed && "rotate-180")} />
      </Button>

      {/* Home tab */}
      <Link
        to="/"
        className={topTabClass(onHome, "pr-4 pl-3 font-extrabold tracking-tight")}
        aria-current={onHome ? "page" : undefined}
      >
        <DeveloperTerminal size={22} className="tab-icon shrink-0 transition-[opacity,filter]" />
        <span className="hidden sm:inline">TermLoop</span>
      </Link>

      <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden />

      <div className="min-w-0 flex-1">
        <ServerTabBar />
      </div>

      <HeaderActions />
    </header>
  );
}
