import { DeveloperServer } from "@betaversion/icons-react";
import type { ServerSystemInfo } from "@termloop/shared";
import { cn } from "@/lib/utils";

/**
 * Logos in public/os-icons (sources and licences in its README.md). `mono` ones are
 * black single-colour marks: they're drawn as a CSS mask in the text colour so they
 * stay visible in dark mode, instead of as an <img> that can't inherit a colour.
 */
const OS_ICONS: Record<string, { label: string; mono?: boolean; tile?: boolean }> = {
  // `tile`: the logo is itself a full rounded square, so it fills the whole avatar block.
  ubuntu: { label: "Ubuntu", tile: true },
  debian: { label: "Debian" },
  centos: { label: "CentOS" },
  redhat: { label: "Red Hat" },
  fedora: { label: "Fedora" },
  arch: { label: "Arch Linux" },
  rocky: { label: "Rocky Linux" },
  alma: { label: "AlmaLinux" },
  mint: { label: "Linux Mint" },
  kali: { label: "Kali Linux" },
  raspberrypi: { label: "Raspberry Pi OS" },
  opensuse: { label: "openSUSE" },
  suse: { label: "SUSE", mono: true },
  gentoo: { label: "Gentoo" },
  nixos: { label: "NixOS" },
  alpine: { label: "Alpine Linux" },
  manjaro: { label: "Manjaro" },
  popos: { label: "Pop!_OS" },
  endeavouros: { label: "EndeavourOS" },
  void: { label: "Void Linux" },
  elementary: { label: "elementary OS" },
  zorin: { label: "Zorin OS" },
  slackware: { label: "Slackware", mono: true },
  freebsd: { label: "FreeBSD" },
  openbsd: { label: "OpenBSD" },
  netbsd: { label: "NetBSD" },
  apple: { label: "macOS", mono: true },
  windows: { label: "Windows" },
  linux: { label: "Linux", mono: true },
};

/** `/etc/os-release` ID values (and the server's own "macos"/"windows") → logo key. */
const DISTRO_ALIASES: Record<string, string> = {
  rhel: "redhat",
  archarm: "arch",
  rocky: "rocky",
  almalinux: "alma",
  linuxmint: "mint",
  kali: "kali",
  raspbian: "raspberrypi",
  "opensuse-leap": "opensuse",
  "opensuse-tumbleweed": "opensuse",
  "opensuse-microos": "opensuse",
  sles: "suse",
  sled: "suse",
  pop: "popos",
  "manjaro-arm": "manjaro",
  macos: "apple",
};

/** `uname -s` values, used when there's no usable os-release ID. */
const PLATFORM_FALLBACK: Record<string, string> = {
  Darwin: "apple",
  Linux: "linux",
  FreeBSD: "freebsd",
  OpenBSD: "openbsd",
  NetBSD: "netbsd",
  Windows: "windows",
};

export function getOsIconKey(info?: ServerSystemInfo): string | undefined {
  if (!info) return undefined;
  const id = info.distroId?.toLowerCase();
  if (id && id !== "unknown") {
    const key = DISTRO_ALIASES[id] ?? id;
    if (OS_ICONS[key]) return key;
  }
  if (/^(mingw|msys|cygwin)/i.test(info.platform)) return "windows";
  return PLATFORM_FALLBACK[info.platform];
}

interface OsIconProps {
  systemInfo?: ServerSystemInfo;
  size: number;
  /** Tints the fallback icon (servers whose OS hasn't been detected yet). */
  color?: string;
  className?: string;
}

/** The server's OS logo, or a 3D server icon until its OS is known. */
export function OsIcon({ systemInfo, size, color, className }: OsIconProps) {
  const key = getOsIconKey(systemInfo);
  const os = key ? OS_ICONS[key] : undefined;

  if (!key || !os) {
    return (
      <DeveloperServer size={size} primary={color || undefined} className={cn("shrink-0", className)} />
    );
  }

  const src = `/os-icons/${key}.svg`;
  const title = systemInfo?.distro && systemInfo.distro !== "Unknown" ? systemInfo.distro : os.label;

  if (os.mono) {
    return (
      <span
        role="img"
        aria-label={title}
        title={title}
        className={cn("inline-block shrink-0 bg-foreground", className)}
        style={{
          width: size,
          height: size,
          maskImage: `url(${src})`,
          WebkitMaskImage: `url(${src})`,
          maskSize: "contain",
          WebkitMaskSize: "contain",
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
          maskPosition: "center",
          WebkitMaskPosition: "center",
        }}
      />
    );
  }

  return (
    <img
      src={src}
      alt={title}
      title={title}
      width={size}
      height={size}
      draggable={false}
      className={cn("shrink-0 object-contain", className)}
    />
  );
}

interface OsAvatarProps {
  systemInfo?: ServerSystemInfo;
  /** Width and height of the block in px. */
  size: number;
  /** The server's colour: tints the block background and the fallback icon. */
  color?: string;
}

/**
 * The square avatar block on server cards and rows. Tile logos (Ubuntu) fill the whole
 * block; other logos and the fallback sit centred on a tinted background.
 */
export function OsAvatar({ systemInfo, size, color }: OsAvatarProps) {
  const key = getOsIconKey(systemInfo);
  if (key && OS_ICONS[key]?.tile) {
    return <OsIcon systemInfo={systemInfo} size={size} className="rounded-lg" />;
  }
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-lg bg-primary/10"
      style={{ width: size, height: size, ...(color ? { backgroundColor: `${color}15` } : {}) }}
    >
      <OsIcon systemInfo={systemInfo} size={Math.round(size * 0.6)} color={color} />
    </div>
  );
}
