CREATE TABLE "GooglePlacesUsage" (
    "month" TEXT NOT NULL PRIMARY KEY,
    "count" INTEGER NOT NULL CHECK ("count" >= 0)
);

CREATE TABLE "InstagramGalleryCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "payload" TEXT NOT NULL
);
