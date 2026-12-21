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
const { DEFAULT_RULES, Policy } = await import("../src/models/Policy.js");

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

// --- Policy: allow, mask and block (all sample data is made up) ---

const EMAIL = "alex@example.com";
const AADHAAR = "2341 2341 2346";

// Echoes the user message back, so restoreText is exercised, and records what the LLM received.
function mockLlm() {
  const fetchMock = mock.method(globalThis, "fetch", async (_url, init) => {
    const sent = JSON.parse(init.body).messages[0].content;
    return new Response(JSON.stringify({ choices: [{ message: { content: `Echo: ${sent}` } }] }), { status: 200 });
  });
  return {
    calls: () => fetchMock.mock.callCount(),
    sentPrompt: () => JSON.parse(fetchMock.mock.calls[0].arguments[1].body).messages[0].content
  };
}

function mockLog() {
  const create = mock.method(RequestLog, "create", async () => ({}));
  return () => create.mock.calls[0].arguments[0];
}

test("block: a prompt with a blocked type is rejected with 403 and never reaches the LLM", async () => {
  const llm = mockLlm();
  const loggedRecord = mockLog();
  const prompt = `Verify Aadhaar ${AADHAAR} please`;

  const error = await processPrompt({ prompt, ...ids, includeMaskedPrompt: true }).catch((caught) => caught);
  assert.equal(error.statusCode, 403);
  assert.match(error.message, /blocked by policy: contains aadhaar/);
  assert.deepEqual(error.details, {
    decision: "blocked",
    detections: [{ type: "aadhaar", count: 1, action: "block" }]
  });
  assert.equal(llm.calls(), 0, "the LLM must not be called for a blocked prompt");

  const record = loggedRecord();
  assert.equal(record.status, "blocked");
  assert.equal(record.decision, "blocked");
  assert.deepEqual(record.detections, [{ type: "aadhaar", count: 1, action: "block" }]);
  assert.ok(!JSON.stringify(record).includes("2341"));
  assert.ok(!JSON.stringify(record).includes("Verify"));
});

test("block: any blocked type blocks the prompt even when other types are masked", async () => {
  const llm = mockLlm();
  mockLog();
  usePolicy({ ...DEFAULT_RULES, aadhaar: "mask", email: "block" });

  const error = await processPrompt({ prompt: `Mail ${EMAIL}, Aadhaar ${AADHAAR}`, ...ids }).catch((caught) => caught);
  assert.equal(error.statusCode, 403);
  assert.deepEqual(error.details.detections, [
    { type: "aadhaar", count: 1, action: "mask" },
    { type: "email", count: 1, action: "block" }
  ]);
  assert.equal(llm.calls(), 0);
});

test("block: an Aadhaar number directly followed by another number is still blocked", async () => {
  const llm = mockLlm();
  mockLog();

  const error = await processPrompt({ prompt: `Aadhaar ${AADHAAR} 9876543210`, ...ids }).catch((caught) => caught);
  assert.equal(error.statusCode, 403);
  assert.deepEqual(error.details.detections, [
    { type: "aadhaar", count: 1, action: "block" },
    { type: "mobile", count: 1, action: "mask" }
  ]);
  assert.equal(llm.calls(), 0);
});

test("mask: the LLM receives a placeholder, the reply is restored, maskedPrompt only on request", async () => {
  const llm = mockLlm();
  mockLog();

  const result = await processPrompt({ prompt: PROMPT, ...ids, includeMaskedPrompt: true });
  assert.ok(llm.sentPrompt().includes("__PG_MASK_"));
  assert.ok(!llm.sentPrompt().includes(EMAIL));
  assert.equal(result.response, `Echo: ${PROMPT}`);
  assert.equal(result.decision, "masked");
  assert.deepEqual(result.detections, [{ type: "email", count: 1, action: "mask" }]);
  assert.equal(result.maskedPrompt, "secret prompt text for __PG_MASK_0__");

  const withoutFlag = await processPrompt({ prompt: PROMPT, ...ids });
  assert.equal("maskedPrompt" in withoutFlag, false);
});

test("allow: an allowed type reaches the LLM unchanged", async () => {
  const llm = mockLlm();
  mockLog();
  usePolicy({ ...DEFAULT_RULES, email: "allow" });

  const result = await processPrompt({ prompt: PROMPT, ...ids, includeMaskedPrompt: true });
  assert.equal(llm.sentPrompt(), PROMPT);
  assert.equal(result.decision, "allowed");
  assert.deepEqual(result.detections, [{ type: "email", count: 1, action: "allow" }]);
  assert.equal(result.maskedPrompt, PROMPT);
});

test("request log holds only metadata, types, counts and the decision", async () => {
  mockLlm();
  const loggedRecord = mockLog();

  await processPrompt({ prompt: PROMPT, ...ids });
  const record = loggedRecord();
  assert.deepEqual(Object.keys(record).sort(), [
    "apiKeyId",
    "decision",
    "detections",
    "durationMs",
    "inputLength",
    "outputLength",
    "provider",
    "requestId",
    "status",
    "userId"
  ]);
  assert.equal(record.decision, "masked");
  assert.deepEqual(record.detections, [{ type: "email", count: 1, action: "mask" }]);
  const serialised = JSON.stringify(record);
  assert.ok(!serialised.includes(EMAIL));
  assert.ok(!serialised.includes("secret prompt"));
});

test("errorHandler returns the block decision and detected types with the 403", async () => {
  mockLlm();
  mockLog();
  const logged = captureConsoleError();

  const error = await processPrompt({ prompt: `Aadhaar ${AADHAAR}`, ...ids }).catch((caught) => caught);
  const res = fakeRes();
  errorHandler(error, { method: "POST", path: "/gateway/prompt", body: {} }, res, () => {});

  assert.equal(res.statusCode, 403);
  assert.deepEqual(res.body, {
    decision: "blocked",
    detections: [{ type: "aadhaar", count: 1, action: "block" }],
    error: "Prompt blocked by policy: contains aadhaar",
    requestId: error.requestId
  });
  assert.equal(logged(), "[]", "4xx responses are not logged");
});

test("the app, including the /api/policy routes, loads", async () => {
  const { default: app } = await import("../src/app.js");
  assert.equal(typeof app, "function");
});
