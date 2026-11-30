export interface ServerStats {
  hostname: string;
  uptime: number;
  os: string;
  cpu: CpuStats;
  memory: MemoryStats;
  disk: DiskStats[];
  loadAverage: number[];
}

export interface CpuStats {
  model: string;
  cores: number;
  usagePercent: number;
}

export interface MemoryStats {
  totalMB: number;
  usedMB: number;
  freeMB: number;
  usagePercent: number;
}

export interface DiskStats {
  filesystem: string;
  mount: string;
  totalGB: number;
  usedGB: number;
  freeGB: number;
  usagePercent: number;
}

export interface ProcessInfo {
  pid: number;
  user: string;
  cpuPercent: number;
  memPercent: number;
  memoryMB: number;
  command: string;
}

export interface NetworkInterfaceStats {
  name: string;
  /** Link state as reported by `ip link` (UP, DOWN, UNKNOWN…), when available. */
  state?: string;
  mac?: string;
  /** Addresses in CIDR form, e.g. "10.0.0.5/24", "fe80::1/64". */
  addresses: string[];
  /** Cumulative counters since boot; sample twice and diff for a rate. */
  rxBytes: number;
  txBytes: number;
  rxPackets: number;
  txPackets: number;
  rxErrors: number;
  txErrors: number;
}

export interface NetworkStats {
  /** Server uptime in seconds when the counters were read — use it (not wall time) to compute rates. */
  uptime: number;
  interfaces: NetworkInterfaceStats[];
  /** TCP sockets by state, lower-case with dashes: "established", "listen", "time-wait"… */
  tcp: Record<string, number>;
}
