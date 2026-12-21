import { z } from "zod";

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80)
});

export const apiKeyIdSchema = z.object({
  keyId: z.string().regex(/^[a-f\d]{24}$/i)
});
