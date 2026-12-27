import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { saveD1Product, type D1ProductDatabase } from './d1-product.repository';

class Statement {
    values: (string | number | null)[] = [];
    constructor(readonly query: string) {}
    bind(...values: (string | number | null)[]): this {
        this.values = values;
        return this;
    }
}

describe('D1 product persistence', () => {
    let sqlite: DatabaseSync;
    let database: D1ProductDatabase;
    const payload = {
        name: 'Flash', imageUrls: ['flash/key.jpg'], size: '7cm', price: 100,
        status: 'available' as const, categoryId: 'category', subCategoryNames: ['Nature', 'Nature', 'Ocean'],
    };

    beforeEach(() => {
        sqlite = new DatabaseSync(':memory:');
        sqlite.exec(readFileSync(resolve(__dirname, '../../prisma/migrations/20261223130000_init_schema/migration.sql'), 'utf8'));
        sqlite.exec(`INSERT INTO category (id, name, updated_at) VALUES ('category', 'FLASH', CURRENT_TIMESTAMP)`);
        database = {
            prepare: (query) => new Statement(query),
            batch: async (statements) => {
                sqlite.exec('BEGIN');
                try {
                    const results = statements.map((statement) => {
                        if (!(statement instanceof Statement)) throw new Error('Unexpected statement');
                        const result = sqlite.prepare(statement.query).run(...statement.values);
                        return { success: true, meta: { changes: Number(result.changes) } };
                    });
                    sqlite.exec('COMMIT');
                    return results;
                } catch (error) {
                    sqlite.exec('ROLLBACK');
                    throw error;
                }
            },
        };
    });

    afterEach(() => sqlite.close());

    it('creates and edits product images and deduplicated subcategory links', async () => {
        await saveD1Product(database, 'product', payload, false);
        expect(sqlite.prepare('SELECT image_urls FROM product').get()).toEqual({ image_urls: '["flash/key.jpg"]' });
        expect(sqlite.prepare('SELECT COUNT(*) AS count FROM product_sub_category').get()).toEqual({ count: 2 });
        await saveD1Product(database, 'product', { ...payload, subCategoryNames: ['New'] }, true);
        expect(sqlite.prepare(`SELECT s.name FROM sub_category s JOIN product_sub_category p ON p.sub_category_id = s.id`).all())
            .toEqual([{ name: 'New' }]);
    });

    it('preserves the product and links when the batch fails', async () => {
        await saveD1Product(database, 'product', payload, false);
        await expect(saveD1Product(database, 'product', { ...payload, name: 'Changed', categoryId: 'missing', subCategoryNames: ['Orphan'] }, true))
            .rejects.toThrow();
        expect(sqlite.prepare('SELECT name FROM product').get()).toEqual({ name: 'Flash' });
        expect(sqlite.prepare('SELECT COUNT(*) AS count FROM product_sub_category').get()).toEqual({ count: 2 });
        expect(sqlite.prepare(`SELECT name FROM sub_category WHERE name = 'Orphan'`).get()).toBeUndefined();
    });

    it('rejects an update to a missing product without creating subcategories', async () => {
        await expect(saveD1Product(database, 'missing', payload, true)).rejects.toMatchObject({ statusCode: 404 });
        expect(sqlite.prepare('SELECT COUNT(*) AS count FROM sub_category').get()).toEqual({ count: 0 });
    });
});
