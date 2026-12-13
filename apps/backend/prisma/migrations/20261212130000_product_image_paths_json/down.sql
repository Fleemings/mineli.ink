-- Restore the scalar path expected by the previous application version.
-- Additional images added after upgrade require the backup described in README.md.
UPDATE "Product"
SET "imageUrls" = json_extract("imageUrls", '$[0]')
WHERE "imageUrls" IS NOT NULL AND json_valid("imageUrls");
ALTER TABLE "Product" RENAME COLUMN "imageUrls" TO "imagePath";
