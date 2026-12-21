import { DATA_TYPES, DEFAULT_RULES, Policy } from "../models/Policy.js";

function completeRules(stored) {
  return Object.fromEntries(DATA_TYPES.map((type) => [type, stored?.[type] ?? DEFAULT_RULES[type]]));
}

// Users who never saved a policy get the defaults; nothing is written until they save.
export async function getPolicy(userId) {
  const policy = await Policy.findOne({ userId }).lean();
  return completeRules(policy?.rules);
}

export async function updatePolicy(userId, rules) {
  const policy = await Policy.findOneAndUpdate(
    { userId },
    { rules: completeRules(rules) },
    { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
  ).lean();
  return completeRules(policy.rules);
}

// Pure: decides what happens to each finding. A type without a rule is masked (fail safe).
export function applyPolicy(findings, rules) {
  const toMask = [];
  const counts = new Map();
  for (const finding of findings) {
    const action = rules?.[finding.type] ?? "mask";
    if (action === "mask") {
      toMask.push(finding);
    }
    const entry = counts.get(finding.type) ?? { type: finding.type, count: 0, action };
    entry.count += 1;
    counts.set(finding.type, entry);
  }

  const detections = [...counts.values()].sort((a, b) => a.type.localeCompare(b.type));
  const blockedTypes = detections.filter((entry) => entry.action === "block").map((entry) => entry.type);
  let decision = "allowed";
  if (blockedTypes.length > 0) {
    decision = "blocked";
  } else if (toMask.length > 0) {
    decision = "masked";
  }
  return { decision, toMask, blockedTypes, detections };
}
