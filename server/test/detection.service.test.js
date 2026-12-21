// All sample values below are made up. 2341 2341 2346 is a widely used dummy Aadhaar number.
import test from "node:test";
import assert from "node:assert/strict";
import { detectPersonalData, isValidVerhoeff } from "../src/services/detection.service.js";
import { maskText, restoreText } from "../src/services/masking.service.js";

async function found(text) {
  const findings = await detectPersonalData(text);
  return findings.map((finding) => ({ type: finding.type, value: text.slice(finding.start, finding.end) }));
}

async function assertFinds(text, type, value) {
  assert.deepEqual(await found(text), [{ type, value }], `expected ${type} "${value}" in "${text}"`);
}

async function assertNothing(text) {
  assert.deepEqual(await found(text), [], `expected no findings in "${text}"`);
}

test("Verhoeff: published example and Aadhaar-length values", () => {
  assert.equal(isValidVerhoeff("2363"), true);
  assert.equal(isValidVerhoeff("2364"), false);
  assert.equal(isValidVerhoeff("234123412346"), true);
  assert.equal(isValidVerhoeff("234123412345"), false);
  assert.equal(isValidVerhoeff("034123412341"), true);
  assert.equal(isValidVerhoeff("134123412342"), true);
  assert.equal(isValidVerhoeff(""), false);
  assert.equal(isValidVerhoeff("12a4"), false);
});

test("Aadhaar: detected with spaces, hyphens or no separator, with exact offsets", async () => {
  assert.deepEqual(await detectPersonalData("ID 2341 2341 2346 ok"), [{ start: 3, end: 17, type: "aadhaar" }]);
  await assertFinds("Aadhaar: 2341-2341-2346.", "aadhaar", "2341-2341-2346");
  await assertFinds("aadhaar 234123412346", "aadhaar", "234123412346");
});

test("Aadhaar: invalid checksums are not detected", async () => {
  await assertNothing("Aadhaar 2341 2341 2345");
  await assertNothing("Aadhaar 2341-2341-2340");
  await assertNothing("Aadhaar 234123412347");
});

test("Aadhaar: valid checksum but starting with 0 or 1 is not detected", async () => {
  await assertNothing("Aadhaar 034123412341");
  await assertNothing("Aadhaar 0341 2341 2341");
  await assertNothing("Aadhaar 134123412342");
  await assertNothing("Aadhaar 1341-2341-2342");
});

test("Aadhaar: mixed separators and longer digit strings are not detected", async () => {
  await assertNothing("Aadhaar 2341 2341-2346");
  await assertNothing("card 2341 2341 2346 7788");
  await assertNothing("ref 92341234123461");
  await assertNothing("code A234123412346");
  await assertNothing("ref 7788 2341 2341 2346");
});

test("separate numbers next to each other are all detected", async () => {
  assert.deepEqual(await found("Aadhaar 2341 2341 2346 9876543210"), [
    { type: "aadhaar", value: "2341 2341 2346" },
    { type: "mobile", value: "9876543210" }
  ]);
  assert.deepEqual(await found("9876543210 9123456780"), [
    { type: "mobile", value: "9876543210" },
    { type: "mobile", value: "9123456780" }
  ]);
  assert.deepEqual(await found("9876543210-9876543211"), [
    { type: "mobile", value: "9876543210" },
    { type: "mobile", value: "9876543211" }
  ]);
  await assertFinds("DOB 1990 9876543210", "mobile", "9876543210");
  await assertFinds("2341 2341 2346 98765", "aadhaar", "2341 2341 2346");
});

test("mobile: +91 and 0 prefixes are optional and included in the span", async () => {
  await assertFinds("call +91 98765 43210 now", "mobile", "+91 98765 43210");
  await assertFinds("call +91-9876543210", "mobile", "+91-9876543210");
  await assertFinds("call +919876543210", "mobile", "+919876543210");
  await assertFinds("call 09876543210", "mobile", "09876543210");
  await assertFinds("call 98765 43210", "mobile", "98765 43210");
  await assertFinds("call 9876543210.", "mobile", "9876543210");
});

