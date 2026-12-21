import { AppError } from "../utils/AppError.js";

export function validate(schema, source = "body") {
  return function validateRequest(req, _res, next) {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(new AppError(400, "Invalid request data"));
    }
    req[source] = result.data;
    return next();
  };
}
