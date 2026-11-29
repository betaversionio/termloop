import type { ReactNode } from 'react';
import { DeveloperTerminal, EssentialsSettings } from '@betaversion/icons-react';
import { Brush2, CommandSquare, Cpu, ExportSquare, InfoCircle, TickCircle } from 'iconsax-react';
import { Minus, Plus } from 'lucide-react';
import type { Icon } from 'iconsax-react';
import { useTheme } from '@/components/theme-provider';
import { CopyField } from '@/components/ui/copy-field';
import { PageHeader } from '@/components/shared/page-header';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTerminalSettings } from '@/features/servers/terminal/hooks/use-terminal-settings';
import {
  fontFamilyOptions,
  fontSizeOptions,
  terminalThemes,
  terminalThemesMap,
  type TerminalThemeDefinition,
} from '@/features/servers/terminal/lib/terminal-themes';

type ThemeValue = 'light' | 'dark' | 'system';

const THEMES: { value: ThemeValue; label: string; hint: string }[] = [
  { value: 'light', label: 'Light', hint: 'Bright, for daytime' },
  { value: 'dark', label: 'Dark', hint: 'Easy on the eyes' },
  { value: 'system', label: 'System', hint: 'Follows your OS' },
];

const LINKS = [
  { label: 'GitHub', href: 'https://github.com/betaversionio/termloop' },
  { label: 'npm', href: 'https://www.npmjs.com/package/termloop' },
  { label: 'Report an issue', href: 'https://github.com/betaversionio/termloop/issues' },
];

/** A titled settings card: icon + title + one-line description, then its body. */
function Section({
  icon: SectionIcon,
  title,
  description,
  delay,
  children,
}: {
  icon: Icon;
  title: string;
  description: string;
  delay: number;
  children: ReactNode;
}) {
  return (
    <section
      className="animate-rise overflow-hidden rounded-xl border border-border bg-card"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <SectionIcon size={18} color="currentColor" variant="Bulk" />
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold leading-tight">{title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

/** A tiny window mock-up in the theme's colours. */
function ThemePreview({ value }: { value: ThemeValue }) {
  const mock = (dark: boolean) => (
    <div className={cn('flex h-full flex-col gap-1.5 p-2', dark ? 'bg-zinc-950' : 'bg-white')}>
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn('size-1.5 rounded-full', dark ? 'bg-zinc-700' : 'bg-zinc-300')} />
        ))}
      </div>
      <div className="flex flex-1 gap-1.5">
        <div className={cn('w-1/4 rounded-sm', dark ? 'bg-zinc-900' : 'bg-zinc-100')} />
        <div className="flex flex-1 flex-col gap-1">
          <span className="h-1.5 w-2/3 rounded-full bg-amber-400" />
          <span className={cn('h-1.5 w-full rounded-full', dark ? 'bg-zinc-800' : 'bg-zinc-200')} />
          <span className={cn('h-1.5 w-4/5 rounded-full', dark ? 'bg-zinc-800' : 'bg-zinc-200')} />
        </div>
      </div>
    </div>
  );

  if (value === 'system') {
    return (
      <div className="relative h-full">
        {mock(false)}
        <div className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">{mock(true)}</div>
      </div>
    );
  }
  return mock(value === 'dark');
}

