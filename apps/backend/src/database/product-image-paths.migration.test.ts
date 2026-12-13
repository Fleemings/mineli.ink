import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { z } from 'zod';

const root = resolve(__dirname, '../../../..');
const migrations = join(root, 'apps/backend/prisma/migrations');
const migration = join(migrations, '20261212130000_product_image_paths_json');
const resultSchema = z.array(z.object({
    success: z.literal(true),
    results: z.array(z.record(z.string(), z.unknown())),
}));

describe('product image paths D1 migration', () => {
    let directory: string;

    beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), 'mineli-image-paths-d1-'));
    });

    afterEach(() => {
        rmSync(directory, { recursive: true, force: true });
    });

    function execute(argument: '--file' | '--command', value: string) {
        const result = spawnSync(process.execPath, [
            join(root, 'node_modules/wrangler/bin/wrangler.js'),
            'd1', 'execute', 'mineli-db-dev', '--env', 'dev', '--local',
            '--persist-to', join(directory, 'state'), '--json', argument, value,
        ], {
            cwd: join(root, 'apps/frontend'),
            env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
            encoding: 'utf8',
            timeout: 60_000,
        });
        if (result.error || result.status !== 0) {
            throw new Error(`Local Wrangler D1 command failed: ${result.error?.message ?? result.stderr}\n${result.stdout}`);
        }
        return resultSchema.parse(JSON.parse(result.stdout)).flatMap((result) => result.results);
    }

    it('upgrades existing rows and relations and rolls back to the original first paths', () => {
        const baseline = join(directory, 'baseline.sql');
        writeFileSync(baseline, [
            '20261116151252_add_flash_model',
            '20261125165000_add_tag_product_relation',
            '20261128163500_seed_flash_products_from_r2',
            '20261208230000_add_integration_state',
        ].map((name) => readFileSync(join(migrations, name, 'migration.sql'), 'utf8')).join('\n'));
        execute('--file', baseline);
        execute('--command', `
            INSERT INTO Product (id,name,imagePath,size,price,updatedAt)
            VALUES ('migration-test','Test','flashes/detail "special".jpg','6cm',100,CURRENT_TIMESTAMP);
            INSERT INTO tag (id,tag_name,updated_at)
            VALUES ('migration-test-tag','migration-test-theme',CURRENT_TIMESTAMP);
            INSERT INTO product_tag (product_id,tag_id)
            VALUES ('migration-test','migration-test-tag');
        `);
        const original = execute('--command', 'SELECT * FROM Product ORDER BY id');
        const relations = execute('--command', 'SELECT * FROM product_tag ORDER BY product_id,tag_id');
        execute('--file', join(migration, 'migration.sql'));

        const upgraded = execute('--command', 'SELECT * FROM Product ORDER BY id');
        expect(upgraded).toEqual(original.map(({ imagePath, ...product }) => ({
            ...product,
            imageUrls: JSON.stringify([imagePath]),
        })));
        const columns = execute('--command', 'PRAGMA table_info(Product)').map((row) => row['name']);
        expect(columns).toContain('imageUrls');
        expect(columns).not.toContain('imagePath');
        expect(execute('--command', 'SELECT * FROM product_tag ORDER BY product_id,tag_id')).toEqual(relations);

        execute('--command', `UPDATE Product SET imageUrls=json_array('flashes/detail "special".jpg','flashes/back.jpg') WHERE id='migration-test'`);
        expect(execute('--command', `SELECT json_array_length(imageUrls) AS count FROM Product WHERE id='migration-test'`))
            .toEqual([{ count: 2 }]);
        execute('--file', join(migration, 'down.sql'));
        expect(execute('--command', 'SELECT * FROM Product ORDER BY id')).toEqual(original);
        expect(execute('--command', 'SELECT * FROM product_tag ORDER BY product_id,tag_id')).toEqual(relations);
        expect(execute('--command', 'PRAGMA foreign_key_check')).toEqual([]);
    }, 180_000);
});
