import test, { afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { ACTIONS, DATA_TYPES, DEFAULT_RULES, Policy } from "../src/models/Policy.js";
import { applyPolicy, getPolicy, updatePolicy } from "../src/services/policy.service.js";
import { updatePolicySchema } from "../src/validators/policy.validator.js";
import { validate } from "../src/middleware/validate.js";

const finding = (type, start) => ({ type, start, end: start + 1 });
const rulesWith = (overrides) => ({ ...DEFAULT_RULES, ...overrides });

afterEach(() => mock.restoreAll());

test("defaults cover every data type: block Aadhaar, mask the rest", () => {
  assert.deepEqual(Object.keys(DEFAULT_RULES).sort(), [...DATA_TYPES].sort());
  assert.equal(DEFAULT_RULES.aadhaar, "block");
  for (const type of DATA_TYPES.filter((type) => type !== "aadhaar")) {
    assert.equal(DEFAULT_RULES[type], "mask");
  }
  assert.deepEqual([...ACTIONS], ["allow", "mask", "block"]);
});

test("allow: the finding is not masked and the decision is allowed", () => {
  const outcome = applyPolicy([finding("email", 0)], rulesWith({ email: "allow" }));
  assert.equal(outcome.decision, "allowed");
  assert.deepEqual(outcome.toMask, []);
  assert.deepEqual(outcome.blockedTypes, []);
  assert.deepEqual(outcome.detections, [{ type: "email", count: 1, action: "allow" }]);
});

test("mask: the finding is masked and the decision is masked", () => {
  const email = finding("email", 0);
  const outcome = applyPolicy([email], DEFAULT_RULES);
  assert.equal(outcome.decision, "masked");
  assert.deepEqual(outcome.toMask, [email]);
  assert.deepEqual(outcome.detections, [{ type: "email", count: 1, action: "mask" }]);
});

test("block: any blocked type blocks the whole prompt", () => {
  const outcome = applyPolicy([finding("email", 0), finding("aadhaar", 5)], DEFAULT_RULES);
  assert.equal(outcome.decision, "blocked");
  assert.deepEqual(outcome.blockedTypes, ["aadhaar"]);
});

test("mixed findings are counted per type with their action, sorted by type", () => {
  const rules = rulesWith({ email: "allow", aadhaar: "mask" });
  const findings = [finding("mobile", 0), finding("email", 2), finding("mobile", 4), finding("aadhaar", 6), finding("pan", 8)];
  const outcome = applyPolicy(findings, rules);
  assert.equal(outcome.decision, "masked");
  assert.deepEqual(outcome.detections, [
    { type: "aadhaar", count: 1, action: "mask" },
    { type: "email", count: 1, action: "allow" },
    { type: "mobile", count: 2, action: "mask" },
    { type: "pan", count: 1, action: "mask" }
  ]);
  assert.deepEqual(outcome.toMask.map((item) => item.type), ["mobile", "mobile", "aadhaar", "pan"]);
});

test("a type without a rule is masked (fail safe), and no findings is allowed", () => {
  const unknown = finding("passport", 0);
  const outcome = applyPolicy([unknown], { email: "allow" });
  assert.equal(outcome.decision, "masked");
  assert.deepEqual(outcome.toMask, [unknown]);
  assert.equal(applyPolicy([], DEFAULT_RULES).decision, "allowed");
});

test("getPolicy returns defaults when nothing is stored and fills missing types", async () => {
  let stored = null;
  const findOne = mock.method(Policy, "findOne", () => ({ lean: async () => stored }));
  assert.deepEqual(await getPolicy("64b000000000000000000001"), { ...DEFAULT_RULES });
  assert.deepEqual(findOne.mock.calls[0].arguments[0], { userId: "64b000000000000000000001" });

  stored = { rules: { email: "allow", aadhaar: "mask" } };
  assert.deepEqual(await getPolicy("64b000000000000000000001"), rulesWith({ email: "allow", aadhaar: "mask" }));
});

test("updatePolicy upserts the caller's full rule set", async () => {
  const rules = rulesWith({ pan: "allow" });
  const update = mock.method(Policy, "findOneAndUpdate", () => ({ lean: async () => ({ rules }) }));
  assert.deepEqual(await updatePolicy("64b000000000000000000001", rules), rules);
  const [filter, change, options] = update.mock.calls[0].arguments;
  assert.deepEqual(filter, { userId: "64b000000000000000000001" });
  assert.deepEqual(change, { rules });
  assert.equal(options.upsert, true);
  assert.equal(options.runValidators, true);
});

test("PUT /api/policy validation accepts a complete policy and rejects anything else", () => {
  assert.equal(updatePolicySchema.safeParse({ rules: { ...DEFAULT_RULES } }).success, true);

  const { email: _omitted, ...missingEmail } = DEFAULT_RULES;
  const invalid = [
    { rules: missingEmail },
    { rules: { ...DEFAULT_RULES, passport: "mask" } },
    { rules: { ...DEFAULT_RULES, pan: "redact" } },
    { rules: { ...DEFAULT_RULES }, extra: true },
    { rules: "mask" },
    {}
  ];
  for (const body of invalid) {
    assert.equal(updatePolicySchema.safeParse(body).success, false, JSON.stringify(body));
  }

  const next = mock.fn();
  validate(updatePolicySchema)({ body: { rules: { ...DEFAULT_RULES, pan: "redact" } } }, {}, next);
  assert.equal(next.mock.calls[0].arguments[0].statusCode, 400);
});
