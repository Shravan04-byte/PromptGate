# PromptGate

**A privacy gateway for LLM apps that detects and masks Indian personal data before a prompt reaches the model.**

Apps send prompts to PromptGate instead of calling an LLM directly. PromptGate finds personal data such as Aadhaar, PAN, UPI IDs, IFSC codes, Indian mobile numbers and emails. It then applies the user's policy (allow, mask or block), calls the LLM with the safe prompt, puts the original values back into the reply, and logs the decision without storing any personal data.

```text
"My PAN is ABCPE1234F, draft a loan email"
       ↓ PromptGate
"My PAN is __PG_MASK_0__, draft a loan email" → sent to the LLM
       ↓ reply comes back
placeholder restored → "…regarding PAN ABCPE1234F…"
```

Built with the MERN stack for the Frigga Cloud Software Developer Intern assessment.

---

## The problem

Teams in India are adding LLMs to support tools, internal assistants and fintech workflows. Users often paste Aadhaar numbers, PAN, UPI IDs or phone numbers into those prompts, and that data then goes to a third-party model provider. Generic PII tools are tuned for US and EU formats, so they miss Indian identifiers or can't tell a real Aadhaar number from any 12-digit number.

PromptGate sits between the app and the LLM and enforces a per-user policy on that data.

## Features

- **Indian personal-data detection**
  - **Aadhaar:** 12 digits starting with 2–9, in groups of four with a consistent separator, and validated with the **Verhoeff checksum**, so random 12-digit numbers aren't flagged.
  - **PAN:** checks for a valid holder-type letter in 4th position, in any letter case.
  - **UPI ID, IFSC, Indian mobile** (with or without +91 or 0) and **email**.
  - Overlaps resolved by longest match, so `9876543210@ybl` is masked as one UPI ID.
  - Boundary rules, so nothing is cut out of a longer number such as a card number.
- **Per-user policy:** allow, mask or block for each data type, stored in MongoDB.
  - Defaults: **block Aadhaar, mask everything else**.
  - Any type without a rule falls back to mask, so a gap never sends data unmasked.
  - A blocked prompt gets a **403 before the LLM is called**.
- **Reversible masking:** values are replaced with placeholders and restored in the LLM's reply.
- **Privacy-safe audit logs:** only data types, counts, decision, status and timing are stored, never prompt text or values.
- **API keys:** created per user and stored only as a salted SHA-256 hash; the full key is shown once.
- **Auth:** JWT login with admin-provisioned accounts.
- **React UI:** login, API key management, Policy page, and a Playground showing the decision, the detected types and the masked prompt that was sent.
- **Hardened error handling**
  - 30-second LLM timeout (504), clear 502s for unreachable or invalid LLM replies.
  - A request ID on every error, and no prompt text in server logs.
  - Helmet security headers, CORS limited to the client origin, and rate limiting.
- **Mock LLM mode**, so the whole app runs without any API key.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | MongoDB (Atlas), Mongoose |
| Validation | Zod |
| Security | JWT, bcryptjs, helmet, CORS, express-rate-limit |
| Testing | Node's built-in test runner (`node:test`) |
| Deployment | Docker, Docker Compose, nginx |
| LLM | Any OpenAI-compatible API, or the built-in mock |
| AI tooling | Code0 (CodeZero) VS Code extension, running Claude as its provider |

## Architecture

```mermaid
flowchart LR
    A["React client: Playground, API keys, Policy"] -->|"Bearer API key"| B["Express API"]
    B --> C["requireApiKey"]
    C --> D["Zod validation"]
    D --> E["Gateway service"]
    E --> F["Detect: Aadhaar, PAN, UPI, IFSC, mobile, email"]
    F --> G["Apply user policy: allow, mask or block"]
    G -->|"block"| H["403: LLM never called"]
    G -->|"allow or mask"| I["Mask values"]
    I --> J["LLM provider or mock"]
    J --> K["Restore values in reply"]
    E --> L[("MongoDB: users, API keys, policies, metadata-only logs")]
```

The server follows a layered structure:

```text
server/src
├── config/        environment validation (Zod), database connection
├── routes/        URL → middleware → controller
├── middleware/    authentication, validation, error handler
├── controllers/   thin HTTP handlers
├── services/      detection, policy, masking, LLM, gateway pipeline, logging
├── models/        User, ApiKey, Policy, RequestLog
├── validators/    Zod request schemas
└── utils/         AppError, asyncHandler

client/src
├── pages/         Login, API keys, Policy, Playground
└── api.js         shared request helper with clear error messages
```

## Setup

**Requirements:** Node.js 20.19 or newer, npm, and a MongoDB database. A free MongoDB Atlas cluster works.

```bash
git clone https://github.com/Shravan04-byte/PromptGate.git
cd PromptGate
npm --prefix server install
npm --prefix client install
```

Copy the example environment file to **the project root** (the server reads `../.env`):

