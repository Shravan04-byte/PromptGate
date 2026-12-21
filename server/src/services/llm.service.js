import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export async function completePrompt(prompt) {
  if (env.LLM_MODE === "mock") {
    return { text: `Mock response: ${prompt}`, provider: "mock" };
  }

  const response = await fetch(`${env.LLM_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.LLM_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.LLM_MODEL,
      messages: [{ role: "user", content: prompt }]
    })
  });

  if (!response.ok) {
    throw new AppError(502, "The configured LLM provider could not complete the request");
  }
  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== "string") {
    throw new AppError(502, "The configured LLM provider returned an invalid response");
  }
  return { text, provider: "openai" };
}
