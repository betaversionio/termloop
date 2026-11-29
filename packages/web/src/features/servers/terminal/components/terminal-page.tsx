import { Fragment, useRef, useState, useCallback, type MutableRefObject } from 'react';
import { Columns2, GripHorizontal, GripVertical, Rows2, X } from 'lucide-react';
import { Separator } from 'react-resizable-panels';
import { RowHorizontal, RowVertical } from 'iconsax-react';
import { useTerminal } from '../hooks/use-terminal';
import { useTerminalSettings } from '../hooks/use-terminal-settings';
import { useAppsSheet } from '../hooks/use-apps-sheet';
import { useFullscreen } from '@/hooks/use-fullscreen';
import { AppsSheet } from './apps-sheet';
import { AppearanceSheet } from './appearance-sheet';
import { TerminalToolbar } from './terminal-toolbar';
import type { InstallableApp } from '../lib/app-catalog.types';
import { resolveInstallScript } from '../lib/resolve-install-script';
import type { WsMessage } from '@termloop/shared';
import { terminalThemesMap } from '../lib/terminal-themes';
import { closePane, setSplitDirection, splitTerminal, usePaneLayout, type Pane, type SplitDirection } from '../lib/terminal-panes';
import type { ServerConnection } from '@termloop/shared';
import { useConnections } from '@/features/servers/hooks/use-connections';
import { OsIcon } from '@/features/servers/components/os-icon';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { cn } from '@/lib/utils';

interface TerminalSettingsValue {
  fontFamily: string;
  fontSize: number;
  themeName: string;
}

/** One pane: its own shell, attached into this element. */
function TerminalPane({
  hostId,
  pane,
  server,
  showLabel,
  settings,
  bgColor,
  fgColor,
  closable,
  focused,
  onFocus,
  wsRefs,
}: {
  hostId: string;
  pane: Pane;
  /** The server this pane's shell runs on (for its label). */
  server?: ServerConnection;
  /** Label panes with their server once a split mixes servers. */
  showLabel: boolean;
  settings: TerminalSettingsValue;
  bgColor: string;
  fgColor: string;
  closable: boolean;
  focused: boolean;
  onFocus: () => void;
  wsRefs: MutableRefObject<Map<string, MutableRefObject<WebSocket>>>;
}) {
  const { containerRef, wsRef } = useTerminal(pane.connectionId, settings, pane.key);
  wsRefs.current.set(pane.key, wsRef);

  return (
    <div className="relative flex h-full flex-col" onMouseDown={onFocus} onFocusCapture={onFocus}>
      {showLabel && (
        <div
          className="flex shrink-0 items-center gap-1.5 px-3 pt-2 text-[11px] font-medium"
          style={{ color: fgColor, opacity: 0.75 }}
        >
          <OsIcon systemInfo={server?.systemInfo} size={12} color={server?.color} className="rounded-[3px]" />
          <span className="truncate">{server?.name ?? pane.connectionId}</span>
          {server && <span className="truncate font-mono opacity-60">{server.username}@{server.host}</span>}
        </div>
      )}
      {closable && (
        <button
          type="button"
          onClick={() => closePane(hostId, pane.key)}
          className="absolute top-1.5 right-1.5 z-10 rounded p-1 opacity-50 transition-opacity hover:opacity-100"
          style={{ color: fgColor }}
          aria-label="Close pane"
          title="Close pane"
        >
          <X size={13} />
        </button>
      )}
      {/* Thin accent on the pane that receives app installs */}
      {closable && focused && <span className="absolute inset-x-0 top-0 z-10 h-0.5 bg-primary/70" />}
      <div
        ref={containerRef}
        className="termloop-terminal flex-1 overflow-hidden px-6 py-3"
        style={
          {
            background: bgColor,
            '--term-scrollbar-thumb': `${fgColor}66`,
            '--term-scrollbar-thumb-hover': `${fgColor}99`,
          } as React.CSSProperties
        }
      />
    </div>
  );
}

/**
 * Draggable divider between panes: a hairline in the terminal's own colour with a wide
 * invisible grab area, a grip in the middle, and amber while hovered or dragged.
 */
