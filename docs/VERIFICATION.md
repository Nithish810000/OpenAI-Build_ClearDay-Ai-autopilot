# Verification — portfolio restoration

## Scope
Browser entry → Better Auth → analyze route → SQLite tasks → dashboard → completion/deletion. The original Cloudflare D1 runtime was absent from the upload. The restored release uses Node SQLite.

## Executed checks
- TypeScript typecheck.
- ESLint with Next.js/React rules.
- Six planner/input/origin tests, including the appointment-date regression.
- Production build (Webpack fallback works when the local signed Node runtime cannot load native SWC).
- Authentication/application migrations.
- HTTP smoke: signup, unauthenticated 401, demo analysis, saved task, completion, cross-account PATCH/DELETE 404, cross-origin 403, owner deletion.

The browser flow also exercised sign-up, sample analysis, and task completion that persisted after refresh.

Run the commands in the root README to reproduce. CI repeats checks on Linux/Node 24, with a new secret and a test database. Test data is fictional; no model API credentials are required.

## Unverified paths
A paid live-model call and Google OAuth are not exercised without credentials. The historical demo video does not represent the restored styling. Public hosted deployment, multi-instance operation, recovery emails, and production monitoring are not verified.
