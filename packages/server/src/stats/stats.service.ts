import { Injectable, Inject } from "@nestjs/common";
import { Client } from "ssh2";
import type { ServerStats, ServerSystemInfo, ProcessInfo, NetworkStats, NetworkInterfaceStats } from "@termloop/shared";
import { StoreService } from "../store/store.service.js";
import { SshService } from "../ssh/ssh.service.js";

@Injectable()
export class StatsService {
  constructor(
    @Inject(StoreService) private readonly store: StoreService,
    @Inject(SshService) private readonly ssh: SshService
  ) {}

  async getSystemInfo(
    connectionId: string,
    refresh = false,
  ): Promise<ServerSystemInfo> {
    const config = this.store.servers.findById(connectionId);
    if (!config) {
      throw new Error('Connection not found');
    }

    if (!refresh && config.systemInfo) {
      return config.systemInfo;
    }

    const client = await this.ssh.createSSHConnection(config);
    const [osRelease, kernel, arch, platform] = await Promise.all([
      this.execCommand(client, "cat /etc/os-release 2>/dev/null || echo ''"),
      this.execCommand(client, 'uname -r'),
      this.execCommand(client, 'uname -m'),
      this.execCommand(client, 'uname -s'),
    ]);

    let distro = 'Unknown';
    let distroId = 'unknown';
    for (const line of osRelease.split('\n')) {
      if (line.startsWith('PRETTY_NAME=')) {
        distro = line.split('=')[1]?.replace(/"/g, '') || distro;
      }
      if (line.startsWith('ID=')) {
        distroId = line.split('=')[1]?.replace(/"/g, '') || distroId;
      }
    }

    // Only Linux (and FreeBSD) ship /etc/os-release; ask the others directly so the UI
    // can show the right OS name and logo instead of "Unknown".
    let detectedPlatform = platform;
    if (distroId === 'unknown') {
      if (platform === 'Darwin') {
        const version = await this.execCommand(client, 'sw_vers -productVersion').catch(() => '');
        distro = version ? `macOS ${version}` : 'macOS';
        distroId = 'macos';
      } else if (platform === 'OS400') {
        distro = 'IBM i';
        distroId = 'ibmi';
      } else if (!platform || /^(mingw|msys|cygwin)/i.test(platform)) {
        // Windows' OpenSSH runs commands in cmd/PowerShell, where `uname` doesn't exist.
        const ver = await this.execCommand(client, 'cmd /c ver').catch(() => '');
        const name = ver.match(/Microsoft Windows[^\r\n]*/)?.[0];
        if (name) {
          distro = name;
          distroId = 'windows';
          if (!platform) detectedPlatform = 'Windows';
        }
      }
    }

    const info: ServerSystemInfo = {
      distro,
      distroId,
      kernel,
      architecture: arch,
      platform: detectedPlatform,
    };

    this.store.servers.updateSystemInfo(connectionId, info);
    return info;
  }

  async getStats(connectionId: string): Promise<ServerStats> {
    const config = this.store.servers.findById(connectionId);
    if (!config) {
      throw new Error('Connection not found');
    }

    const client = await this.ssh.createSSHConnection(config);
    return this.getServerStats(client);
  }

  async getProcesses(connectionId: string): Promise<ProcessInfo[]> {
    const config = this.store.servers.findById(connectionId);
    if (!config) {
      throw new Error('Connection not found');
    }

    const client = await this.ssh.createSSHConnection(config);
    const output = await this.execCommand(
      client,
      "ps -eo pid,user,pcpu,pmem,rss,comm --no-headers --sort=-pcpu 2>/dev/null | head -n 100"
    );

    return output
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line): ProcessInfo | null => {
        const parts = line.split(/\s+/);
        if (parts.length < 6) return null;
        const [pid, user, cpu, mem, rss, ...commandParts] = parts;
        return {
          pid: parseInt(pid, 10) || 0,
          user: user || "",
          cpuPercent: parseFloat(cpu) || 0,
          memPercent: parseFloat(mem) || 0,
          memoryMB: Math.round((parseInt(rss, 10) || 0) / 1024),
          command: commandParts.join(" "),
        };
      })
      .filter((p): p is ProcessInfo => p !== null && p.pid > 0);
  }

