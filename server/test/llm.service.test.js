import test, { afterEach, mock } from "node:test";
import assert from "node:assert/strict";

Object.assign(process.env, {
  ENV_FILE: "test/does-not-exist.env",
  MONGODB_URI: "mongodb://127.0.0.1:27017/promptgate-test",
  JWT_SECRET: "test-jwt-secret-that-is-at-least-32-chars",
  API_KEY_PEPPER: "test-pepper-that-is-also-at-least-32-chars",
  LLM_MODE: "openai",
  LLM_API_KEY: "test-llm-key"
});

const { completePrompt } = await import("../src/services/llm.service.js");

afterEach(() => {
  mock.restoreAll();
  mock.timers.reset();
});

test("returns the completion text and passes an abort signal to fetch", async () => {
  const fetchMock = mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: "hello" } }] }), { status: 200 })
  );
  assert.deepEqual(await completePrompt("hi"), { text: "hello", provider: "openai" });
  assert.ok(fetchMock.mock.calls[0].arguments[1].signal instanceof AbortSignal);
});

test("turns a network failure into a 502", async () => {
  mock.method(globalThis, "fetch", async () => {
    throw new TypeError("fetch failed");
  });
  await assert.rejects(completePrompt("hi"), (error) => {
    assert.equal(error.statusCode, 502);
    assert.equal(error.message, "The configured LLM provider could not be reached");
    assert.equal(error.cause.name, "TypeError");
    return true;
  });
});

test("turns an invalid JSON body into a 502", async () => {
  mock.method(globalThis, "fetch", async () => new Response("<html>bad gateway</html>", { status: 200 }));
  await assert.rejects(completePrompt("hi"), (error) => {
    assert.equal(error.statusCode, 502);
    assert.equal(error.message, "The configured LLM provider returned an invalid response");
    return true;
  });
});

test("aborts after 30 seconds and reports a 504", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  mock.method(globalThis, "fetch", (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })
  );

  const pending = completePrompt("hi");
  mock.timers.tick(29_999);
  mock.timers.tick(1);
  await assert.rejects(pending, (error) => {
    assert.equal(error.statusCode, 504);
    assert.match(error.message, /did not respond within 30 seconds/);
    assert.equal(error.cause.name, "AbortError");
    return true;
  });
});
