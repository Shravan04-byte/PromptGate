import * as policyService from "../services/policy.service.js";

export async function getPolicyController(req, res) {
  res.json({ rules: await policyService.getPolicy(req.auth.userId) });
}

export async function updatePolicyController(req, res) {
  res.json({ rules: await policyService.updatePolicy(req.auth.userId, req.body.rules) });
}
