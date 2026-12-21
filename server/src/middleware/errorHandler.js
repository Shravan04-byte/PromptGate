import { ZodError } from "zod";

export function notFoundHandler(_req, _res, next) {
  const error = new Error("Route not found");
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, req, res, _next) {
  const statusCode = error instanceof ZodError ? 400 : error.statusCode || 500;
  const unexpected = statusCode >= 500 && !error.isOperational;
  const message = unexpected ? "An unexpected server error occurred" : error.message;
  const requestId = typeof error.requestId === "string" ? error.requestId : undefined;

  if (statusCode >= 500) {
    // Never log req.body, the query string or headers: they carry prompt text and API keys.
    console.error("[promptgate] request failed", {
      requestId,
      method: req.method,
      path: req.path,
      statusCode,
      name: error.name,
      code: error.code,
      message: error.message,
      cause: error.cause ? { name: error.cause.name, code: error.cause.code ?? error.cause.cause?.code } : undefined,
      stack: unexpected ? error.stack : undefined
    });
  }

  const details = !unexpected && error.isOperational && error.details ? error.details : {};
  const body = { ...details, error: message };
  if (requestId) {
    body.requestId = requestId;
  }
  res.status(statusCode).json(body);
}
