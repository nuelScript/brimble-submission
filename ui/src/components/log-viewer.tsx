import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";

import type { Deployment } from "../types/deployment";
import { ResourceStats } from "./resource-stats";

export function LogViewer({
  deployment,
}: {
  deployment: Deployment | undefined;
}) {
  const [logs, setLogs] = useState<string[]>([]);
  const [logType, setLogType] = useState<"build" | "runtime" | "stats">(
    deployment?.status === "RUNNING" ? "runtime" : "build",
  );
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!deployment?.id || logType === "stats") return;

    setLogs([]);
    const endpoint =
      logType === "build"
        ? `/api/deployments/${deployment.id}/logs`
        : `/api/deployments/${deployment.id}/runtime-logs`;

    const eventSource = new EventSource(endpoint);

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.log) {
        setLogs((prev) => [...prev, data.log]);
      }
    };

    return () => eventSource.close();
  }, [deployment?.id, logType]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  if (!deployment) {
    return (
      <div className="terminal h-[600px] flex items-center justify-center text-secondary italic">
        Select a deployment to view live logs.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[600px] glass rounded-xl border border-white/10 overflow-hidden">
      <div className="p-3 border-b border-white/10 flex items-center justify-between bg-white/5">
        <div className="flex bg-white/10 p-1 rounded-lg">
          <button
            onClick={() => setLogType("build")}
            className={clsx(
              "px-3 py-1 text-xs rounded-md transition-colors",
              logType === "build"
                ? "bg-primary text-white"
                : "text-secondary hover:text-white",
            )}
          >
            Build
          </button>
          <button
            onClick={() => setLogType("runtime")}
            disabled={deployment.status !== "RUNNING"}
            className={clsx(
              "px-3 py-1 text-xs rounded-md transition-colors",
              logType === "runtime"
                ? "bg-primary text-white"
                : "text-secondary hover:text-white disabled:opacity-30",
            )}
          >
            Runtime
          </button>
          <button
            onClick={() => setLogType("stats")}
            disabled={deployment.status !== "RUNNING"}
            className={clsx(
              "px-3 py-1 text-xs rounded-md transition-colors",
              logType === "stats"
                ? "bg-primary text-white"
                : "text-secondary hover:text-white disabled:opacity-30",
            )}
          >
            Stats
          </button>
        </div>
        <span className="text-[10px] uppercase tracking-wider text-secondary font-bold">
          {logType} Logs
        </span>
      </div>
      {logType === "stats" ? (
        <ResourceStats deployment={deployment} />
      ) : (
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 font-mono text-[12px] leading-relaxed space-y-1 bg-black/40 custom-scrollbar"
        >
          {logs.map((log, i) => (
            <div key={i} className="text-white whitespace-pre-wrap break-all">
              {log}
            </div>
          ))}
          {logs.length === 0 && (
            <div className="text-secondary/20 italic animate-pulse">
              Waiting for logs...
            </div>
          )}
        </div>
      )}
    </div>
  );
}
