import { processPrompt } from "../services/gateway.service.js";

export async function promptController(req, res) {
  res.json(await processPrompt({
    prompt: req.body.prompt,
    userId: req.auth.userId,
    apiKeyId: req.auth.apiKeyId,
    includeMaskedPrompt: req.body.includeMaskedPrompt === true
  }));
}
