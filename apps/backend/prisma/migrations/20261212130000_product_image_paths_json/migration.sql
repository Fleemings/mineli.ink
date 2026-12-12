-- Rename without rebuilding Product or its foreign keys in D1.
ALTER TABLE "Product" RENAME COLUMN "imagePath" TO "imageUrls";
UPDATE "Product" SET "imageUrls" = json_array("imageUrls") WHERE "imageUrls" IS NOT NULL;
