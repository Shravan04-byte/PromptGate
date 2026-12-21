const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

async function readJson(response) {
  try {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function statusMessage(status) {
  if (status === 429) {
    return "Too many requests. Wait a minute and try again.";
  }
  if (status >= 500) {
    return `The server had a problem (HTTP ${status}). Try again shortly.`;
  }
  return `Request failed (HTTP ${status}).`;
}

export async function apiRequest(path, { token, ...options } = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new Error("Could not reach the PromptGate server. Check your connection and that the server is running.");
  }
  if (response.status === 204) {
    return null;
  }

  const payload = await readJson(response);
  if (!response.ok) {
    const requestId = typeof payload?.requestId === "string" ? payload.requestId : undefined;
    const message = typeof payload?.error === "string" ? payload.error : statusMessage(response.status);
    const error = new Error(requestId ? `${message} (request ID: ${requestId})` : message);
    error.status = response.status;
    error.requestId = requestId;
    error.payload = payload;
    throw error;
  }
  if (payload === null) {
    throw new Error("The server sent an unexpected response.");
  }
  return payload;
}
