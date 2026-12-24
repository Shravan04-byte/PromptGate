import { createHash, randomBytes } from "node:crypto";
import { ApiKey } from "../models/ApiKey.js";
import { AppError } from "../utils/AppError.js";
import { env } from "../config/env.js";

function hashKey(key) {
  return createHash("sha256").update(`${env.API_KEY_PEPPER}:${key}`).digest("hex");
}

export async function createApiKey(userId, name) {
  const secret = `pg_${randomBytes(32).toString("base64url")}`;
  const key = await ApiKey.create({
    userId,
    name,
    keyHash: hashKey(secret),
    prefix: secret.slice(0, 11)
  });
  return { id: key.id, name: key.name, prefix: key.prefix, createdAt: key.createdAt, secret };
}

export async function listApiKeys(userId) {
  return ApiKey.find({ userId, revokedAt: null })
    .select("name prefix lastUsedAt createdAt")
    .sort({ createdAt: -1 })
    .lean();
}

export async function revokeApiKey(userId, keyId) {
  const key = await ApiKey.findOneAndUpdate(
    { _id: keyId, userId, revokedAt: null },
    { revokedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!key) {
    throw new AppError(404, "API key not found");
  }
}

export async function authenticateApiKey(secret) {
  const key = await ApiKey.findOne({ keyHash: hashKey(secret), revokedAt: null }).select("+keyHash");
  if (!key) {
    throw new AppError(401, "Invalid API key");
  }

  key.lastUsedAt = new Date();
  await key.save();
  return { userId: key.userId.toString(), apiKeyId: key.id };
}
