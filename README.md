# ClearDay — Life Admin Autopilot

[![CI](https://github.com/Nithish810000/OpenAI-Build_ClearDay-Ai-autopilot/actions/workflows/ci.yml/badge.svg)](https://github.com/Nithish810000/OpenAI-Build_ClearDay-Ai-autopilot/actions)

Turn household messages and paperwork into a private, source-backed plan. Review conflicting dates, mark tasks complete, and prepare a reply or calendar file while keeping every decision under human control.

**Portfolio release 0.2:** the incomplete uploaded snapshot has been restored to a runnable Next.js + Node/SQLite application. The earlier README described a Cloudflare D1 deployment whose source was not present. This release uses local SQLite and does not change any separately hosted deployment.

## Restored demo screenshot

Actual local browser capture using a fictional test account and the labelled text-only fallback. The sample pack was added more than once during verification, so the saved plan includes repeated samples. This is not a live-model or public-hosting demonstration.

[Open the full screenshot](docs/screenshots/restored-demo.png)

<img src="docs/screenshots/restored-demo.png" alt="ClearDay restored demo showing conflicting source dates, review-first tasks, evidence excerpts, and saved state for a fictional user" width="680" />

## Run from a fresh clone

Requirements: Node.js **24.15+**, pnpm **11.25.0**.

```bash
git clone https://github.com/Nithish810000/OpenAI-Build_ClearDay-Ai-autopilot.git
cd OpenAI-Build_ClearDay-Ai-autopilot
pnpm install --frozen-lockfile
pnpm run setup:local
pnpm db:migrate
pnpm dev
```

Open http://localhost:3000, create a fictional account, and select **Start with the sample pack**. No model key is required for the explicitly labelled **text-only demo**. `pnpm run setup:local` generates a random local authentication secret and preserves existing configuration.

## What works

- Better Auth email/password accounts and optional Google sign-in.
- Server-scoped SQLite task storage: a user can read/change/delete only their own tasks.
- Text-source evidence is checked against the supplied text for live model outputs.
- Text-only deterministic fallback, visibly distinguished from live AI.
- Conflict and deadline-risk display, persistent completion, and per-task deletion.
- Explicit draft copying and calendar export; no sending, payment, or booking tools.
- Supported live input: text, PDFs, PNG/JPEG/WebP images, with server-side size/type validation.

## Live AI and optional Google sign-in

Add server-only values to `.env.local` using `.env.example` as a reference:

```dotenv
OPENAI_API_KEY=your_key
OPENAI_MODEL=gpt-4.1-mini
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

Live mode calls the OpenAI Responses API with structured output and `store: false`. The configured model must support the supplied input modalities and JSON Schema output. This restoration's verification used the **keyless demo**, not a paid model call; live AI and Google OAuth require credentialed integration testing. Text-source grounding validation rejects unknown source names or fabricated excerpts. Binary-source claims still require visual review. When live analysis fails, text can enter the labelled demo; binary inputs return a useful error rather than fabricated output.

Google sign-in activates only when both credentials are set. Configure the callback as `<BETTER_AUTH_URL>/api/auth/callback/google`; the application does not configure an OAuth project for you.

## Architecture

```mermaid
flowchart LR
  Browser --> Auth[Better Auth]
  Auth --> SQLite
  Browser --> API[Authenticated /api/analyze]
  API --> Validation[Input and evidence validation]
  Validation --> AI[Optional Responses API]
  Validation --> Demo[Labelled text-only demo]
  AI --> Tasks[Derived tasks]
  Demo --> Tasks
  Tasks --> SQLite
  SQLite --> Dashboard
```

`db/` stores tasks and analysis metadata; Better Auth migrations manage its account tables. Raw input files/text are request-scoped. Saved evidence excerpts and drafts may contain sensitive information, so they are scoped to the signed-in account and removable with their task. This prototype is an organizing aid, not a medical, legal, or financial adviser.

## Verify

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm start
# In a second terminal, with OPENAI_API_KEY unset on the server:
pnpm test:smoke
```

The HTTP smoke test creates fictional `example.invalid` accounts and checks unauthenticated denial, analysis, persistence, completion, cross-account isolation, cross-origin denial, and deletion. Run it against a dedicated local/test database. [Verification details](docs/VERIFICATION.md).

## Deployment

Use a Node 24 host with persistent disk for `DATABASE_PATH`. Set a random `BETTER_AUTH_SECRET` and the real HTTPS `BETTER_AUTH_URL`, apply `pnpm db:migrate`, then build and start. A local SQLite file is unsuitable for ephemeral serverless storage or multi-instance deployment without a different shared database adapter. This release does not claim a verified public hosted service.

## Demonstration

- [Original hackathon walkthrough video](public/clearday-working-demo.mov) — historical UI before this restoration.
- `public/samples/` contains clearly fictional examples, including deliberately conflicting appointment dates.
- `docs/DEMO_SCRIPT.md` describes the restored release walkthrough.

## Limits

The deterministic fallback makes review tasks; it is not general AI extraction and may miss or misread dates. Model confidence values are uncalibrated scores. A source-name/evidence check is not proof of every generated claim. Profile editing, password-recovery email delivery, account deletion, and production operations remain future work. All important dates and drafts need user review.

## Attribution

Nithish K's hackathon prototype; AI assisted the initial build and this restoration. See commit history and the verification report for implementation evidence. No course completion or independently validated performance is claimed.
