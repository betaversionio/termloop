import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { ArrowLeft, ArrowRight, Menu, Moon, Search, Sun, X } from "lucide-react";
import { GithubIcon } from "./github-icon";
import { DeveloperTerminal } from "@betaversion/icons-react";
import { allPages, sections, type DocPage } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { SearchDialog } from "./search";

const GITHUB = "https://github.com/betaversionio/termloop";

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("termloop-docs-theme", next ? "dark" : "light");
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

export function TopBar({ onMenu }: { onMenu?: () => void }) {
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 md:px-6">
        {onMenu && (
          <button type="button" onClick={onMenu} className="rounded-lg p-2 text-muted-foreground lg:hidden" aria-label="Open menu">
            <Menu size={18} />
          </button>
        )}
        <Link to="/" className="flex items-center gap-2">
          <DeveloperTerminal size={26} />
          <span className="text-base font-extrabold tracking-tight">TermLoop</span>
          <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-primary uppercase">
            Docs
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 text-sm md:flex">
          {[
            { to: "/docs/introduction", label: "Docs" },
            { to: "/docs/cli", label: "CLI" },
            { to: "/docs/mcp", label: "AI / MCP" },
          ].map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-1.5 transition-colors",
                  isActive ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground sm:w-56"
          >
            <Search size={15} />
            <span className="hidden sm:inline">Search docs…</span>
            <kbd className="ml-auto hidden rounded border border-border px-1.5 font-mono text-[10px] sm:inline">⌘K</kbd>
          </button>
          <a
            href={GITHUB}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="TermLoop on GitHub"
          >
            <GithubIcon size={17} />
          </a>
          <ThemeToggle />
        </div>
      </div>
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="space-y-6">
      {sections.map((section) => (
        <div key={section.title}>
          <div className="mb-2 px-3 text-[10px] font-semibold tracking-[0.25em] text-muted-foreground uppercase">
            {section.title}
          </div>
          <ul className="space-y-0.5">
            {section.pages.map((p) => (
              <li key={p.slug}>
                <NavLink
                  to={`/docs/${p.slug}`}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      "relative flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                      isActive
                        ? "bg-primary/10 font-medium text-foreground ring-1 ring-inset ring-primary/20 before:absolute before:top-1/2 before:left-0 before:h-4 before:w-[3px] before:-translate-y-1/2 before:-skew-x-12 before:rounded-r-full before:bg-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )
                  }
                >
                  <p.icon size={18} className="shrink-0" />
                  {p.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** "On this page": the current page's h2 headings, highlighting the one in view. */
function Outline() {
  const { pathname } = useLocation();
  const [items, setItems] = useState<{ id: string; text: string }[]>([]);
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const heads = [...document.querySelectorAll<HTMLHeadingElement>("article h2[id]")];
    setItems(heads.map((h) => ({ id: h.id, text: h.textContent?.replace(/#$/, "").trim() ?? "" })));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px" },
    );
    heads.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [pathname]);

  if (items.length === 0) return null;
  return (
    <div className="text-sm">
      <div className="mb-3 text-[10px] font-semibold tracking-[0.25em] text-muted-foreground uppercase">On this page</div>
      <ul className="space-y-1 border-l border-border">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={cn(
                "-ml-px block border-l-2 py-1 pl-3 transition-colors",
                active === it.id
                  ? "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PrevNext({ slug }: { slug: string }) {
  const i = allPages.findIndex((p) => p.slug === slug);
  const prev = allPages[i - 1];
  const next = allPages[i + 1];
  return (
    <div className="mt-16 grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
      {prev ? (
        <Link to={`/docs/${prev.slug}`} className="group rounded-xl border border-border p-4 transition-colors hover:border-primary/50">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <ArrowLeft size={13} /> Previous
          </div>
          <div className="mt-1 font-semibold group-hover:text-primary">{prev.title}</div>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={`/docs/${next.slug}`} className="group rounded-xl border border-border p-4 text-right transition-colors hover:border-primary/50">
          <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
            Next <ArrowRight size={13} />
          </div>
          <div className="mt-1 font-semibold group-hover:text-primary">{next.title}</div>
        </Link>
      )}
    </div>
  );
}

/** Page header like the app's PageHeader: amber eyebrow, 3D icon tile, black title. */
function DocHeader({ page, section }: { page: DocPage; section: string }) {
  return (
    <div className="relative mb-8 flex items-center gap-4 pb-6 animate-rise">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-inset ring-primary/20">
        <page.icon size={36} />
      </div>
      <div className="min-w-0">
        <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold tracking-[0.35em] text-primary uppercase">
          <span className="h-px w-6 bg-primary" />
          {section}
        </div>
        <h1 className="text-3xl leading-tight font-black tracking-tight">{page.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{page.description}</p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-primary/60 via-border to-transparent" />
    </div>
  );
}

export function DocsLayout({ page, section, children }: { page: DocPage; section: string; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    if (!window.location.hash) window.scrollTo({ top: 0 });
    document.title = `${page.title} · TermLoop Docs`;
  }, [pathname, page.title]);

  return (
    <div className="min-h-screen">
      <TopBar onMenu={() => setMenuOpen(true)} />
      <div className="mx-auto flex max-w-[90rem] px-4 md:px-6">
        {/* Sidebar */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-64 shrink-0 overflow-y-auto py-8 pr-4 lg:block">
          <SidebarNav />
        </aside>

        {/* Mobile drawer */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-background p-4 shadow-xl">
              <button type="button" onClick={() => setMenuOpen(false)} className="mb-4 ml-auto block rounded-lg p-2 text-muted-foreground" aria-label="Close menu">
                <X size={18} />
              </button>
              <SidebarNav onNavigate={() => setMenuOpen(false)} />
            </div>
          </div>
        )}

        {/* Content */}
        <main className="min-w-0 flex-1 py-10 lg:px-10">
          <article className="mx-auto max-w-3xl">
            <DocHeader page={page} section={section} />
            <div className="prose-docs">{children}</div>
            <PrevNext slug={page.slug} />
          </article>
        </main>

        {/* Outline */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 overflow-y-auto py-10 xl:block">
          <Outline />
        </aside>
      </div>
    </div>
  );
}
