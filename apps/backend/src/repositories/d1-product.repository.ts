import { randomUUID } from 'node:crypto';
import { API_ERROR_CODES } from '@mineli-ink/shared';
import { AppError, HTTP_STATUS, type UpsertProductAdminPayload } from '../contracts';

type D1Statement = {
    bind(...values: (string | number | null)[]): D1Statement;
};

export type D1ProductDatabase = {
    prepare(query: string): D1Statement;
    batch(statements: D1Statement[]): Promise<{ success: boolean; meta: { changes?: number } }[]>;
};

export async function saveD1Product(
    database: D1ProductDatabase,
    productId: string,
    payload: UpsertProductAdminPayload,
    update: boolean,
): Promise<void> {
    const now = new Date().toISOString();
    const values = [payload.name, payload.description ?? null, JSON.stringify(payload.imageUrls), payload.size,
        payload.price, payload.status, payload.categoryId, now];
    const product = update
        ? database.prepare(`UPDATE "product" SET "name" = ?, "description" = ?, "image_urls" = ?, "size" = ?,
            "price" = ?, "status" = ?, "category_id" = ?, "updated_at" = ? WHERE "id" = ?`).bind(...values, productId)
        : database.prepare(`INSERT INTO "product" ("name", "description", "image_urls", "size", "price", "status",
            "category_id", "updated_at", "id", "created_at") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(...values, productId, now);
    const statements = [product];
    if (update) {
        statements.push(database.prepare('DELETE FROM "product_sub_category" WHERE "product_id" = ?').bind(productId));
    }
    const names = [...new Set(payload.subCategoryNames.map((name) => name.trim()).filter(Boolean))];
    for (const name of names) {
        statements.push(
            database.prepare(`INSERT INTO "sub_category" ("id", "name", "created_at", "updated_at")
                SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM "product" WHERE "id" = ?)
                ON CONFLICT ("name") DO UPDATE SET "updated_at" = excluded."updated_at"`).bind(randomUUID(), name, now, now, productId),
            database.prepare(`INSERT INTO "product_sub_category" ("product_id", "sub_category_id")
                SELECT p."id", s."id" FROM "product" p JOIN "sub_category" s ON s."name" = ?
                WHERE p."id" = ?`).bind(name, productId),
        );
    }
    const results = await database.batch(statements);
    if (results.length !== statements.length || results.some((result) => !result.success)) {
        throw new Error('D1 product batch failed');
    }
    if (update && results[0]?.meta.changes === 0) {
        throw new AppError(HTTP_STATUS.NOT_FOUND, 'Product not found', API_ERROR_CODES.PRODUCT_NOT_FOUND);
    }
}
