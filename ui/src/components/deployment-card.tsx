import {
  AlertCircle,
  Ban,
  CheckCircle,
  Clock,
  ExternalLink,
  Loader2,
  RotateCcw,
  Tag,
  Zap,
  Copy,
} from "lucide-react";
import { clsx } from "clsx";

import { useDeploymentActions } from "../hooks/use-deployments";
import type { Deployment } from "../types/deployment";

export function DeploymentCard({ deployment }: { deployment: Deployment }) {
  const { retryMutation, cancelMutation } = useDeploymentActions();

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "RUNNING":
        return <CheckCircle className="text-green-500" size={18} />;
      case "FAILED":
        return <AlertCircle className="text-red-500" size={18} />;
      case "CANCELED":
        return <Ban className="text-secondary" size={18} />;
      case "PENDING":
      case "BUILDING":
      case "DEPLOYING":
        return <Loader2 className="text-primary animate-spin" size={18} />;
      default:
        return <Clock className="text-secondary" size={18} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "RUNNING":
        return "bg-green-500/10 text-green-500 border-green-500/20";
      case "FAILED":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      case "CANCELED":
        return "bg-white/5 text-secondary border-white/10";
      default:
        return "bg-blue-500/10 text-blue-500 border-blue-500/20";
    }
  };

  const copyUrl = () => {
    const url = `http://${deployment.id}.localhost`;
    navigator.clipboard.writeText(url);
  };

  const isPending = ["PENDING", "BUILDING", "DEPLOYING"].includes(
    deployment.status,
  );

  return (
    <div className="glass rounded-xl p-6 transition-all hover:border-white/20 group relative overflow-hidden">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-lg font-medium mb-1 truncate max-w-[200px]">
            {deployment.gitUrl || "Uploaded Project"}
          </h3>
          <div className="flex items-center gap-3 text-sm text-secondary">
            <span
              className={clsx(
                "flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium",
                getStatusColor(deployment.status),
              )}
            >
              {getStatusIcon(deployment.status)}
              {deployment.status}
            </span>
            <span className="flex items-center gap-1 font-mono text-[10px]">
              <Tag size={12} />
              {deployment.imageTag || "building..."}
            </span>
          </div>
        </div>
        <div className="flex gap-1">
          {!isPending && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  retryMutation.mutate({ id: deployment.id });
                }}
                disabled={retryMutation.isPending}
                className="p-1.5 rounded-lg hover:bg-white/5 text-secondary hover:text-white transition-colors"
                title="Smart Redeploy"
              >
                <RotateCcw
                  size={18}
                  className={retryMutation.isPending ? "animate-spin" : ""}
                />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  retryMutation.mutate({ id: deployment.id, clean: true });
                }}
                disabled={retryMutation.isPending}
                className="p-1.5 rounded-lg hover:bg-white/5 text-yellow-500/70 hover:text-yellow-500 transition-colors"
                title="Clean Rebuild"
              >
                <Zap
                  size={18}
                  className={retryMutation.isPending ? "animate-spin" : ""}
                />
              </button>
            </>
          )}
          {isPending && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                cancelMutation.mutate(deployment.id);
              }}
              disabled={cancelMutation.isPending}
              className="p-1.5 rounded-lg hover:bg-white/5 text-red-500/70 hover:text-red-500 transition-colors"
              title="Cancel"
            >
              <Ban
                size={18}
                className={cancelMutation.isPending ? "animate-spin" : ""}
              />
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              copyUrl();
            }}
            className="p-1.5 rounded-lg hover:bg-white/5 text-secondary hover:text-white transition-colors"
            title="Copy URL"
          >
            <Copy size={18} />
          </button>
          {deployment.status === "RUNNING" && (
            <a
              href={`http://${deployment.id}.localhost`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg hover:bg-white/5 text-secondary hover:text-white transition-colors"
              title="Open App"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink size={18} />
            </a>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mt-6 pt-4 border-t border-white/5 text-[10px] text-secondary">
        <span>{new Date(deployment.createdAt).toLocaleTimeString()}</span>
        <span className="font-mono opacity-50">
          {deployment.id.slice(0, 8)}
        </span>
      </div>
    </div>
  );
}
