import { Router } from "express";
import * as controller from "../controllers/policy.controller.js";
import { requireJwt } from "../middleware/authenticate.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { updatePolicySchema } from "../validators/policy.validator.js";

const router = Router();
router.use(requireJwt);
router.get("/", asyncHandler(controller.getPolicyController));
router.put("/", validate(updatePolicySchema), asyncHandler(controller.updatePolicyController));

export default router;
