import { randomUUID } from "node:crypto";
import { detectPersonalData } from "./detection.service.js";
import { applyPolicy } from "./policy.service.js";
import { maskText, restoreText } from "./masking.service.js";
import { completePrompt } from "./llm.service.js";
import { recordRequest } from "./requestLog.service.js";

export async function processPrompt({ prompt, userId, apiKeyId }) {
  const requestId = randomUUID();
  const startedAt = Date.now();
  let status = "error";
  let provider = "unknown";
  let outputLength = 0;

  try {
    const detections = await detectPersonalData(prompt);
    const approvedFindings = await applyPolicy(detections);
    const { maskedText, replacements } = maskText(prompt, approvedFindings);
    const completion = await completePrompt(maskedText);
    provider = completion.provider;
    const restoredText = restoreText(completion.text, replacements);
    outputLength = restoredText.length;
    status = "success";
    return { requestId, response: restoredText, provider };
  } finally {
    await recordRequest({
      requestId,
      userId,
      apiKeyId,
      provider,
      inputLength: prompt.length,
      outputLength,
      status,
      durationMs: Date.now() - startedAt
    });
  }
}
