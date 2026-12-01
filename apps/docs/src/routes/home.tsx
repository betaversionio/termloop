import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Check, Copy } from "lucide-react";
import {
  DeveloperApi,
  DeveloperCloud,
  DeveloperServer,
  DeveloperTerminal,
  DevicesDesktop,
  DevicesRouter,
  EssentialsKey,
  FilesArchive,
} from "@betaversion/icons-react";
import { TopBar } from "@/components/layout";
import { GithubIcon } from "@/components/github-icon";
import { Code } from "@/components/ui";
import { DownloadButton } from "@/components/download";
import { shots } from "@/lib/images";

const FEATURES = [
  { icon: DeveloperServer, title: "Server overview", text: "OS detection, live CPU, memory, disk and load, every mounted disk.", to: "/docs/overview" },
  { icon: DeveloperTerminal, title: "Terminal", text: "15 themes and resizable split panes, each on any server.", to: "/docs/terminal" },
  { icon: DevicesRouter, title: "Port forwarding", text: "Forward any listening port to your machine, with live traffic.", to: "/docs/port-forwarding" },
  { icon: DeveloperCloud, title: "Cloud storage", text: "Browse S3, Cloudflare R2, MinIO and Google Cloud Storage.", to: "/docs/storage" },
  { icon: FilesArchive, title: "Files", text: "Upload, download and manage server files over SFTP.", to: "/docs/files" },
  { icon: EssentialsKey, title: "Keychain", text: "Save SSH keys once, reuse them everywhere.", to: "/docs/keychain" },
  { icon: DevicesDesktop, title: "Desktop", text: "A macOS-style desktop per server, with an App Store.", to: "/docs/desktop" },
  { icon: DeveloperApi, title: "AI-ready", text: "A built-in MCP server for Claude Code and other AI clients.", to: "/docs/mcp" },
];

function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(command);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="group flex items-center gap-3 rounded-xl border border-border bg-card/80 px-4 py-3 font-mono text-sm backdrop-blur transition-colors hover:border-primary/50"
    >
      <span className="select-none text-primary">$</span>
      <span>{command}</span>
      {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} className="text-muted-foreground group-hover:text-foreground" />}
    </button>
  );
}

/** "You ── packets ── server", the connection screen's link animation. */
function LinkDiagram() {
  return (
    <div className="flex w-full max-w-md items-center gap-3 px-2 sm:gap-4">
      <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-card/70 backdrop-blur">
        <DeveloperTerminal size={34} />
      </div>
      <div className="relative h-2 flex-1">
        <div
          className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2"
          style={{
            backgroundImage: "repeating-linear-gradient(90deg, rgb(251 191 36 / 0.85) 0 12px, transparent 12px 24px)",
            animation: "tl-flow 0.6s linear infinite",
          }}
        />
        {[0, 0.6, 1.2].map((d) => (
          <span
            key={d}
            className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 shadow-[0_0_10px_3px_rgba(251,191,36,0.7)]"
            style={{ animation: `tl-travel 1.8s ease-in-out ${d}s infinite` }}
          />
        ))}
      </div>
      <div className="relative">
        <div className="absolute top-1/2 left-1/2">
          {[0, 1.2].map((d) => (
            <span
              key={d}
              className="absolute size-14 rounded-2xl border-2 border-amber-400"
              style={{ animation: `tl-ping 2.4s ease-out ${d}s infinite` }}
            />
          ))}
        </div>
        <div className="relative flex size-14 items-center justify-center rounded-2xl border border-amber-400/60 bg-card/70 backdrop-blur">
          <DeveloperServer size={34} />
        </div>
      </div>
    </div>
  );
}

export const meta = () => [
  { title: "TermLoop · Your servers, in one browser tab" },
  {
    name: "description",
    content:
      "TermLoop: terminal, files, live stats, port forwarding, cloud storage and a desktop for every SSH server, in your browser.",
  },
  { property: "og:title", content: "TermLoop · Your servers, in one browser tab" },
  { property: "og:type", content: "website" },
];