function PaneSeparator({ direction, fgColor }: { direction: SplitDirection; fgColor: string }) {
  const sideBySide = direction === 'horizontal';
  return (
    <Separator
      className={cn(
        'group/sep relative flex shrink-0 items-center justify-center outline-none',
        sideBySide ? 'w-2 cursor-col-resize' : 'h-2 w-full cursor-row-resize',
      )}
    >
      {/* the visible line */}
      <span
        className={cn(
          'absolute transition-colors group-hover/sep:!bg-primary group-data-[separator=active]/sep:!bg-primary',
          sideBySide ? 'inset-y-0 left-1/2 w-px -translate-x-1/2' : 'inset-x-0 top-1/2 h-px -translate-y-1/2',
        )}
        style={{ background: `${fgColor}2e` }}
      />
      {/* grip */}
      <span
        className={cn(
          'relative z-10 flex items-center justify-center rounded-sm border opacity-60 transition-opacity group-hover/sep:opacity-100',
          sideBySide ? 'h-6 w-2.5' : 'h-2.5 w-6',
        )}
        style={{ background: `${fgColor}14`, borderColor: `${fgColor}2e`, color: fgColor }}
      >
        {sideBySide ? <GripVertical size={10} /> : <GripHorizontal size={10} />}
      </span>
    </Separator>
  );
}

/** A server choice in the split menus. */
function SplitServerItem({ server, note, onSelect }: { server?: ServerConnection; note?: string; onSelect: () => void }) {
  return (
    <DropdownMenuItem onSelect={onSelect} className="gap-2.5">
      <OsIcon systemInfo={server?.systemInfo} size={16} color={server?.color} className="rounded-[4px]" />
      <span className="min-w-0 flex-1 truncate">{server?.name ?? 'This server'}</span>
      {note && <span className="shrink-0 text-[10px] text-muted-foreground">{note}</span>}
    </DropdownMenuItem>
  );
}

interface TerminalPageProps {
  connectionId: string;
}