test("mobile: wrong leading digit and longer digit strings are not detected", async () => {
  await assertNothing("call 5876543210");
  await assertNothing("order 98765432101");
  await assertNothing("ref 1234567890123");
  await assertNothing("ref 98765 43210 77");
  await assertNothing("+1 9876543210");
});

test("PAN: detected in any case, with a valid holder-type letter, on word boundaries", async () => {
  await assertFinds("PAN ABCPE1234F", "pan", "ABCPE1234F");
  await assertFinds("pan abcpe1234f", "pan", "abcpe1234f");
  await assertNothing("PAN ABCXE1234F");
  await assertNothing("PAN XABCPE1234F");
});

test("IFSC: detected in any case; fifth character must be 0", async () => {
  await assertFinds("IFSC SBIN0001234", "ifsc", "SBIN0001234");
  await assertFinds("ifsc hdfc0abc123", "ifsc", "hdfc0abc123");
  await assertNothing("IFSC SBIN1001234");
});

test("UPI: detected, without a trailing full stop", async () => {
  await assertFinds("pay 9876543210@ybl", "upi", "9876543210@ybl");
  await assertFinds("pay asha.k@okaxis today", "upi", "asha.k@okaxis");
  await assertFinds("pay asha@ybl.", "upi", "asha@ybl");
});

test("email: never classified as a UPI ID", async () => {
  await assertFinds("mail asha.k@example.com", "email", "asha.k@example.com");
  await assertFinds("mail asha@ybl.co.in", "email", "asha@ybl.co.in");
  await assertFinds("mail x@okaxis.com", "email", "x@okaxis.com");
  await assertFinds("mail user9876543210@example.com", "email", "user9876543210@example.com");
});

test("overlaps: the longest match wins and spans never overlap", async () => {
  await assertFinds("9876543210@ybl", "upi", "9876543210@ybl");
  await assertFinds("abcpe1234f@example.com", "email", "abcpe1234f@example.com");
  const findings = await detectPersonalData("a 9876543210@ybl b abcpe1234f@example.com c 2341 2341 2346");
  for (let index = 1; index < findings.length; index += 1) {
    assert.ok(findings[index - 1].end <= findings[index].start);
  }
  assert.deepEqual(findings.map((finding) => finding.type), ["upi", "email", "aadhaar"]);
});

test("round trip: findings mask and restore a mixed prompt with UTF-16 offsets", async () => {
  const values = ["asha.k@example.com", "ABCPE1234F", "2341 2341 2346", "+91 98765 43210", "asha@ybl", "SBIN0001234"];
  const prompt =
    `😀 Mail ${values[0]}, PAN ${values[1]}, Aadhaar ${values[2]}, call ${values[3]}, ` +
    `pay ${values[4]} via ${values[5]}.`;

  const findings = await detectPersonalData(prompt);
  assert.deepEqual(
    findings.map((finding) => prompt.slice(finding.start, finding.end)),
    values
  );

  const { maskedText, replacements } = maskText(prompt, findings);
  for (const value of values) {
    assert.ok(!maskedText.includes(value), `masked text still contains ${value}`);
  }
  assert.ok(maskedText.startsWith("😀 Mail __PG_MASK_"));
  assert.equal(restoreText(maskedText, replacements), prompt);
});

test("text without personal data yields no findings", async () => {
  await assertNothing("");
  await assertNothing("Summarise the quarterly report in three bullet points.");
  await assertNothing("Version 2.4.1 shipped on 2026-12-21 with 1500 fixes.");
});

test("adversarial 20,000-character inputs finish quickly", async () => {
  const inputs = ["a".repeat(20000), "a@".repeat(10000), "9 ".repeat(10000), "a.".repeat(10000), `${"a".repeat(19990)}@b.`];
  for (const input of inputs) {
    const startedAt = performance.now();
    await detectPersonalData(input);
    const elapsed = performance.now() - startedAt;
    assert.ok(elapsed < 1000, `took ${elapsed.toFixed(0)}ms`);
  }
});
