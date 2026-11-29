import type { ComponentType } from "react";
import {
  DeveloperApi,
  DeveloperAnalytics,
  DeveloperCloud,
  DeveloperCode,
  DeveloperDeploy,
  DeveloperDocs,
  DeveloperProject,
  DeveloperServer,
  DeveloperTerminal,
  DevicesDesktop,
  DevicesLaptop,
  DevicesRouter,
  EssentialsDashboard,
  EssentialsHelp,
  EssentialsKey,
  EssentialsSettings,
  FilesArchive,
  StatesAllDone,
} from "@betaversion/icons-react";

import Introduction from "@/pages/docs/introduction";
import Installation from "@/pages/docs/installation";
import FirstServer from "@/pages/docs/first-server";
import Overview from "@/pages/docs/overview";
import Terminal from "@/pages/docs/terminal";
import Tabs from "@/pages/docs/tabs";
import Files from "@/pages/docs/files";
import Monitor from "@/pages/docs/monitor";
import PortForwarding from "@/pages/docs/port-forwarding";
import Storage from "@/pages/docs/storage";
import Keychain from "@/pages/docs/keychain";
import Desktop from "@/pages/docs/desktop";
import Projects from "@/pages/docs/projects";
import Settings from "@/pages/docs/settings";
import Cli from "@/pages/docs/cli";
import Mcp from "@/pages/docs/mcp";
import VsCode from "@/pages/docs/vscode";
import DesktopApp from "@/pages/docs/desktop-app";
import MarketplaceApps from "@/pages/docs/marketplace-apps";
import Configuration from "@/pages/docs/configuration";
import Troubleshooting from "@/pages/docs/troubleshooting";

export interface DocPage {
  slug: string;
  title: string;
  /** One line under the title, also used by search. */
  description: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  /** Extra words search should match. */
  keywords?: string;
  component: ComponentType;
}

export interface NavSection {
  title: string;
  pages: DocPage[];
}

export const sections: NavSection[] = [
  {
    title: "Getting started",
    pages: [
      { slug: "introduction", title: "Introduction", description: "What TermLoop is and how its pieces fit together.", icon: DeveloperDocs, component: Introduction },
      { slug: "installation", title: "Installation", description: "Run TermLoop with npx, npm, Docker or the desktop app.", icon: DeveloperDeploy, keywords: "install npx npm docker port", component: Installation },
      { slug: "first-server", title: "Add your first server", description: "Connect a server with a password or SSH key, or import ~/.ssh/config.", icon: StatesAllDone, keywords: "connection add import ssh config password key", component: FirstServer },
    ],
  },
  {
    title: "Using TermLoop",
    pages: [
      { slug: "overview", title: "Server overview", description: "Live status, OS detection and resource gauges for each server.", icon: DeveloperServer, keywords: "dashboard cpu memory disk load os reconnect", component: Overview },
      { slug: "terminal", title: "Terminal", description: "Themes, split panes across servers and one-click app installs.", icon: DeveloperTerminal, keywords: "split pane theme font xterm apps install", component: Terminal },
      { slug: "tabs", title: "Tabs", description: "Open servers and storage side by side, restored after reload.", icon: DevicesLaptop, keywords: "tab rename duplicate close right click", component: Tabs },
      { slug: "files", title: "Files", description: "Browse, upload, download and edit server files over SFTP.", icon: FilesArchive, keywords: "sftp upload download edit", component: Files },
      { slug: "monitor", title: "Monitor", description: "Live CPU, memory, disk and processes.", icon: DeveloperAnalytics, keywords: "stats processes kill", component: Monitor },
      { slug: "port-forwarding", title: "Port forwarding", description: "Reach ports on your servers from your machine, like ssh -L.", icon: DevicesRouter, keywords: "tunnel forward ssh -L ports", component: PortForwarding },
      { slug: "storage", title: "Cloud storage", description: "S3, Cloudflare R2, MinIO and Google Cloud Storage buckets.", icon: DeveloperCloud, keywords: "s3 r2 minio gcs bucket account id region", component: Storage },
      { slug: "keychain", title: "Keychain", description: "Save SSH keys once and reuse them across servers.", icon: EssentialsKey, keywords: "ssh key private key passphrase", component: Keychain },
      { slug: "desktop", title: "Desktop & App Store", description: "A macOS-style desktop for every server.", icon: DevicesDesktop, keywords: "os desktop finder app store widgets", component: Desktop },
      { slug: "projects", title: "Projects", description: "Group servers and buckets that belong together.", icon: DeveloperProject, component: Projects },
      { slug: "settings", title: "Settings", description: "Theme, terminal appearance and app details.", icon: EssentialsSettings, keywords: "theme dark light terminal font", component: Settings },
    ],
  },
  {
    title: "CLI & integrations",
    pages: [
      { slug: "cli", title: "CLI reference", description: "ssh, storage, forward and mcp from your terminal.", icon: DeveloperCode, keywords: "command line termloop ssh storage forward mcp options", component: Cli },
      { slug: "mcp", title: "MCP & AI clients", description: "Let Claude Code and other AI clients manage your servers.", icon: DeveloperApi, keywords: "claude codex mcp plugin ai agent", component: Mcp },
      { slug: "vscode", title: "VS Code extension", description: "Servers, terminals and files inside VS Code.", icon: EssentialsDashboard, keywords: "vscode extension aliases", component: VsCode },
      { slug: "desktop-app", title: "Desktop app", description: "TermLoop as a native app with Electron.", icon: DevicesLaptop, keywords: "electron native mac windows linux", component: DesktopApp },
      { slug: "marketplace-apps", title: "Build marketplace apps", description: "Make your own desktop apps and widgets.", icon: DeveloperProject, keywords: "sdk react marketplace widget contribute", component: MarketplaceApps },
    ],
  },
  {
    title: "Reference",
    pages: [
      { slug: "configuration", title: "Configuration", description: "Ports, data location and environment.", icon: EssentialsSettings, keywords: "port data directory ~/.termloop env", component: Configuration },
      { slug: "troubleshooting", title: "Troubleshooting", description: "Fixes for common connection and storage problems.", icon: EssentialsHelp, keywords: "error problem fix r2 access denied region connection lost", component: Troubleshooting },
    ],
  },
];

export const allPages = sections.flatMap((s) => s.pages.map((p) => ({ ...p, section: s.title })));

export function findPage(slug: string) {
  return allPages.find((p) => p.slug === slug);
}
