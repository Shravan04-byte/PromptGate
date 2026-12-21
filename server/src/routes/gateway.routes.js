import { Router } from "express";
import { promptController } from "../controllers/gateway.controller.js";
import { requireApiKey } from "../middleware/authenticate.js";
import { validate } from "../middleware/validate.js";
import { promptSchema } from "../validators/gateway.validator.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.post("/prompt", requireApiKey, validate(promptSchema), asyncHandler(promptController));

export default router;
