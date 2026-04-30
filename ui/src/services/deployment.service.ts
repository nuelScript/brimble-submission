import { ApiClient } from "../config/api.config";

export const deploymentService = {
  getDeployments() {
    return ApiClient.get("/deployments");
  },

  createFromGit(
    gitUrl: string,
    envVars: any,
    memoryLimit?: string,
    cpuLimit?: string,
  ) {
    return ApiClient.post("/deployments", {
      gitUrl,
      envVars,
      memoryLimit,
      cpuLimit,
    });
  },

  createFromUpload(formData: FormData) {
    return ApiClient.post("/deployments/upload", formData);
  },

  retry(id: string, clean: boolean = false) {
    return ApiClient.post(
      `/deployments/${id}/retry${clean ? "?clean=true" : ""}`,
    );
  },

  cancel(id: string) {
    return ApiClient.post(`/deployments/${id}/cancel`);
  },
};
