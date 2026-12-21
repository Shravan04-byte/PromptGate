import { ZodError } from "zod";
import { env } from "../config/env.js";

export function notFoundHandler(_req, _res, next) {
  const error = new Error("Route not found");
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _req, res, _next) {
  const statusCode = error instanceof ZodError ? 400 : error.statusCode || 500;
  const message =
    statusCode >= 500 && !error.isOperational
      ? "An unexpected server error occurred"
      : error.message;
  if (env.NODE_ENV !== "production" && statusCode >= 500 && !error.isOperational) {
    res.status(statusCode).json({ error: message });
    return;
  }
  res.status(statusCode).json({ error: message });
}
