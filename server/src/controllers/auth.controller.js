import { login } from "../services/auth.service.js";

export async function loginController(req, res) {
  res.json(await login(req.body.email, req.body.password));
}