/** A theme as a tiny terminal: prompt, command and coloured output in its own palette. */
function TerminalThemeCard({
  theme,
  selected,
  onSelect,
}: {
  theme: TerminalThemeDefinition;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = theme.theme;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'group overflow-hidden rounded-xl border text-left transition-all',
        selected ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/40',
      )}
    >
      <div className="space-y-0.5 px-3 py-2.5 font-mono text-[10px] leading-relaxed" style={{ background: t.background, color: t.foreground }}>
        <div>
          <span style={{ color: t.green }}>ubuntu@prod</span>
          <span style={{ color: t.foreground }}>:</span>
          <span style={{ color: t.blue }}>~</span>
          <span>$ ls</span>
        </div>
        <div>
          <span style={{ color: t.blue }}>app</span> <span style={{ color: t.cyan }}>logs</span>{' '}
          <span style={{ color: t.yellow }}>.env</span> <span style={{ color: t.magenta }}>run.sh</span>
        </div>
        <div>
          <span style={{ color: t.red }}>error</span> <span style={{ opacity: 0.7 }}>port 80 in use</span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border bg-card px-3 py-2">
        <span className="truncate text-xs font-medium">{theme.name}</span>
        {selected && <TickCircle size={15} color="currentColor" variant="Bold" className="shrink-0 text-primary" />}
      </div>
    </button>
  );
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const terminal = useTerminalSettings();
  const activeTerminalTheme = terminalThemesMap.get(terminal.settings.themeName) ?? terminalThemes[0]!;
  const sizeIndex = fontSizeOptions.indexOf(terminal.settings.fontSize);

  const mcpUrl = `${window.location.origin}/mcp`;
  const mcpTargets = [
    { label: 'Claude Code', note: 'Run in your terminal', value: `claude mcp add --transport http termloop ${mcpUrl}` },
    { label: 'Codex', note: 'Add as an HTTP MCP server', value: mcpUrl },
    { label: 'Other clients', note: 'Any client that speaks MCP over HTTP', value: mcpUrl },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Settings"
        eyebrow="Preferences"
        description="Appearance, AI clients and app details"
        icon={<EssentialsSettings size={36} />}
      />

      <Section icon={Brush2} title="Appearance" description="Choose how TermLoop looks." delay={60}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {THEMES.map(({ value, label, hint }) => {
            const selected = theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setTheme(value)}
                aria-pressed={selected}
                className={cn(
                  'group relative overflow-hidden rounded-xl border text-left transition-all',
                  selected
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-border hover:border-primary/40',
                )}
              >
                <div className="h-20 border-b border-border">
                  <ThemePreview value={value} />
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{label}</div>
                    <div className="truncate text-xs text-muted-foreground">{hint}</div>
                  </div>
                  {selected && (
                    <TickCircle size={18} color="currentColor" variant="Bold" className="shrink-0 text-primary" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      <Section
        icon={CommandSquare}
        title="Terminal"
        description="Theme, font and size for every terminal, including split panes."
        delay={90}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {terminalThemes.map((t) => (
            <TerminalThemeCard
              key={t.id}
              theme={t}
              selected={terminal.settings.themeName === t.id}
              onSelect={() => terminal.setThemeName(t.id)}
            />
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Font</span>
            <Select value={terminal.settings.fontFamily} onValueChange={terminal.setFontFamily}>
              <SelectTrigger>
                <SelectValue placeholder="Default (JetBrains Mono)" />
              </SelectTrigger>
              <SelectContent>
                {fontFamilyOptions.map((f) => (
                  <SelectItem key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Size</span>
            <div className="flex h-9 items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                disabled={sizeIndex <= 0}
                onClick={() => terminal.setFontSize(fontSizeOptions[Math.max(0, sizeIndex - 1)]!)}
                aria-label="Smaller"
              >
                <Minus size={14} />
              </Button>
              <span className="w-14 text-center font-mono text-sm font-semibold tabular-nums">
                {terminal.settings.fontSize}px
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                disabled={sizeIndex >= fontSizeOptions.length - 1}
                onClick={() =>
                  terminal.setFontSize(fontSizeOptions[Math.min(fontSizeOptions.length - 1, sizeIndex + 1)]!)
                }
                aria-label="Larger"
              >
                <Plus size={14} />
              </Button>
            </div>
          </div>
        </div>

        {/* Live preview with the chosen font and size */}
        <div
          className="mt-4 overflow-hidden rounded-lg border border-border px-4 py-3"
          style={{
            background: activeTerminalTheme.theme.background,
            color: activeTerminalTheme.theme.foreground,
            fontFamily: terminal.settings.fontFamily,
            fontSize: terminal.settings.fontSize,
            lineHeight: 1.5,
          }}
        >
          <div>
            <span style={{ color: activeTerminalTheme.theme.green }}>ubuntu@prod</span>:
            <span style={{ color: activeTerminalTheme.theme.blue }}>~/app</span>$ git status
          </div>
          <div>
            On branch <span style={{ color: activeTerminalTheme.theme.cyan }}>main</span>
          </div>
          <div style={{ color: activeTerminalTheme.theme.red }}>modified: src/server.ts</div>
        </div>
      </Section>

      <Section
        icon={Cpu}
        title="MCP server"
        description="Let an AI coding client drive your SSH connections through this TermLoop daemon. No auth token needed."
        delay={120}
      >
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs">
          <span className="font-semibold tracking-[0.2em] text-muted-foreground uppercase">Endpoint</span>
          <code className="font-mono text-foreground">{mcpUrl}</code>
        </div>
        <div className="divide-y divide-border">
          {mcpTargets.map((target) => (
            <div key={target.label} className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[10rem_1fr] sm:items-center">
              <div>
                <p className="text-sm font-medium">{target.label}</p>
                <p className="text-xs text-muted-foreground">{target.note}</p>
              </div>
              <CopyField value={target.value} />
            </div>
          ))}
        </div>
      </Section>

      <Section icon={InfoCircle} title="About" description="Version and project links." delay={180}>
        <div className="flex items-start gap-4">
          <DeveloperTerminal size={52} className="shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight">TermLoop</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-xs font-medium text-primary">
                v{__APP_VERSION__}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              A browser-based, OS-like interface for managing remote servers, cloud storage, and
              infrastructure, all from a single dashboard.
            </p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
          {[
            ['Author', 'Satyam Lohiya'],
            ['License', 'MIT'],
            ['Runtime', 'Node.js + React'],
          ].map(([k, v]) => (
            <div key={k} className="bg-card px-3 py-2.5">
              <dt className="text-[10px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">{k}</dt>
              <dd className="mt-0.5 text-sm font-medium">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex flex-wrap gap-2">
          {LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary/50 hover:text-primary"
            >
              {link.label}
              <ExportSquare size={14} color="currentColor" />
            </a>
          ))}
        </div>
      </Section>
    </div>
  );
}
