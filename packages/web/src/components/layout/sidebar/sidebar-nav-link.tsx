import { Link } from "@tanstack/react-router";
import type { Icon } from "iconsax-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSidebar } from "./sidebar-context";

interface SidebarNavLinkProps {
  to: string;
  icon: Icon;
  label: string;
  isActive: boolean;
  size?: "default" | "sm";
  /** Open in a new browser tab instead of navigating the current one (e.g. the OS view, which takes over the whole viewport and would otherwise block the rest of the UI). */
  newTab?: boolean;
}

export function SidebarNavLink({
  to,
  icon: IconComp,
  label,
  isActive,
  size = "default",
  newTab = false,
}: SidebarNavLinkProps) {
  const { collapsed, setMobileOpen } = useSidebar();

  const link = (
    <Link
      to={to}
      target={newTab ? "_blank" : undefined}
      rel={newTab ? "noopener noreferrer" : undefined}
      onClick={() => setMobileOpen(false)}
      className={cn(
        "relative flex w-full items-center rounded-md text-sm font-normal transition-colors",
        isActive
          ? cn(
              // Amber tint + hairline, and a short bar on the inner left edge (hidden when collapsed).
              "bg-primary/10 font-medium text-foreground ring-1 ring-inset ring-primary/20",
              !collapsed &&
                "before:absolute before:top-1/2 before:left-0 before:h-4 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-primary",
            )
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
        collapsed ? "justify-center px-2" : "gap-3 px-3",
        size === "sm" ? "gap-2.5 py-1.5" : "py-2",
      )}
    >
      <IconComp
        size={collapsed ? 22 : size === "sm" ? 16 : 20}
        color="currentColor"
        variant={isActive ? "Bulk" : "Linear"}
        className={cn("shrink-0", isActive && "text-primary")}
      />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return link;
}
