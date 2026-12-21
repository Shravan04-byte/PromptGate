import { z } from "zod";

export const promptSchema = z.object({
  prompt: z.string().trim().min(1).max(20000)
});
