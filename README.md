# mineli.ink

## Local development: Node + SQLite

The only supported local runtime is the Node backend with a SQLite file and
the Angular development server. Follow [the development guide](docs/DEVELOPMENT.md#desenvolvimento-local)
to install dependencies, configure the backend, apply migrations and start both apps.
Docker and local D1 emulation are not part of the local development setup.
Cloudflare Worker + D1 remains the remote deployment runtime.

## Cloudflare Worker + D1 deployment

- Frontend and backend API now run in the same Worker (`apps/frontend/worker.ts`).
- Prisma uses SQLite schema + Cloudflare D1 adapter for Worker runtime.
- D1 migrations are read from `apps/backend/prisma/migrations`.

The active sequence has **two migrations**: the complete Prisma schema and the
initial database seed. Both run automatically through the existing Prisma and
Wrangler migration commands. See [database initialization](docs/DEVELOPMENT.md#migrations-iniciais)
for the empty-database requirement and rollback instructions.

### Required Cloudflare vars/secrets

- `MINELI_DB` (D1 binding configured in `apps/frontend/wrangler.jsonc`)
- `JWT_SECRET`
- `GOOGLE_CLIENT_ID`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `BOOKING_RECIPIENT_EMAIL`
- `R2_BASE_URL`
- `PHOTO_GALLERY_API_KEY` (optional, only if Instagram sync is enabled)

`RESEND_FROM_EMAIL` must be a sender from a verified Resend domain.
Set `BOOKING_RECIPIENT_EMAIL` to the mailbox receiving booking requests, separately
for each environment, before deploying. It has no default: without it, bookings
return `503 EMAIL_UNAVAILABLE`. Replies go to the customer's email. Flash requests
continue to be sent to `RESEND_FROM_EMAIL`.

For example, configure the dev recipient without putting it in the repository:

```bash
cd apps/frontend
npx wrangler secret put BOOKING_RECIPIENT_EMAIL --env dev
```

Configure the Google OAuth Client ID as a Worker secret separately for each
environment (run from `apps/frontend`):

```bash
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_ID --env dev
```

The Client ID is public: `GET /api/auth/google/config` provides it to the
browser for Google sign-in. Never use this endpoint for the OAuth client secret
or other credentials. In Worker runtime, this endpoint reads `GOOGLE_CLIENT_ID`
from the environment secret configured for that Worker environment. For local
Node development, set `GOOGLE_CLIENT_ID` in `apps/backend/.env`.

### Required GitHub Actions secrets

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_D1_DATABASE_ID_PROD`
- `CLOUDFLARE_D1_DATABASE_ID_DEV`