export function TerminalPage({ connectionId }: TerminalPageProps) {
  const { settings, setFontFamily, setFontSize, setThemeName } =
    useTerminalSettings();
  const layout = usePaneLayout(connectionId);
  const wsRefs = useRef(new Map<string, MutableRefObject<WebSocket>>());
  const [focusedPane, setFocusedPane] = useState(connectionId);
  // Installs go to the pane last clicked, or the first one if that pane was closed.
  const target = layout.panes.find((p) => p.key === focusedPane) ?? layout.panes[0]!;
  const targetPane = target.key;
  const { data: serversData } = useConnections();
  const servers = (serversData?.data as ServerConnection[] | undefined) ?? [];
  const serverOf = (id: string) => servers.find((s) => s.id === id);
  const mixed = layout.panes.some((p) => p.connectionId !== connectionId);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen(wrapperRef);
  const [panelOpen, setPanelOpen] = useState(false);
  const appsSheet = useAppsSheet();

  const handleInstall = useCallback(
    (app: InstallableApp, values: Record<string, string>) => {
      const ws = wsRefs.current.get(targetPane)?.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      const script = resolveInstallScript(app, values);
      const msg: WsMessage = {
        type: 'terminal:input',
        connectionId: target.connectionId,
        data: script + '\n',
      };
      ws.send(JSON.stringify(msg));
    },
    [target.connectionId, targetPane],
  );

  const activeTheme = terminalThemesMap.get(settings.themeName);
  const bgColor = activeTheme?.theme.background ?? '#09090b';
  const fgColor = activeTheme?.theme.foreground ?? '#ffffff';

  return (
    <div
      ref={wrapperRef}
      className="relative flex flex-col h-full min-h-[400px]"
      style={isFullscreen ? { background: bgColor } : undefined}
    >
      {/* Toolbar */}
      <header
        className="flex items-center justify-between px-3 py-1.5 shrink-0"
        style={{ background: bgColor }}
      >
        <div className="flex items-center gap-0.5">
          {(['horizontal', 'vertical'] as SplitDirection[]).map((dir) => (
            <DropdownMenu key={dir}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="terminal-toolbar-btn rounded p-1.5 transition-colors"
                  style={{ color: fgColor, ['--hover-bg' as string]: `${fgColor}1a` }}
                  title={dir === 'horizontal' ? 'Split right' : 'Split down'}
                  aria-label={dir === 'horizontal' ? 'Split right' : 'Split down'}
                >
                  {dir === 'horizontal' ? (
                    <RowVertical size={15} color="currentColor" className="rotate-90" />
                  ) : (
                    <RowHorizontal size={15} color="currentColor" className="rotate-90" />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-60">
                <DropdownMenuLabel className="text-[10px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                  {dir === 'horizontal' ? 'Split right with' : 'Split down with'}
                </DropdownMenuLabel>
                <SplitServerItem server={serverOf(connectionId)} note="this server" onSelect={() => splitTerminal(connectionId, dir)} />
                {servers.some((s) => s.id !== connectionId) && <DropdownMenuSeparator />}
                {servers
                  .filter((s) => s.id !== connectionId)
                  .map((s) => (
                    <SplitServerItem key={s.id} server={s} onSelect={() => splitTerminal(connectionId, dir, s.id)} />
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ))}
          {layout.panes.length > 1 && (
            <>
              <span className="mx-1 h-4 w-px" style={{ background: `${fgColor}2e` }} />
              <button
                type="button"
                onClick={() =>
                  setSplitDirection(connectionId, layout.direction === 'horizontal' ? 'vertical' : 'horizontal')
                }
                className="terminal-toolbar-btn flex items-center gap-1.5 rounded px-1.5 py-1 text-[11px] transition-colors"
                style={{ color: fgColor, ['--hover-bg' as string]: `${fgColor}1a` }}
                title={layout.direction === 'horizontal' ? 'Stack panes' : 'Place panes side by side'}
              >
                {layout.direction === 'horizontal' ? <Rows2 size={14} /> : <Columns2 size={14} />}
                {layout.direction === 'horizontal' ? 'Stack' : 'Side by side'}
              </button>
            </>
          )}
        </div>
        <TerminalToolbar
          fgColor={fgColor}
          bgColor={bgColor}
          isFullscreen={isFullscreen}
          onAppsClick={() => {
            setPanelOpen(false);
            appsSheet.setOpen(true);
          }}
          onAppearanceClick={() => setPanelOpen((v) => !v)}
          onFullscreenToggle={toggleFullscreen}
        />
      </header>

      {/* Terminal panes */}
      <div className="min-h-0 flex-1" style={{ background: bgColor }}>
        {layout.panes.length === 1 ? (
          <TerminalPane
            hostId={connectionId}
            pane={layout.panes[0]!}
            server={serverOf(layout.panes[0]!.connectionId)}
            showLabel={mixed}
            settings={settings}
            bgColor={bgColor}
            fgColor={fgColor}
            closable={false}
            focused
            onFocus={() => setFocusedPane(layout.panes[0]!.key)}
            wsRefs={wsRefs}
          />
        ) : (
          <ResizablePanelGroup
            key={`${layout.direction}-${layout.panes.map((p) => p.key).join(',')}`}
            orientation={layout.direction}
          >
            {layout.panes.map((pane, i) => (
              <Fragment key={pane.key}>
                {i > 0 && <PaneSeparator direction={layout.direction} fgColor={fgColor} />}
                <ResizablePanel minSize="15">
                  <TerminalPane
                    hostId={connectionId}
                    pane={pane}
                    server={serverOf(pane.connectionId)}
                    showLabel={mixed}
                    settings={settings}
                    bgColor={bgColor}
                    fgColor={fgColor}
                    closable
                    focused={pane.key === targetPane}
                    onFocus={() => setFocusedPane(pane.key)}
                    wsRefs={wsRefs}
                  />
                </ResizablePanel>
              </Fragment>
            ))}
          </ResizablePanelGroup>
        )}
      </div>

      {/* Appearance Sheet */}
      <AppearanceSheet
        open={panelOpen}
        onOpenChange={setPanelOpen}
        container={wrapperRef.current}
        settings={settings}
        onFontFamilyChange={setFontFamily}
        onFontSizeChange={setFontSize}
        onThemeNameChange={setThemeName}
      />

      {/* Apps Sheet */}
      <AppsSheet
        state={appsSheet}
        onInstall={handleInstall}
        container={wrapperRef.current}
      />
    </div>
  );
}
