import test from "node:test";
import assert from "node:assert/strict";
import { maskText, restoreText } from "../src/services/masking.service.js";

test("masks detected spans and restores them in generated text", () => {
  const source = "Email alex@example.com, account 12345";
  const findings = [
    { start: source.indexOf("alex"), end: source.indexOf("alex") + "alex@example.com".length, type: "email" },
    { start: source.indexOf("12345"), end: source.indexOf("12345") + "12345".length, type: "account" }
  ];

  const masked = maskText(source, findings);
  assert.equal(masked.maskedText, "Email __PG_MASK_0__, account __PG_MASK_1__");
  assert.equal(
    restoreText(`Forward to ${masked.maskedText}`, masked.replacements),
    "Forward to Email alex@example.com, account 12345"
  );
});

test("rejects overlapping or out-of-range detector spans", () => {
  assert.throws(
    () => maskText("abcdef", [
      { start: 1, end: 4, type: "first" },
      { start: 3, end: 5, type: "second" }
    ]),
    /invalid detection spans/
  );
  assert.throws(
    () => maskText("abc", [{ start: 0, end: 4, type: "invalid" }]),
    /invalid detection spans/
  );
});

test("does not collide with placeholder-looking prompt text", () => {
  const source = "__PG_MASK_0__ alex@example.com";
  const start = source.indexOf("alex");
  const masked = maskText(source, [{ start, end: start + "alex@example.com".length, type: "email" }]);
  assert.equal(masked.maskedText, "__PG_MASK_0__ __PG_MASK_1__");
  assert.equal(restoreText(masked.maskedText, masked.replacements), source);
});
