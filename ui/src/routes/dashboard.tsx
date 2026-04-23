import { Activity, Plus, Terminal } from "lucide-react";
import { useState } from "react";

import { DeploymentCard } from "../components/deployment-card";
import { LogViewer } from "../components/log-viewer";
import { NewDeploymentModal } from "../components/new-deployment-modal";
import { useDeployments } from "../hooks/use-deployments";

export default function Dashboard() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDeploymentId, setSelectedDeploymentId] = useState<
    string | null
  >(null);

  const { data: deployments, isLoading } = useDeployments();

  const selectedDeployment = deployments?.find(
    (d: any) => d.id === selectedDeploymentId,
  );

  return (
    <div className="min-h-screen p-8 max-w-7xl mx-auto">
      <header className="flex justify-between items-center mb-12">
        <div>
          <h1 className="text-4xl font-bold bg-linear-to-r from-white to-gray-500 bg-clip-text text-transparent">
            Brimble Pipeline
          </h1>
          <p className="text-secondary mt-2">
            Deploy your apps with zero configuration.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-white text-black px-4 py-2 rounded-lg font-medium hover:bg-gray-200 transition-colors shadow-lg shadow-white/5"
        >
          <Plus size={20} />
          New Deployment
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <h2 className="flex items-center gap-2 text-xl font-semibold mb-4 text-white/90">
            <Activity size={20} className="text-primary" />
            Deployments
          </h2>

          <div className="space-y-4 max-h-[calc(100vh-300px)] overflow-y-auto pr-2 custom-scrollbar">
            {isLoading ? (
              <div className="flex justify-center p-12">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
              </div>
            ) : deployments?.length === 0 ? (
              <div className="glass rounded-xl p-12 text-center text-secondary border-dashed">
                <p>No deployments yet. Create your first one!</p>
              </div>
            ) : (
              deployments?.map((deployment: any) => (
                <div
                  key={deployment.id}
                  onClick={() => setSelectedDeploymentId(deployment.id)}
                  className={clsx(
                    "cursor-pointer transition-transform active:scale-[0.98]",
                    selectedDeploymentId === deployment.id &&
                      "ring-2 ring-primary/50 rounded-xl",
                  )}
                >
                  <DeploymentCard deployment={deployment} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <h2 className="flex items-center gap-2 text-xl font-semibold mb-4 text-white/90">
            <Terminal size={20} className="text-primary" />
            Live Logs
          </h2>
          <LogViewer deployment={selectedDeployment} />
        </div>
      </div>

      <NewDeploymentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}

function clsx(...args: any[]) {
  return args.filter(Boolean).join(" ");
}
