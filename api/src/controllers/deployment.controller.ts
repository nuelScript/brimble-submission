import { Request, Response } from "express";
import dotenv from "dotenv";
import {
  deploymentEvents,
  deploymentService,
} from "../services/deployment.service";
import { dockerService } from "../services/docker.service";

export const DeploymentController = {
  async getAll(req: Request, res: Response) {
    const deployments = await deploymentService.getAllDeployments();
    res.json(deployments);
  },

  async create(req: Request, res: Response) {
    let { gitUrl, envVars, memoryLimit, cpuLimit } = req.body;

    if (typeof envVars === "string") {
      try {
        envVars = JSON.parse(envVars);
      } catch (e) {
        envVars = dotenv.parse(envVars);
      }
    }

    const deployment = await deploymentService.createDeployment({
      gitUrl,
      envVars,
      memoryLimit: memoryLimit ? parseInt(memoryLimit) : undefined,
      cpuLimit: cpuLimit ? parseFloat(cpuLimit) : undefined,
    });
    res.json(deployment);
  },

  async upload(req: Request, res: Response) {
    const { envVars, memoryLimit, cpuLimit } = req.body;
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    let parsedEnvVars;
    if (envVars) {
      try {
        parsedEnvVars = JSON.parse(envVars);
      } catch (e) {
        parsedEnvVars = dotenv.parse(envVars);
      }
    }

    const deployment = await deploymentService.createDeployment({
      filePath: req.file.path,
      envVars: parsedEnvVars,
      isUpload: true,
      memoryLimit: memoryLimit ? parseInt(memoryLimit) : undefined,
      cpuLimit: cpuLimit ? parseFloat(cpuLimit) : undefined,
    });
    res.json(deployment);
  },

  async retry(req: Request, res: Response) {
    const id = req.params.id as string;
    const clean = req.query.clean === "true";
    try {
      const deployment = await deploymentService.retryDeployment(id, clean);
      res.json(deployment);
    } catch (error: any) {
      res.status(404).json({ error: error.message });
    }
  },

  async cancel(req: Request, res: Response) {
    const id = req.params.id as string;
    try {
      await deploymentService.cancelDeployment(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(404).json({ error: error.message });
    }
  },

  async streamLogs(req: Request, res: Response) {
    const id = req.params.id as string;
    const deployment = await deploymentService.getDeployment(id);

    if (!deployment) return res.status(404).end();

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    res.write(`data: ${JSON.stringify({ log: deployment.logs })}\n\n`);

    const logHandler = (data: any) =>
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    deploymentEvents.on(`logs:${id}`, logHandler);

    req.on("close", () => {
      deploymentEvents.off(`logs:${id}`, logHandler);
    });
  },

  async streamRuntimeLogs(req: Request, res: Response) {
    const id = req.params.id as string;
    const deployment = await deploymentService.getDeployment(id);
    if (!deployment || deployment.status !== "RUNNING") {
      return res.status(404).json({ error: "Deployment not running" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const containerName = deployment.containerId || `brimble-app-${id}`;
    try {
      const logStream = await dockerService.getContainerLogs(containerName);

      logStream.on("data", (chunk) => {
        const log = chunk.toString("utf8", 8);
        res.write(`data: ${JSON.stringify({ log })}\n\n`);
      });

      req.on("close", () => {
        if ("destroy" in logStream) {
          (logStream as any).destroy();
        }
      });
    } catch (error) {
      res.write(
        `data: ${JSON.stringify({ log: "Error fetching runtime logs" })}\n\n`,
      );
      res.end();
    }
  },

  async streamStats(req: Request, res: Response) {
    const id = req.params.id as string;
    const deployment = await deploymentService.getDeployment(id);
    if (!deployment || deployment.status !== "RUNNING") {
      return res.status(404).json({ error: "Deployment not running" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const containerName = deployment.containerId || `brimble-app-${id}`;
    try {
      const statsStream = await dockerService.getContainerStats(containerName);
      if (!statsStream) throw new Error("Could not get stats stream");

      statsStream.on("data", (chunk: Buffer) => {
        try {
          const stats = JSON.parse(chunk.toString());
          res.write(`data: ${JSON.stringify(stats)}\n\n`);
        } catch (e) {}
      });

      req.on("close", () => {
        if ("destroy" in statsStream) {
          (statsStream as any).destroy();
        }
      });
    } catch (error) {
      res.end();
    }
  },
};
