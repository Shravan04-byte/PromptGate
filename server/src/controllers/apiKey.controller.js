import * as apiKeyService from "../services/apiKey.service.js";

export async function listApiKeysController(req, res) {
  res.json({ apiKeys: await apiKeyService.listApiKeys(req.auth.userId) });
}

export async function createApiKeyController(req, res) {
  res.status(201).json({ apiKey: await apiKeyService.createApiKey(req.auth.userId, req.body.name) });
}

export async function revokeApiKeyController(req, res) {
  await apiKeyService.revokeApiKey(req.auth.userId, req.params.keyId);
  res.status(204).end();
}
