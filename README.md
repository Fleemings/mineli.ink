# mineli.ink

## Cloudflare Worker + D1 deployment

- Frontend and backend API now run in the same Worker (`apps/frontend/worker.ts`).
- Prisma uses SQLite schema + Cloudflare D1 adapter for Worker runtime.
- D1 migrations are read from `apps/backend/prisma/migrations`.

### Required Cloudflare vars/secrets

- `MINELI_DB` (D1 binding configured in `apps/frontend/wrangler.jsonc`)
- `JWT_SECRET`
- `GOOGLE_CLIENT_ID`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `R2_BASE_URL`
- `PHOTO_GALLERY_API_KEY` (optional, only if Instagram sync is enabled)

### Required GitHub Actions secrets

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_D1_DATABASE_ID_PROD`
- `CLOUDFLARE_D1_DATABASE_ID_DEV`