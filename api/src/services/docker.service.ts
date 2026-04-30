import Docker from "dockerode";

class DockerService {
  private docker: Docker;

  constructor() {
    this.docker = new Docker();
  }

  async runContainer(
    imageTag: string,
    containerName: string,
    env: any = {},
    limits?: { memoryLimit?: number; cpuLimit?: number },
  ) {
    const networkName = "brimble_net";

    try {
      // 1. Clean up existing container if any
      const existing = this.docker.getContainer(containerName);
      await existing.stop().catch(() => {});
      await existing.remove().catch(() => {});

      // 2. Create and start new one
      const container = await this.docker.createContainer({
        Image: imageTag,
        name: containerName,
        Env: Object.entries(env).map(([k, v]) => `${k}=${v}`),
        HostConfig: {
          NetworkMode: networkName,
          RestartPolicy: { Name: "always" },
          Memory: limits?.memoryLimit ? limits.memoryLimit * 1024 * 1024 : 0,
          NanoCpus: limits?.cpuLimit ? limits.cpuLimit * 1e9 : 0,
        },
      });

      await container.start();
      return container;
    } catch (error: any) {
      console.error("Docker operation failed:", error.message);
      throw error;
    }
  }

  async getContainerStats(containerName: string) {
    try {
      const container = this.docker.getContainer(containerName);
      return await container.stats({ stream: true });
    } catch (error) {
      console.error(`Failed to get stats for ${containerName}:`, error);
      return null;
    }
  }

  async stopContainer(containerName: string) {
    try {
      const container = this.docker.getContainer(containerName);
      await container.stop().catch(() => {});
      await container.remove().catch(() => {});
    } catch (error) {
      console.error(`Failed to stop container ${containerName}:`, error);
    }
  }

  async getContainerStatus(name: string) {
    try {
      const container = this.docker.getContainer(name);
      return await container.inspect();
    } catch (error) {
      return null;
    }
  }

  async getImageInfo(imageTag: string) {
    try {
      const image = this.docker.getImage(imageTag);
      return await image.inspect();
    } catch (error) {
      return null;
    }
  }

  async getContainerLogs(containerName: string) {
    const container = this.docker.getContainer(containerName);
    return container.logs({
      follow: true,
      stdout: true,
      stderr: true,
      tail: 50,
    });
  }
}

export const dockerService = new DockerService();
