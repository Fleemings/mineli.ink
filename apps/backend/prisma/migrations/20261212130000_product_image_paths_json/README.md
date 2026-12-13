# Product image paths

The only image field is `imageUrls`, a Prisma JSON field stored in the
`Product.imageUrls` TEXT column. It stores a non-empty ordered array of relative
R2 object paths. The migration renames the previous `imagePath` column and wraps
every existing scalar path in a JSON array without rebuilding tables or modifying
product/tag relations.

## Rollout

1. Export/backup the D1 database before applying the migration.
2. Apply migrations through the existing Wrangler workflow, regenerate Prisma,
   and deploy the backend and frontend together. Do not run the old backend
   against the migrated column.
3. Populate additional images as JSON arrays, e.g.
   `["flashes/design-front.jpg","flashes/design-detail.jpg"]`.

`GET /api/flashes` returns only `imageUrls: string[]`, with resolved public URLs.
The scalar `imageUrl` API field is removed. Deploy the frontend and backend
together; clients must now read the image array.

## Rollback

Export a fresh backup before rollback. Run `down.sql` with Wrangler D1 execute,
then restore the previous application version. Existing single-image rows are
restored exactly, including the previous column name. Additional paths created after migration cannot be represented
in the old scalar column: `down.sql` retains only the first path. Recover those
additional paths from the pre-rollback export when upgrading again.

The automated `src/database/product-image-paths.migration.test.ts` runs Wrangler
against an isolated local D1 database. It applies all previous migrations, checks
original paths and product/tag relations after upgrade, exercises multi-image
JSON reads, and verifies rollback and foreign keys. Run it with:

```sh
npm test --workspace @mineli-ink/backend -- --runInBand product-image-paths.migration
```

It never uses a shared development or remote database.