export default function Home() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <TopBar variant="home" />

      {/* Hero: pulled up under the transparent header so its glow fills the top of the page */}
      <section className="relative -mt-14 overflow-hidden pt-14">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.08)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[32rem] w-[52rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-10 text-center md:px-6 md:pt-24">
          <div className="flex justify-center animate-rise">
            <LinkDiagram />
          </div>
          <div className="mt-10 flex items-center justify-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-primary uppercase animate-rise sm:text-xs sm:tracking-[0.4em]" style={{ animationDelay: "80ms" }}>
            <span className="h-px w-5 shrink-0 bg-primary sm:w-8" /> SSH servers, in your browser <span className="h-px w-5 shrink-0 bg-primary sm:w-8" />
          </div>
          <h1
            className="mx-auto mt-4 max-w-4xl text-5xl leading-[0.95] font-black tracking-tight uppercase italic animate-rise md:text-7xl"
            style={{ animationDelay: "140ms" }}
          >
            Your servers,
            <br />
            <span className="bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 bg-clip-text text-transparent">one tab.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground animate-rise md:text-lg" style={{ animationDelay: "200ms" }}>
            Terminal, files, live stats, port forwarding, cloud storage and a full desktop for every SSH server. One command,
            everything stays on your machine.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 animate-rise sm:flex-row" style={{ animationDelay: "260ms" }}>
            <DownloadButton />
            <CopyCommand command="npx termloop" />
            <Link
              to="/docs/introduction"
              className="flex items-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-semibold transition-colors hover:border-primary/50"
            >
              Get started <ArrowRight size={16} />
            </Link>
            <a
              href="https://github.com/betaversionio/termloop"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-semibold transition-colors hover:border-primary/50"
            >
              <GithubIcon size={16} /> GitHub
            </a>
          </div>
          <p className="mt-3 font-mono text-xs text-muted-foreground">
            Desktop app for macOS, Windows and Linux ·{" "}
            <Link to="/docs/desktop-app#download" className="underline-offset-2 hover:text-foreground hover:underline">
              all downloads
            </Link>{" "}
            · CLI v{__APP_VERSION__} · MIT
          </p>

          <div className="relative mx-auto mt-14 max-w-5xl animate-rise" style={{ animationDelay: "320ms" }}>
            <div className="absolute -inset-4 rounded-3xl bg-primary/10 blur-2xl" />
            <img
              src={shots.overview}
              alt="TermLoop server overview"
              className="relative rounded-2xl border border-border shadow-2xl"
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-14 px-4 py-20 md:px-6">
        <div className="mb-10 text-center">
          <div className="text-xs font-semibold tracking-[0.35em] text-primary uppercase">Everything in one place</div>
          <h2 className="mt-2 text-3xl font-black tracking-tight md:text-4xl">No more juggling tools</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Link
              key={f.title}
              to={f.to}
              className="group rounded-2xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_14px_36px_-16px_hsl(var(--primary)/0.55)]"
            >
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-inset ring-primary/20">
                <f.icon size={32} />
              </div>
              <div className="mt-4 font-semibold">{f.title}</div>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                Read more <ArrowRight size={12} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Split terminal */}
      <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="text-xs font-semibold tracking-[0.35em] text-primary uppercase">Compare servers</div>
          <h2 className="mt-2 text-3xl font-black tracking-tight">Split the terminal across servers</h2>
          <p className="mt-3 text-muted-foreground">
            Run Ubuntu on the left and Oracle Linux on the right, stack them, drag the divider. Each pane is its own shell,
            and your layout survives a reload.
          </p>
          <Link to="/docs/terminal" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            Terminal guide <ArrowRight size={14} />
          </Link>
        </div>
        <img src={shots.splitTerminal} alt="Split terminal" className="rounded-2xl border border-border shadow-xl lg:col-span-3" loading="lazy" />
      </section>

      {/* CLI */}
      <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 py-16 md:px-6 lg:grid-cols-5">
        <div className="lg:order-2 lg:col-span-2">
          <div className="text-xs font-semibold tracking-[0.35em] text-primary uppercase">Same data, your terminal</div>
          <h2 className="mt-2 text-3xl font-black tracking-tight">A CLI that shares everything</h2>
          <p className="mt-3 text-muted-foreground">
            Servers, storage accounts and port forwards are shared between the browser, the CLI, VS Code and AI clients.
          </p>
          <Link to="/docs/cli" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            CLI reference <ArrowRight size={14} />
          </Link>
        </div>
        <div className="min-w-0 lg:order-1 lg:col-span-3">
          <Code title="terminal">{`termloop ssh                      # pick a server, get a shell
termloop forward prod 5432        # Postgres on localhost:5432
termloop storage put -r ./dist r2:site/
termloop mcp                      # MCP server for AI CLIs`}</Code>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card px-6 py-12 text-center">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.16),transparent_65%)]" />
          <h2 className="relative text-3xl font-black tracking-tight uppercase italic md:text-4xl">Ready in one click</h2>
          <div className="relative mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <DownloadButton />
            <CopyCommand command="npx termloop" />
            <Link to="/docs/installation" className="text-sm font-semibold text-primary hover:underline">
              Other ways to install →
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row md:px-6">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 -skew-x-12 bg-primary" />
            <span className="font-black tracking-[0.3em] text-foreground uppercase">TermLoop</span>
            <span>· MIT License</span>
          </div>
          <div className="flex gap-4">
            <Link to="/docs/introduction" className="hover:text-foreground">Docs</Link>
            <a href="https://www.npmjs.com/package/termloop" className="hover:text-foreground">npm</a>
            <a href="https://github.com/betaversionio/termloop" className="hover:text-foreground">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
