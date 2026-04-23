import cors from "cors";
import express from "express";
import { deploymentService } from "./services/deployment.service";
import deploymentRoutes from "./routes/deployment.routes";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/deployments", deploymentRoutes);

// Server Start
const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`API running on port ${PORT}`);

  // Sync routes with Caddy on startup
  try {
    await deploymentService.syncRunningDeployments();
  } catch (error) {
    console.error("Failed to sync routes on startup:", error);
  }
});
