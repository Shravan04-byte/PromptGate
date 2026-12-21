import test, { afterEach, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";

Object.assign(process.env, {
  ENV_FILE: "test/does-not-exist.env",
  MONGODB_URI: "mongodb://127.0.0.1:27017/promptgate-test",
  JWT_SECRET: "test-jwt-secret-that-is-at-least-32-chars",
  API_KEY_PEPPER: "test-pepper-that-is-also-at-least-32-chars",
  LLM_MODE: "openai",
  LLM_API_KEY: "test-llm-key"
});

const { processPrompt } = await import("../src/services/gateway.service.js");
const { RequestLog } = await import("../src/models/RequestLog.js");
const { errorHandler } = await import("../src/middleware/errorHandler.js");
const { Policy } = await import("../src/models/Policy.js");

const PROMPT = "secret prompt text for alex@example.com";
const ids = { userId: "64b000000000000000000001", apiKeyId: "64b000000000000000000002" };

function captureConsoleError() {
  const errorMock = mock.method(console, "error", () => {});
  return () => JSON.stringify(errorMock.mock.calls.map((call) => call.arguments));
}

// Stored rules for the caller; null means the user never saved a policy (defaults apply).
let storedRules = null;
function usePolicy(rules) {
  storedRules = rules;
}

beforeEach(() => {
  storedRules = null;
  mock.method(Policy, "findOne", () => ({
    lean: async () => (storedRules ? { rules: storedRules } : null)
  }));
});

afterEach(() => mock.restoreAll());

test("a failed log write does not replace a successful result", async () => {
  mock.method(RequestLog, "create", async () => {
    throw new Error("database unavailable");
  });
  mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: "done" } }] }), { status: 200 })
  );
  const logged = captureConsoleError();

  const result = await processPrompt({ prompt: PROMPT, ...ids });
  assert.equal(result.response, "done");
  assert.match(logged(), /request log write failed/);
  assert.match(logged(), new RegExp(result.requestId));
  assert.ok(!logged().includes(PROMPT));
});

test("a failed log write does not replace the pipeline's own error, which carries the requestId", async () => {
  mock.method(RequestLog, "create", async () => {
    throw new Error("database unavailable");
  });
  mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed");
  });
  captureConsoleError();

  await assert.rejects(processPrompt({ prompt: PROMPT, ...ids }), (error) => {
    assert.equal(error.statusCode, 502);
    assert.match(error.requestId, /^[0-9a-f-]{36}$/);
    return true;
  });
});

function fakeRes() {
  return {
    statusCode: 0,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("errorHandler returns the requestId and logs without the prompt", async () => {
  mock.method(RequestLog, "create", async () => ({}));
  mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed");
  });
  const logged = captureConsoleError();

  const error = await processPrompt({ prompt: PROMPT, ...ids }).catch((caught) => caught);
  const res = fakeRes();
  errorHandler(error, { method: "POST", path: "/gateway/prompt", body: { prompt: PROMPT } }, res, () => {});

  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, {
    error: "The configured LLM provider could not be reached",
    requestId: error.requestId
  });
  assert.match(logged(), /request failed/);
  assert.match(logged(), new RegExp(error.requestId));
  assert.ok(!logged().includes(PROMPT));
});

test("errorHandler hides unexpected error messages from the client and omits requestId when absent", () => {
  const logged = captureConsoleError();
  const res = fakeRes();
  errorHandler(new Error("boom"), { method: "GET", path: "/x", body: { prompt: PROMPT } }, res, () => {});

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: "An unexpected server error occurred" });
  assert.match(logged(), /boom/);
  assert.ok(!logged().includes(PROMPT));
});
