import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { authenticateApiKey } from "../services/apiKey.service.js";
import { AppError } from "../utils/AppError.js";

function bearerToken(req) {
  const header = req.get("authorization");
  if (!header || !header.startsWith("Bearer ")) {
    throw new AppError(401, "Authentication required");
  }
  return header.slice(7).trim();
}

export function requireJwt(req, _res, next) {
  try {
    const payload = jwt.verify(bearerToken(req), env.JWT_SECRET);
    if (typeof payload === "string" || typeof payload.sub !== "string") {
      throw new AppError(401, "Invalid access token");
    }
    req.auth = { userId: payload.sub };
    return next();
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }
    return next(new AppError(401, "Invalid or expired access token"));
  }
}

export async function requireApiKey(req, _res, next) {
  try {
    const identity = await authenticateApiKey(bearerToken(req));
    req.auth = identity;
    return next();
  } catch (error) {
    return next(error);
  }
}