```bash
cp .env.example .env
# Windows PowerShell:
Copy-Item .env.example .env
```

Then fill in `.env`:

| Variable | Value |
|---|---|
| `MONGODB_URI` | Your MongoDB connection string, with `/promptgate` as the database name |
| `JWT_SECRET` | A long random string |
| `JWT_EXPIRES_IN` | How long a login lasts (optional, default `1d`) |
| `API_KEY_PEPPER` | A different long random string |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first login account (use a long password) |
| `LLM_MODE` | `mock` to run without an API key, or `openai` for a real provider |
| `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL` | Only needed when `LLM_MODE=openai` |
| `PORT` | `4000` (the client expects this by default) |
| `CLIENT_ORIGIN` | `http://localhost:5173` |
| `TRUST_PROXY` | Number of reverse proxies in front of the API: `0` when running directly (default); Docker Compose sets `1` |

Generate a random secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the admin account:

```bash
npm --prefix server run seed:admin
```

## Running the app

In two terminals:

```bash
npm --prefix server start
# API on http://localhost:4000

npm --prefix client run dev
# UI on http://localhost:5173
```

Open http://localhost:5173, sign in with the admin account, create an API key, and try the Playground.

To stop, press **Ctrl+C** in each terminal.

Run the tests:

```bash
npm --prefix server test
# 44 server tests

npm --prefix client run build
# client build check
```

## Running with Docker

Docker Compose runs MongoDB, the API and the UI. The UI is built and served by nginx, which also forwards `/api` to the server. You only need Docker installed.

