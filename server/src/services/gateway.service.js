import { randomUUID } from "node:crypto";
import { detectPersonalData } from "./detection.service.js";
import { applyPolicy, getPolicy } from "./policy.service.js";
import { maskText, restoreText } from "./masking.service.js";
import { completePrompt } from "./llm.service.js";
import { recordRequest } from "./requestLog.service.js";
import { AppError } from "../utils/AppError.js";

export async function processPrompt({ prompt, userId, apiKeyId, includeMaskedPrompt = false }) {
  const requestId = randomUUID();
  const startedAt = Date.now();
  let status = "error";
  let provider = "unknown";
  let outputLength = 0;
  let decision;
  let detections = [];

  try {
    const findings = await detectPersonalData(prompt);
    const rules = await getPolicy(userId);
    const outcome = applyPolicy(findings, rules);
    decision = outcome.decision;
    detections = outcome.detections;

    // A blocked prompt is rejected here, before anything is masked or sent to the LLM.
    if (outcome.decision === "blocked") {
      status = "blocked";
      throw new AppError(403, `Prompt blocked by policy: contains ${outcome.blockedTypes.join(", ")}`, {
        details: { decision, detections }
      });
    }

    const { maskedText, replacements } = maskText(prompt, outcome.toMask);
    const completion = await completePrompt(maskedText);
    provider = completion.provider;
    const restoredText = restoreText(completion.text, replacements);
    outputLength = restoredText.length;
    status = "success";
    const result = { requestId, response: restoredText, provider, decision, detections };
    if (includeMaskedPrompt) {
      result.maskedPrompt = maskedText;
    }
    return result;
  } catch (error) {
    if (error && typeof error === "object" && !error.requestId) {
      error.requestId = requestId;
    }
    throw error;
  } finally {
    // A failed log write must never replace the request's real result or error.
    // Only types, counts and the decision are logged, never values or prompt text.
    try {
      await recordRequest({
        requestId,
        userId,
        apiKeyId,
        provider,
        inputLength: prompt.length,
        outputLength,
        status,
        decision,
        detections,
        durationMs: Date.now() - startedAt
      });
    } catch (logError) {
      console.error("[promptgate] request log write failed", {
        requestId,
        name: logError?.name,
        code: logError?.code,
        message: logError?.message
      });
    }
  }
}
