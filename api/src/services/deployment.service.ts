import { PrismaClient } from "@prisma/client";
import { spawn } from "child_process";
import { EventEmitter } from "events";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import simpleGit from "simple-git";
import unzipper from "unzipper";

import { caddyService } from "./caddy.service";
import { dockerService } from "./docker.service";

const prisma = new PrismaClient();
export const deploymentEvents = new EventEmitter();

interface CreateDeploymentOptions {
  gitUrl?: string;
  filePath?: string;
  envVars?: Record<string, string>;
  isUpload?: boolean;
  memoryLimit?: number;
  cpuLimit?: number;
}

class DeploymentService {
  private buildsDir = path.join(process.cwd(), "builds");
  private activeProcesses = new Map<string, any>();

  async createDeployment(options: CreateDeploymentOptions) {
    const deployment = await prisma.deployment.create({
      data: {
        gitUrl: options.gitUrl,
        isUpload: options.isUpload || false,
        status: "PENDING",
        envVars: options.envVars ? JSON.stringify(options.envVars) : null,
        memoryLimit: options.memoryLimit,
        cpuLimit: options.cpuLimit,
      },
    });

    this.processDeployment(deployment.id, options);
    return deployment;
  }

  async retryDeployment(id: string, clean: boolean = false) {
    const deployment = await this.getDeployment(id);
    if (!deployment) throw new Error("Deployment not found");

    if (clean) {
      const workDir = path.join(this.buildsDir, id);
      await fsp.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }

    await prisma.deployment.update({
      where: { id },
      data: {
        status: "PENDING",
        logs: "",
      },
    });

    const envVars = deployment.envVars
      ? JSON.parse(deployment.envVars as string)
      : undefined;

    this.processDeployment(deployment.id, {
      gitUrl: deployment.gitUrl || undefined,
      envVars,
      isUpload: deployment.isUpload,
      memoryLimit: deployment.memoryLimit || undefined,
      cpuLimit: deployment.cpuLimit || undefined,
    });

    return deployment;
  }

  async cancelDeployment(id: string) {
    const process = this.activeProcesses.get(id);
    if (process) {
      process.kill();
      this.activeProcesses.delete(id);
    }
    await this.updateStatus(id, "CANCELED", "Deployment canceled by user");
  }

