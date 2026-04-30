export interface ContainerStats {
  cpu_stats: {
    cpu_usage: {
      total_usage: number;
    };
    system_cpu_usage: number;
  };
  precpu_stats: {
    cpu_usage: {
      total_usage: number;
    };
    system_cpu_usage: number;
  };
  memory_stats: {
    usage: number;
    limit: number;
  };
  online_cpus: number;
  pids_stats: {
    current: number;
  };
  networks?: {
    [key: string]: {
      rx_bytes: number;
      tx_bytes: number;
    };
  };
}

export interface Deployment {
  id: string;
  gitUrl?: string | null;
  isUpload: boolean;
  envVars?: string | null;
  status:
    | "PENDING"
    | "BUILDING"
    | "DEPLOYING"
    | "RUNNING"
    | "FAILED"
    | "CANCELED";
  imageTag?: string | null;
  containerId?: string | null;
  url?: string | null;
  port: number;
  logs: string;
  memoryLimit?: number | null;
  cpuLimit?: number | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}
