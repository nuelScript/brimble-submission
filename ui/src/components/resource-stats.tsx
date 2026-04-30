import { Activity, Cpu, Database } from "lucide-react";
import { useEffect, useState } from "react";

import type { ContainerStats, Deployment } from "../types/deployment";

export function ResourceStats({ deployment }: { deployment: Deployment }) {
  const [stats, setStats] = useState<ContainerStats | null>(null);

  useEffect(() => {
    if (!deployment?.id || deployment.status !== "RUNNING") return;

    const eventSource = new EventSource(
      `/api/deployments/${deployment.id}/stats`,
    );

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setStats(data);
      } catch (e) {
        console.error("Failed to parse stats", e);
      }
    };

    return () => eventSource.close();
  }, [deployment?.id]);

  if (!stats) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-secondary p-8 space-y-4">
        <Activity className="animate-pulse text-primary" size={48} />
        <p className="italic">Connecting to metrics stream...</p>
      </div>
    );
  }

  // Calculate CPU Percentage
  const calculateCPU = (stats: ContainerStats) => {
    const cpuDelta =
      stats.cpu_stats.cpu_usage.total_usage -
      stats.precpu_stats.cpu_usage.total_usage;
    const systemDelta =
      stats.cpu_stats.system_cpu_usage - stats.precpu_stats.system_cpu_usage;
    const cpuPercent = (cpuDelta / systemDelta) * stats.online_cpus * 100.0;
    return isNaN(cpuPercent) ? "0" : cpuPercent.toFixed(2);
  };

  // Calculate Memory Percentage
  const calculateMemory = (stats: ContainerStats) => {
    const usage = stats.memory_stats.usage;
    const limit = stats.memory_stats.limit;
    return ((usage / limit) * 100.0).toFixed(2);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const cpuPercent = calculateCPU(stats);
  const memPercent = calculateMemory(stats);
  const memUsage = formatBytes(stats.memory_stats.usage);
  const memLimit = formatBytes(stats.memory_stats.limit);

  return (
    <div className="p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* CPU Card */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex items-start gap-4 shadow-xl">
          <div className="p-3 bg-primary/20 rounded-xl text-primary">
            <Cpu size={24} />
          </div>
          <div className="flex-1">
            <div className="flex justify-between items-end mb-2">
              <span className="text-secondary text-sm font-medium">
                CPU Usage
              </span>
              <span className="text-2xl font-bold text-white">
                {cpuPercent}%
              </span>
            </div>
            <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${Math.min(parseFloat(cpuPercent), 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Memory Card */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex items-start gap-4 shadow-xl">
          <div className="p-3 bg-blue-500/20 rounded-xl text-blue-500">
            <Database size={24} />
          </div>
          <div className="flex-1">
            <div className="flex justify-between items-end mb-2">
              <span className="text-secondary text-sm font-medium">
                Memory Usage
              </span>
              <span className="text-2xl font-bold text-white">
                {memPercent}%
              </span>
            </div>
            <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden mb-2">
              <div
                className="h-full bg-blue-500 transition-all duration-500 ease-out"
                style={{ width: `${memPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-secondary font-mono">
              <span>{memUsage}</span>
              <span>limit {memLimit}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Resource Config Info */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
        <h4 className="text-white text-sm font-semibold mb-4 flex items-center gap-2">
          <Activity size={16} className="text-primary" />
          Container Specifications
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="space-y-1">
            <div className="text-secondary">Configured CPU</div>
            <div className="text-white font-mono">
              {deployment.cpuLimit || "Unbounded"}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-secondary">Configured RAM</div>
            <div className="text-white font-mono">
              {deployment.memoryLimit
                ? `${deployment.memoryLimit} MB`
                : "Unbounded"}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-secondary">PIDs</div>
            <div className="text-white font-mono">
              {stats.pids_stats.current}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-secondary">Network I/O</div>
            <div className="text-white font-mono">
              {formatBytes(stats.networks?.eth0?.rx_bytes || 0)} ↓ /{" "}
              {formatBytes(stats.networks?.eth0?.tx_bytes || 0)} ↑
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
