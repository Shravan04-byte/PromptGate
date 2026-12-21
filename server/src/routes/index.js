import { Router } from "express";
import authRoutes from "./auth.routes.js";
import apiKeyRoutes from "./apiKey.routes.js";
import gatewayRoutes from "./gateway.routes.js";
import policyRoutes from "./policy.routes.js";

const router = Router();
router.get("/health", (_req, res) => res.json({ status: "ok" }));
router.use("/auth", authRoutes);
router.use("/api-keys", apiKeyRoutes);
router.use("/gateway", gatewayRoutes);
router.use("/policy", policyRoutes);

export default router;
