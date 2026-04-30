import { Router } from "express";
import multer from "multer";
import { DeploymentController } from "../controllers/deployment.controller";

const router = Router();
const upload = multer({ dest: "uploads/" });

router.get("/", DeploymentController.getAll);
router.post("/", DeploymentController.create);
router.post("/upload", upload.single("file"), DeploymentController.upload);
router.post("/:id/retry", DeploymentController.retry);
router.post("/:id/cancel", DeploymentController.cancel);
router.get("/:id/logs", DeploymentController.streamLogs);
router.get("/:id/runtime-logs", DeploymentController.streamRuntimeLogs);
router.get("/:id/stats", DeploymentController.streamStats);

export default router;
