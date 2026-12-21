# PromptGate

PromptGate is a MERN privacy-gateway foundation for routing application prompts through authentication, detection, policy, masking, an LLM provider, restoration, and metadata-only logging.

## Run locally

1. Copy the root `.env.example` to `.env` and set strong, unique values for `JWT_SECRET` and `API_KEY_PEPPER`.
2. Start MongoDB and install dependencies with `npm install` in both `server` and `client`.
3. From `server`, run `npm run seed:admin`, then `npm run dev`.
4. From `client`, run `npm run dev` and open the Vite URL.
5. Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`, create an API key, then paste that key into the playground.

The default `LLM_MODE=mock` works without an LLM credential. Set `LLM_MODE=openai` and configure `LLM_API_KEY` to use the OpenAI-compatible provider endpoint.

## API outline

- `POST /api/auth/login` — exchange the seeded account credentials for a JWT.
- `GET /api/api-keys` — list active keys (JWT required).
- `POST /api/api-keys` — create a key; its secret is returned only once (JWT required).
- `DELETE /api/api-keys/:keyId` — revoke a key (JWT required).
- `POST /api/gateway/prompt` — process a prompt (PromptGate API key required).

## Privacy and implementation notes

- API-key secrets are shown once and only their peppered SHA-256 hashes are persisted.
- The gateway order is authenticate → detect → apply policy → mask → call LLM → restore → log. The detector covers Aadhaar, PAN, UPI, IFSC, Indian mobile numbers and email; the policy service is a stub.
- Masking replacements exist only in process memory. Request logs contain IDs, provider, lengths, status, and duration; they never contain prompt, detection, or response text. The application does not log request bodies.
- Detection findings should use non-overlapping UTF-16 offsets and a `type` string. Implementers should keep finding values out of logs and databases.
- The client keeps its JWT in `sessionStorage` and the playground API key only in component memory. For production, also configure HTTPS, appropriate secrets, database access controls, and a production-grade browser token strategy.