  private async processDeployment(
    id: string,
    options: CreateDeploymentOptions,
  ) {
    const workDir = path.join(this.buildsDir, id);
    const imageTag = `brimble-app-${id.slice(0, 8)}`;
    const containerName = `brimble-app-${id}`;

    try {
      if (options.isUpload && options.filePath) {
        await fsp.rm(workDir, { recursive: true, force: true }).catch(() => {});
      }

      if (!fs.existsSync(workDir)) {
        await fsp.mkdir(workDir, { recursive: true });
      }

      if (options.isUpload && options.filePath) {
        await this.updateStatus(
          id,
          "BUILDING",
          "Extracting uploaded project...",
        );
        await fs
          .createReadStream(options.filePath)
          .pipe(unzipper.Extract({ path: workDir }))
          .promise();

        // Fix macOS / Nested ZIP structure
        const files = await fsp.readdir(workDir);
        const validFiles = files.filter(
          (f) => f !== "__MACOSX" && !f.startsWith("."),
        );

        if (validFiles.length === 1) {
          const nestedPath = path.join(workDir, validFiles[0]);
          const stat = await fsp.stat(nestedPath);
          if (stat.isDirectory()) {
            // Move everything up one level
            const nestedFiles = await fsp.readdir(nestedPath);
            for (const file of nestedFiles) {
              await fsp.rename(
                path.join(nestedPath, file),
                path.join(workDir, file),
              );
            }
            // Remove the now-empty nested directory
            await fsp.rm(nestedPath, { recursive: true, force: true });
          }
        }

        // Cleanup __MACOSX junk
        await fsp
          .rm(path.join(workDir, "__MACOSX"), { recursive: true, force: true })
          .catch(() => {});

        await fsp.rm(options.filePath).catch(() => {});
      } else if (options.gitUrl) {
        const git = simpleGit();
        if (fs.existsSync(path.join(workDir, ".git"))) {
          await this.updateStatus(id, "BUILDING", "Updating repository...");
          await simpleGit(workDir).pull();
        } else {
          await this.updateStatus(id, "BUILDING", "Cloning repository...");
          await git.clone(options.gitUrl, workDir);
        }
      }

      await this.updateStatus(id, "BUILDING", "Starting Railpack build...");

      const args = ["build", "--name", imageTag];

      if (options.envVars) {
        Object.entries(options.envVars).forEach(([key, value]) => {
          args.push("--env", `${key}=${value}`);
        });
      }

      args.push(".");

      const buildProcess = spawn("railpack", args, {
        cwd: workDir,
      });

      this.activeProcesses.set(id, buildProcess);

      buildProcess.stdout.on("data", (data) => {
        const log = data.toString();
        this.appendLog(id, log);
      });

      buildProcess.stderr.on("data", (data) => {
        const log = data.toString();
        this.appendLog(id, log);
      });

      const buildExitCode = await new Promise((resolve) =>
        buildProcess.on("close", resolve),
      );

      if (buildExitCode !== 0) {
        throw new Error(
          `Railpack build failed with exit code ${buildExitCode}`,
        );
      }

      const deployment = await this.getDeployment(id);
      const oldContainerId = deployment?.containerId;
      const newContainerName = `brimble-app-${id}-${Date.now()}`;

      await this.updateStatus(
        id,
        "DEPLOYING",
        "Build successful. Starting container...",
      );

      await dockerService.runContainer(
        imageTag,
        newContainerName,
        options.envVars,
        {
          memoryLimit: options.memoryLimit,
          cpuLimit: options.cpuLimit,
        },
      );

      // Smart Port Detection: Check container AND image metadata for exposed ports
      const containerInfo =
        await dockerService.getContainerStatus(newContainerName);
      const imageInfo = await dockerService.getImageInfo(imageTag);

      const exposedPorts = {
        ...(imageInfo?.Config?.ExposedPorts || {}),
        ...(containerInfo?.Config?.ExposedPorts || {}),
      };

      console.log(`Port Detection for ${id}:`, { exposedPorts });

      // Default to 3000, but if the image/container exposes a specific port (like 80), use that
      let targetPort = 3000;
      const ports = Object.keys(exposedPorts);

      if (ports.length > 0) {
        const detectedPort = parseInt(ports[0].split("/")[0]);
        if (!isNaN(detectedPort)) {
          targetPort = detectedPort;
          console.log(`Detected port ${targetPort} from metadata`);
        }
      } else {
        // Heuristic fallback: Railpack static sites use Caddy on port 80 but don't always expose it in metadata
        const cmd = containerInfo?.Config?.Cmd?.join(" ") || "";
        if (cmd.includes("caddy run")) {
          targetPort = 80;
          console.log(
            `Detected static site (Caddy) from command, falling back to port 80`,
          );
        } else {
          console.log(`No exposed ports found, falling back to ${targetPort}`);
        }
      }

      await caddyService.addRoute(id, newContainerName, targetPort);

      if (oldContainerId && oldContainerId !== newContainerName) {
        dockerService.stopContainer(oldContainerId).catch(console.error);
      }

      await prisma.deployment.update({
        where: { id },
        data: {
          status: "RUNNING",
          imageTag,
          containerId: newContainerName,
          port: targetPort,
          url: `http://${id}.localhost`,
        },
      });

      this.appendLog(
        id,
        `\nDeployment successful! App is running at http://${id}.localhost\n`,
      );
      deploymentEvents.emit(`logs:${id}`, {
        status: "RUNNING",
        message: "Deployment complete",
      });
    } catch (error: any) {
      console.error(`Deployment ${id} failed:`, error);
      await this.updateStatus(id, "FAILED", `Error: ${error.message}`);
    } finally {
    }
  }

  private async updateStatus(id: string, status: string, message: string) {
    await prisma.deployment.update({
      where: { id },
      data: { status },
    });
    this.appendLog(id, `\n[${status}] ${message}\n`);
    deploymentEvents.emit(`logs:${id}`, { status, message });
  }

  private async appendLog(id: string, message: string) {
    try {
      await prisma.$executeRaw`UPDATE Deployment SET logs = logs || ${message} WHERE id = ${id}`;
    } catch (error) {
      console.error(`Failed to persist log for ${id}:`, error);
    }

    deploymentEvents.emit(`logs:${id}`, { log: message });
  }

  async getAllDeployments() {
    return prisma.deployment.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  async syncRunningDeployments() {
    console.log("Syncing active deployment routes with Caddy...");
    const running = await prisma.deployment.findMany({
      where: { status: "RUNNING" },
    });

    for (const dep of running) {
      if (dep.containerId) {
        try {
          // Check if container is still actually running
          const status = await dockerService.getContainerStatus(
            dep.containerId,
          );
          if (status && status.State.Running) {
            await caddyService.addRoute(dep.id, dep.containerId, dep.port);
            console.log(`Restored route for ${dep.id} (${dep.containerId})`);
          } else {
            console.warn(
              `Container ${dep.containerId} for ${dep.id} is not running. Skipping route sync.`,
            );
          }
        } catch (error) {
          console.error(`Failed to sync route for ${dep.id}:`, error);
        }
      }
    }
    console.log("Route sync complete.");
  }

  async getDeployment(id: string) {
    return prisma.deployment.findUnique({ where: { id } });
  }
}

export const deploymentService = new DeploymentService();
