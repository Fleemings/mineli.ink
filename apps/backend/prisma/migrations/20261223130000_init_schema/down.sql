DROP TABLE IF EXISTS "__initial_schema_rollback_guard";
CREATE TABLE "__initial_schema_rollback_guard" ("empty" INTEGER NOT NULL CONSTRAINT "schema_rollback_requires_empty_tables" CHECK ("empty" = 1));
INSERT INTO "__initial_schema_rollback_guard" ("empty")
SELECT NOT (
    EXISTS (SELECT 1 FROM "user") OR EXISTS (SELECT 1 FROM "booking") OR
    EXISTS (SELECT 1 FROM "product") OR EXISTS (SELECT 1 FROM "category") OR
    EXISTS (SELECT 1 FROM "sub_category") OR EXISTS (SELECT 1 FROM "product_sub_category") OR
    EXISTS (SELECT 1 FROM "product_order") OR EXISTS (SELECT 1 FROM "password_reset_token") OR
    EXISTS (SELECT 1 FROM "google_places_usage") OR EXISTS (SELECT 1 FROM "instagram_gallery_cache") OR
    EXISTS (SELECT 1 FROM "request_audit")
);
DROP TABLE "__initial_schema_rollback_guard";

DROP TABLE "product_order";
DROP TABLE "password_reset_token";
DROP TABLE "product_sub_category";
DROP TABLE "product";
DROP TABLE "sub_category";
DROP TABLE "category";
DROP TABLE "user";
DROP TABLE "booking";
DROP TABLE "google_places_usage";
DROP TABLE "instagram_gallery_cache";
DROP TABLE "request_audit";
