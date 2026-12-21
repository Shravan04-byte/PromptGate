import { Router } from "express";
import * as controller from "../controllers/apiKey.controller.js";
import { requireJwt } from "../middleware/authenticate.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { apiKeyIdSchema, createApiKeySchema } from "../validators/apiKey.validator.js";

const router = Router();
router.use(requireJwt);
router.get("/", asyncHandler(controller.listApiKeysController));
router.post("/", validate(createApiKeySchema), asyncHandler(controller.createApiKeyController));
router.delete("/:keyId", validate(apiKeyIdSchema, "params"), asyncHandler(controller.revokeApiKeyController));

export default router;
