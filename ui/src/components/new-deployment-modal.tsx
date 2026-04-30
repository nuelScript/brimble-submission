import { Cpu, GitBranch, Globe, Upload, X } from "lucide-react";
import { useState } from "react";

import { useDeploymentActions } from "../hooks/use-deployments";

export function NewDeploymentModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [gitUrl, setGitUrl] = useState("");
  const [envVars, setEnvVars] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"git" | "upload">("git");
  const [memoryLimit, setMemoryLimit] = useState("512");
  const [cpuLimit, setCpuLimit] = useState("0.5");

  const { createMutation, uploadMutation } = useDeploymentActions();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (mode === "git") {
        await createMutation.mutateAsync({
          gitUrl,
          envVars,
          memoryLimit,
          cpuLimit,
        });
      } else {
        if (!file) return;
        const formData = new FormData();
        formData.append("file", file);
        if (envVars) {
          formData.append("envVars", envVars);
        }
        formData.append("memoryLimit", memoryLimit);
        formData.append("cpuLimit", cpuLimit);
        await uploadMutation.mutateAsync(formData);
      }
      onClose();
      setGitUrl("");
      setFile(null);
    } catch (error: any) {
      alert(error.message);
    }
  };

  const isPending = createMutation.isPending || uploadMutation.isPending;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="glass w-full max-w-xl rounded-2xl p-8 border-white/10 animate-in fade-in zoom-in duration-200">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-bold text-white">New Deployment</h2>
            <p className="text-secondary text-sm mt-1">
              Deploy your project in seconds.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/5 rounded-full text-secondary transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex p-1 bg-white/5 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => setMode("git")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${
                mode === "git"
                  ? "bg-white text-black shadow-lg"
                  : "text-secondary hover:text-white"
              }`}
            >
              <GitBranch size={16} /> Git Repo
            </button>
            <button
              type="button"
              onClick={() => setMode("upload")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${
                mode === "upload"
                  ? "bg-white text-black shadow-lg"
                  : "text-secondary hover:text-white"
              }`}
            >
              <Upload size={16} /> Upload Zip
            </button>
          </div>

          {mode === "git" ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-secondary flex items-center gap-2">
                <Globe size={14} /> Repository URL
              </label>
              <input
                type="url"
                required
                className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all placeholder:text-white/20"
                placeholder="https://github.com/username/repo"
                value={gitUrl}
                onChange={(e) => setGitUrl(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium text-secondary flex items-center gap-2">
                <Upload size={14} /> Project Archive (Zip)
              </label>
              <div className="relative group">
                <input
                  type="file"
                  required
                  accept=".zip"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="w-full bg-black/50 border border-white/10 border-dashed rounded-lg px-4 py-8 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all file:hidden cursor-pointer"
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-secondary group-hover:text-white transition-colors">
                  {file ? file.name : "Click or drag your .zip file here"}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-secondary flex items-center gap-2">
              <Cpu size={14} /> Environment Variables
            </label>
            <textarea
              className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all min-h-[100px] placeholder:text-white/10"
              placeholder="KEY=VALUE&#10;API_TOKEN=secret123"
              value={envVars}
              onChange={(e) => setEnvVars(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-secondary">
                Memory Limit (MB)
              </label>
              <input
                type="number"
                min="64"
                className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                value={memoryLimit}
                onChange={(e) => setMemoryLimit(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-secondary">
                CPU Limit (Cores)
              </label>
              <input
                type="number"
                min="0.1"
                step="0.1"
                className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                value={cpuLimit}
                onChange={(e) => setCpuLimit(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-white text-black py-4 rounded-xl font-bold hover:bg-gray-200 transition-all disabled:opacity-50 shadow-xl shadow-white/5 active:scale-[0.99]"
          >
            {isPending ? "Starting Deployment..." : "Deploy Now"}
          </button>
        </form>
      </div>
    </div>
  );
}