  /** Interface counters/addresses and TCP socket states (Linux; other systems return what they can). */
  async getNetwork(connectionId: string): Promise<NetworkStats> {
    const config = this.store.servers.findById(connectionId);
    if (!config) {
      throw new Error('Connection not found');
    }

    const client = await this.ssh.createSSHConnection(config);
    // One round trip: sections are separated by @@ markers.
    const output = await this.execCommand(
      client,
      [
        "cat /proc/uptime 2>/dev/null",
        "echo @@DEV; cat /proc/net/dev 2>/dev/null",
        "echo @@ADDR; ip -o addr show 2>/dev/null",
        "echo @@LINK; ip -o link show 2>/dev/null",
        "echo @@TCP; if command -v ss >/dev/null 2>&1; then ss -tan 2>/dev/null | awk 'NR>1{print $1}'; " +
          "else netstat -tan 2>/dev/null | awk '/^tcp/{print $6}'; fi | sort | uniq -c",
      ].join("; ")
    );

    const sections: Record<string, string[]> = { UP: [] };
    let current = "UP";
    for (const line of output.split("\n")) {
      const marker = line.match(/^@@(\w+)$/);
      if (marker) {
        current = marker[1];
        sections[current] = [];
      } else if (line.trim()) {
        sections[current].push(line);
      }
    }

    const ifaces = new Map<string, NetworkInterfaceStats>();
    const iface = (name: string) => {
      let i = ifaces.get(name);
      if (!i) {
        i = { name, addresses: [], rxBytes: 0, txBytes: 0, rxPackets: 0, txPackets: 0, rxErrors: 0, txErrors: 0 };
        ifaces.set(name, i);
      }
      return i;
    };

    // /proc/net/dev: "  eth0: rxBytes rxPackets rxErrs ... (8 rx fields) txBytes txPackets txErrs ..."
    for (const line of sections.DEV ?? []) {
      const colon = line.indexOf(":");
      if (colon === -1 || line.includes("|")) continue;
      const f = line.slice(colon + 1).trim().split(/\s+/).map((n) => parseInt(n, 10) || 0);
      if (f.length < 11) continue;
      Object.assign(iface(line.slice(0, colon).trim()), {
        rxBytes: f[0],
        rxPackets: f[1],
        rxErrors: f[2],
        txBytes: f[8],
        txPackets: f[9],
        txErrors: f[10],
      });
    }

    // "2: eth0    inet 10.0.0.5/24 brd ... scope global eth0"
    for (const line of sections.ADDR ?? []) {
      const t = line.trim().split(/\s+/);
      if (t.length < 4 || (t[2] !== "inet" && t[2] !== "inet6")) continue;
      iface(t[1].replace(/@.*$/, "")).addresses.push(t[3]);
    }

    // "2: eth0: <BROADCAST,UP,LOWER_UP> mtu 1500 ... state UP ... link/ether 52:54:00:12:34:56 brd ..."
    for (const line of sections.LINK ?? []) {
      const name = line.match(/^\d+:\s+([^:\s@]+)/)?.[1];
      if (!name) continue;
      const i = iface(name);
      i.state = line.match(/\bstate (\S+)/)?.[1];
      i.mac = line.match(/link\/ether (\S+)/)?.[1];
    }

    const tcp: Record<string, number> = {};
    for (const line of sections.TCP ?? []) {
      const [count, state] = line.trim().split(/\s+/);
      if (!state) continue;
      const key = state.toLowerCase().replace(/_/g, "-").replace(/^estab$/, "established");
      tcp[key] = (tcp[key] ?? 0) + (parseInt(count, 10) || 0);
    }

    return {
      uptime: parseFloat(sections.UP[0]?.split(/\s+/)[0] ?? "") || 0,
      interfaces: [...ifaces.values()],
      tcp,
    };
  }

  private execCommand(client: Client, command: string): Promise<string> {
    return new Promise((resolve, reject) => {
      client.exec(command, (err, stream) => {
        if (err) {
          reject(err);
          return;
        }
        let output = "";
        stream.on("data", (data: Buffer) => {
          output += data.toString();
        });
        stream.on("close", () => resolve(output.trim()));
        stream.stderr.on("data", () => {
          // ignore stderr
        });
      });
    });
  }

  private async getServerStats(client: Client): Promise<ServerStats> {
    const [hostname, uptime, osInfo, cpuModel, cpuCores, cpuUsage, memInfo, diskInfo, loadAvg] =
      await Promise.all([
        this.execCommand(client, "hostname"),
        this.execCommand(client, "cat /proc/uptime | awk '{print $1}'"),
        this.execCommand(client, "uname -sr"),
        this.execCommand(client, "lscpu | grep 'Model name' | sed 's/Model name:\\s*//'"),
        this.execCommand(client, "nproc"),
        this.execCommand(
          client,
          "top -bn1 | grep 'Cpu(s)' | awk '{print $2}' | sed 's/%us,//'"
        ),
        this.execCommand(client, "free -m | grep Mem"),
        this.execCommand(client, "df -BG --output=source,target,size,used,avail,pcent | tail -n +2"),
        this.execCommand(client, "cat /proc/loadavg | awk '{print $1, $2, $3}'"),
      ]);

    // Parse memory
    const memParts = memInfo.split(/\s+/);
    const totalMB = parseInt(memParts[1]) || 0;
    const usedMB = parseInt(memParts[2]) || 0;
    const freeMB = parseInt(memParts[3]) || 0;

    // Parse disk
    const diskLines = diskInfo.split("\n").filter((l) => l.trim());
    const disk = diskLines.map((line) => {
      const parts = line.trim().split(/\s+/);
      return {
        filesystem: parts[0],
        mount: parts[1],
        totalGB: parseFloat(parts[2]) || 0,
        usedGB: parseFloat(parts[3]) || 0,
        freeGB: parseFloat(parts[4]) || 0,
        usagePercent: parseInt(parts[5]) || 0,
      };
    });

    // Parse load average
    const loadParts = loadAvg.split(/\s+/).map(Number);

    return {
      hostname,
      uptime: parseFloat(uptime) || 0,
      os: osInfo,
      cpu: {
        model: cpuModel || "Unknown",
        cores: parseInt(cpuCores) || 1,
        usagePercent: parseFloat(cpuUsage) || 0,
      },
      memory: {
        totalMB,
        usedMB,
        freeMB,
        usagePercent: totalMB > 0 ? Math.round((usedMB / totalMB) * 100) : 0,
      },
      disk,
      loadAverage: loadParts.length >= 3 ? loadParts : [0, 0, 0],
    };
  }
}