Create `.env` as described in [Setup](#setup). `docker-compose.yml` sets `MONGODB_URI`, `PORT`, `CLIENT_ORIGIN` and `TRUST_PROXY` itself, so their values in `.env` don't matter here.

Run these commands from the project folder, with Docker running.

**First run** (builds the images and creates the admin account):

```bash
docker compose up -d --build

docker compose exec server npm run seed:admin
```

**Start:**

```bash
docker compose up -d
```

Open http://localhost:8080. To use another port, set `APP_PORT`, for example `APP_PORT=3000 docker compose up -d`.

**Stop:**

```bash
docker compose down
```

| To | Run |
|---|---|
| Start after changing code (rebuilds the images) | `docker compose up -d --build` |
| See what's running | `docker compose ps` |
| Follow the server logs (Ctrl+C to leave) | `docker compose logs -f server` |
| Stop and delete all data (users, API keys, policies) | `docker compose down -v` |

MongoDB data is kept in the `mongo-data` volume, so `docker compose down` keeps it. After `docker compose down -v`, run the admin command again. This database is separate from the one in `.env`, so accounts and API keys created in Docker don't exist when you run the app without Docker, and the reverse. To use MongoDB Atlas instead of the bundled database, change `MONGODB_URI` in `docker-compose.yml`, then remove the `mongo` service and the server's `depends_on` entry for it.

## Try these prompts (made-up data)

| Prompt | Default result |
|---|---|
| `Email me at asha.k@example.com about PAN ABCPE1234F and call 98765 43210.` | Masked |
| `My Aadhaar is 2341 2341 2346.` | Blocked (403) |
| `My Aadhaar is 2341 2341 2345.` | Not detected, because the checksum fails |

## API overview

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/gateway/prompt` | API key | Detect, apply policy, mask, call the LLM, restore |
| `GET` | `/api/policy` | Login (JWT) | Read your policy |
| `PUT` | `/api/policy` | Login (JWT) | Update your policy (all six types required) |

Login and API key routes are under `server/src/routes`.

**Response codes from the gateway:**

- `200`: the reply plus `decision` and `detections` (types, counts, actions).
- `403`: blocked by policy, with the blocked types and `requestId`.
- `502`: the LLM was unreachable or returned an invalid reply.
- `504`: the LLM didn't reply within 30 seconds.

## Screenshots

| Playground: masked | Playground: blocked |
|---|---|
| ![Masked prompt](docs/screenshots/playground-masked.jpeg) | ![Blocked prompt](docs/screenshots/playground-blocked.jpeg) |

| Policy | API keys |
|---|---|
| ![Policy page](docs/screenshots/policy.jpeg) | ![API keys](docs/screenshots/api-keys.jpeg) |

## Testing and debugging

- **44 automated server tests**, covering:
  - Every detector, with positive and negative cases.
  - Verhoeff checksum values checked against the published worked example.
  - Email vs. UPI and overlap handling.
  - Mask/restore round trips, including an emoji to test UTF-16 offsets.
  - Allow, mask and block policies, including that a **blocked prompt never reaches the LLM**.
  - Log records containing no prompt text or values.
  - LLM 502/504 handling, and error responses that include a request ID.
  - 20,000-character adversarial inputs (to guard against slow regexes), which run in about 2 ms.
- **Manual checks in the browser:** masked and blocked prompts, policy saving, API key creation.
- **Bugs found and fixed along the way:**
  - A failed log write inside `finally` replaced the real response with a generic 500.
  - The client crashed on non-JSON error replies, such as a rate-limit 429.
  - **A policy bypass:** two numbers side by side (`2341 2341 2346 9876543210`) were both ignored, so a blocked Aadhaar reached the LLM. It's fixed, with a gateway test proving it now returns 403.

## Known limitations

- Unusual formats aren't detected:
  - Dots, slashes or double spaces inside numbers.
  - Non-ASCII digits, such as Devanagari.
  - Mobile numbers grouped 3-3-4.
  - Non-Indian phone numbers.
- Because the +91 prefix is optional, some other 10-digit IDs starting with 6–9 are masked as mobile numbers. They're only masked, never blocked.
- A stricter rule can be hidden inside a longer match. For example, with UPI set to allow and mobile set to block, the number inside `9876543210@ybl` is allowed. The default policy isn't affected.
- Placeholders are predictable, so text next to one can make restore put a value in the wrong place (only ever the caller's own value).
- Policies apply per user, not per API key. There's no per-key rate limit and no policy caching yet.
- Test gaps:
  - No route-level tests for `/api/policy`, and no tests for an LLM error reply.
  - The client has no automated tests, only a build check.
- The Playground's "Gateway enabled" badge is static.

## AI development experience: Code0

I used the **Code0 (CodeZero) VS Code extension** with Claude as its AI provider for most of the development after the initial scaffold. Code0 indexed the repository, and its "asks first" mode meant it couldn't change code until I approved a written plan. That made me review each change before it happened. Code0 also saved each task's plan under `.code0/tasks/`.

The initial project scaffold (auth, API keys, the layered Express structure and the React shell) was generated with Claude Code before I set up Code0.

### Tasks where I used Code0

**1. Understanding the request flow.** I asked Code0 to trace a Playground request from React to the LLM and list weak points.

- **Code0:** mapped a 16-step path across the client, middleware and services, and ranked 12 issues.
- **I verified:** I opened the files myself. `detection.service.js` was still a stub returning `[]`, and `gateway.service.js` awaited the log write inside `finally`, so a database error could override the real result.
- **Outcome:** this set the plan for the next tasks.

**2. Hardening error handling (debugging).** Code0 planned and fixed four issues from that review: the log write overriding results, the client crashing on non-JSON replies, the LLM call having no timeout, and unclear 500 errors.

- **Code0:** added a 30-second `AbortController` timeout (504), 502s for network and invalid-JSON failures, request IDs in error replies and safe server logging, plus 8 tests using fake timers.
- **I verified:** I ran the test suite myself (11 passing at that point) and reviewed the saved plan's checklist.
- **Outcome:** failures now give clear, safe errors instead of generic 500s.

**3. Indian personal-data detectors.** Before planning, Code0 asked me three design questions: whether bare 10-digit mobiles count, how overlaps are resolved, and whether lowercase PAN and IFSC count.

- **My choices:** I chose case-insensitive matching and accepted its longest-match rule after checking the example.
- **I verified before approving:** I independently checked the plan's hand-computed Verhoeff test values (`2363` valid, `2364` invalid, `234123412346` valid, `234123412345` invalid, and two valid-checksum numbers starting with 0 and 1). An AI checksum mistake would let tests pass for the wrong reason.
- **Outcome:** a detector with 15 tests, including a speed test against slow regexes and a UTF-16 round trip.

**4. Policies and the Policy page.** Code0 built allow/mask/block policies, the policy API, the Policy page and Playground updates.

- **I checked the plan for:** 403 before the LLM call, no values in logs, and tests for all three actions.
- **During the build:** 3 gateway tests failed after the first sub-task. Code0 found that the gateway still called the old policy step, fixed it, and flagged that the intermediate commit hadn't passed the plan's own checks.
- **Outcome:** 42 passing tests, then confirmed in the browser.

**5. Security review and PR review.** I had Code0 run its Security Reviewer and PR Reviewer agents on all the work. It checked their findings against the code before reporting.

- **Findings:** no high-severity issues. One **medium** was a real policy bypass: `Aadhaar 2341 2341 2346 9876543210` slipped past the Aadhaar block, because the boundary rule dropped both numbers.
- **Fix:** Code0 fixed it and added a test proving it now returns 403 without calling the LLM.
- **Low findings:** I chose to document them above as known limitations rather than rush fixes before the deadline.

### What I took from it

Code0 was most useful for reading the whole codebase quickly, and for asking design questions before writing code. My main job was checking its claims: opening the files it pointed to, recomputing values it said it had "checked by hand", running the tests myself, and testing the flows in the browser, which it couldn't do without a running database.

## Author

**Shravan Shashikant Polshettiwar** · [GitHub](https://github.com/Shravan04-byte) · [LinkedIn](https://www.linkedin.com/in/shravan-polshettiwar-356272333/)

