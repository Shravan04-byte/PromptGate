import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const LLM_TIMEOUT_MS = 30_000;

function upstreamFailure(error, signal, message) {
  if (signal.aborted) {
    return new AppError(504, `The configured LLM provider did not respond within ${LLM_TIMEOUT_MS / 1000} seconds`, { cause: error });
  }
  return new AppError(502, message, { cause: error });
}

export async function completePrompt(prompt) {
  if (env.LLM_MODE === "mock") {
    return { text: `Mock response: ${prompt}`, provider: "mock" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  try {
    let response;
    try {
      response = await fetch(`${env.LLM_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.LLM_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.LLM_MODEL,
          messages: [{ role: "user", content: prompt }]
        }),
        signal: controller.signal
      });
    } catch (error) {
      throw upstreamFailure(error, controller.signal, "The configured LLM provider could not be reached");
    }

    if (!response.ok) {
      throw new AppError(502, "The configured LLM provider could not complete the request");
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      throw upstreamFailure(error, controller.signal, "The configured LLM provider returned an invalid response");
    }
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string") {
      throw new AppError(502, "The configured LLM provider returned an invalid response");
    }
    return { text, provider: "openai" };
  } finally {
    clearTimeout(timer);
  }
}
