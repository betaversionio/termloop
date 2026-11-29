import { useMemo, useState } from 'react';
import { EssentialsKey } from '@betaversion/icons-react';
import { Add } from 'iconsax-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/shared/page-header';
import type { ServerConnection, SSHKey } from '@termloop/shared';
import { useConnections } from '@/features/servers';
import { toast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  useKeychain,
  useDeleteKey,
  KeyCard,
  KeyDialog,
} from '@/features/keychain';

export function KeychainPage() {
  const { data, isLoading } = useKeychain();
  const deleteMutation = useDeleteKey();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editKey, setEditKey] = useState<SSHKey | undefined>();

  const keys = (data?.data as SSHKey[] | undefined) ?? [];
  const { data: connectionsData } = useConnections();
  const [deleteTarget, setDeleteTarget] = useState<SSHKey | null>(null);

  // key id → names of the servers that log in with it
  const usage = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const c of (connectionsData?.data as ServerConnection[] | undefined) ?? []) {
      if (!c.keychainKeyId) continue;
      map.set(c.keychainKeyId, [...(map.get(c.keychainKeyId) ?? []), c.name]);
    }
    return map;
  }, [connectionsData]);
  const deleteUsers = deleteTarget ? (usage.get(deleteTarget.id) ?? []) : [];

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    deleteMutation.mutate(target.id, {
      onSuccess: (res) => {
        if (res.success) toast({ variant: 'success', title: 'Key deleted', description: `"${target.name}" was removed.` });
        else toast({ variant: 'destructive', title: "Couldn't delete key", description: res.error });
      },
    });
    setDeleteTarget(null);
  };

  const openAdd = () => {
    setEditKey(undefined);
    setDialogOpen(true);
  };

  const openEdit = (key: SSHKey) => {
    setEditKey(key);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditKey(undefined);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Keychain"
        eyebrow="SSH keys"
        description="Manage your SSH keys"
        icon={<EssentialsKey size={36} />}
      >
        <Button onClick={openAdd}>
          <Add size={18} color="currentColor" />
          Add Key
        </Button>
      </PageHeader>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : keys.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center animate-rise">
          <EssentialsKey size={96} className="mb-4" />
          <h2 className="text-lg font-semibold">No SSH keys yet</h2>
          <p className="text-muted-foreground mb-6 max-w-sm">
            Store your SSH keys centrally and reuse them across server
            connections.
          </p>
          <Button onClick={openAdd}>
            <Add size={18} color="currentColor" />
            Add Key
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {keys.map((key) => (
            <KeyCard
              key={key.id}
              sshKey={key}
              onEdit={openEdit}
              onDelete={() => setDeleteTarget(key)}
              usedBy={usage.get(key.id) ?? []}
            />
          ))}
        </div>
      )}

      <KeyDialog open={dialogOpen} onClose={closeDialog} editKey={editKey} />

      {/* Deleting a key that servers use would leave them unable to log in, so block it. */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteUsers.length > 0 ? 'This key is still in use' : `Delete "${deleteTarget?.name}"?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteUsers.length > 0
                ? `${deleteUsers.join(', ')} ${deleteUsers.length === 1 ? 'logs' : 'log'} in with this key. Switch ${deleteUsers.length === 1 ? 'it' : 'them'} to another key or a password first, then delete it.`
                : 'The key is removed from TermLoop. Key files on disk are not touched. This cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {deleteUsers.length > 0 ? (
              <AlertDialogCancel>OK</AlertDialogCancel>
            ) : (
              <>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={confirmDelete}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
