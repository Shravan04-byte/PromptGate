import { RequestLog } from "../models/RequestLog.js";

export async function recordRequest(metadata) {
  // Persist metadata only; request and response text are deliberately excluded.
  await RequestLog.create(metadata);
}
