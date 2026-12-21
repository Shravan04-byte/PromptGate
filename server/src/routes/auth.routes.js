import { Router } from "express";
import { loginController } from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.js";
import { loginSchema } from "../validators/auth.validator.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.post("/login", validate(loginSchema), asyncHandler(loginController));

export default router;
