import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deploymentService } from "../services/deployment.service";

export function useDeployments() {
  return useQuery({
    queryKey: ["deployments"],
    queryFn: deploymentService.getDeployments,
    refetchInterval: 5000,
  });
}

export function useDeploymentActions() {
  const queryClient = useQueryClient();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["deployments"] });

  const createMutation = useMutation({
    mutationFn: ({ gitUrl, envVars }: { gitUrl: string; envVars: any }) =>
      deploymentService.createFromGit(gitUrl, envVars),
    onSuccess: invalidate,
  });

  const uploadMutation = useMutation({
    mutationFn: deploymentService.createFromUpload,
    onSuccess: invalidate,
  });

  const retryMutation = useMutation({
    mutationFn: ({ id, clean }: { id: string; clean?: boolean }) =>
      deploymentService.retry(id, clean),
    onSuccess: invalidate,
  });

  const cancelMutation = useMutation({
    mutationFn: deploymentService.cancel,
    onSuccess: invalidate,
  });

  return {
    createMutation,
    uploadMutation,
    retryMutation,
    cancelMutation,
  };
}
