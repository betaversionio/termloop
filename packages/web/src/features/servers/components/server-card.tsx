import { useNavigate } from '@tanstack/react-router';
import {
  Trash,
  Edit2,
  CommandSquare,
  FolderOpen,
  Activity,
  More,
  Key,
  Lock,
} from 'iconsax-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useConnectionDialog } from '@/features/servers';
import type { ServerConnection } from '@termloop/shared';
import { OsAvatar } from './os-icon';
import { useAuthLabel } from './use-key-name';

interface ServerCardProps {
  connection: ServerConnection;
  onDelete: (id: string) => void;
}

const quickActions = [
  { tab: 'terminal', icon: CommandSquare, label: 'Terminal' },
  { tab: 'files', icon: FolderOpen, label: 'Files' },
  { tab: 'monitor', icon: Activity, label: 'Monitor' },
] as const;

export function ServerCard({ connection: conn, onDelete }: ServerCardProps) {
  const authLabel = useAuthLabel(conn.authMethod, conn.keychainKeyId);
  const navigate = useNavigate();
  const { openEditDialog } = useConnectionDialog();

  return (
    <Card
      className="group relative flex h-full flex-col overflow-hidden border transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_12px_32px_-14px_hsl(var(--primary)/0.55)] cursor-pointer"
      onClick={() => navigate({ to: '/server/$id', params: { id: conn.id } })}
    >
      {/* {conn.color && (
        <div
          className="absolute inset-y-0 left-0 w-1"
          style={{ backgroundColor: conn.color }}
        />
      )} */}

      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 p-4 pl-5 pb-0">
        <div className="flex items-center gap-3 min-w-0">
          <OsAvatar systemInfo={conn.systemInfo} size={40} color={conn.color} />
          <div className="min-w-0">
            <h3 className="font-semibold text-lg truncate">{conn.name}</h3>
            <p className="font-mono text-xs text-muted-foreground truncate mt-0.5">
              {conn.username}@{conn.host}
              <span className="text-muted-foreground/60">:{conn.port}</span>
            </p>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100 transition-opacity"
              onClick={(e) => e.stopPropagation()}
            >
              <More
                size={16}
                color="currentColor"
                className="text-muted-foreground"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onClick={() => openEditDialog(conn)}>
              <Edit2 size={14} color="currentColor" className="mr-2" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => onDelete(conn.id)}
            >
              <Trash size={14} color="currentColor" className="mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <CardContent className="px-4 pl-5 py-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {conn.systemInfo?.distro && conn.systemInfo.distro !== 'Unknown' && (
            <Badge variant="secondary" className="text-[12px]">
              {conn.systemInfo.distro}
            </Badge>
          )}
          <Badge variant="secondary" className="text-[12px] gap-1">
            {conn.authMethod === 'key' ? (
              <Key size={10} color="currentColor" />
            ) : (
              <Lock size={10} color="currentColor" />
            )}
            <span className="max-w-[12rem] truncate">{authLabel}</span>
          </Badge>
          {conn.tags?.map((tag) => (
            <Badge key={tag} variant="outline" className="text-[12px]">
              {tag}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
