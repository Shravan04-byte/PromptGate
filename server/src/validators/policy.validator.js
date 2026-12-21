import { z } from "zod";
import { ACTIONS, DATA_TYPES } from "../models/Policy.js";

const action = z.enum(ACTIONS);

// Full replacement: every data type is required; unknown types or keys are rejected.
export const updatePolicySchema = z.strictObject({
  rules: z.strictObject(Object.fromEntries(DATA_TYPES.map((type) => [type, action])))
});
