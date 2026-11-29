import type { SSHKey } from "@termloop/shared";
import { useKeychain } from "@/features/keychain";

/** The Keychain key's name for a server's auth badge ("SSH key" when pasted, not stored). */
export function useAuthLabel(authMethod: "password" | "key", keychainKeyId?: string): string {
  const { data } = useKeychain();
  if (authMethod === "password") return "Password";
  const key = ((data?.data as SSHKey[] | undefined) ?? []).find((k) => k.id === keychainKeyId);
  return key ? key.name : "SSH Key";
}
