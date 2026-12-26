import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { assertSchemaReady } from './schema-readiness';

describe('assertSchemaReady', () => {
    let directory: string;
    let client: PrismaClient;

    beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), 'mineli-schema-test-'));
        client = new PrismaClient({ datasourceUrl: `file:${join(directory, 'test.db')}` });
    });

    afterEach(async () => {
        await client.$disconnect();
        rmSync(directory, { recursive: true, force: true });
    });

    async function createTables(omitProductColumn = false): Promise<void> {
        for (const model of Prisma.dmmf.datamodel.models) {
            const table = model.dbName ?? model.name;
            const columns = model.fields
                .filter((field) => field.kind !== 'object')
                .filter((field) => !(omitProductColumn && model.name === 'Product' && field.name === 'imageUrls'))
                .map((field) => `"${field.dbName ?? field.name}" TEXT`);
            await client.$executeRawUnsafe(`CREATE TABLE "${table}" (${columns.join(', ')})`);
        }
    }

    it('reports missing tables in an empty database', async () => {
        await expect(assertSchemaReady(client)).rejects.toThrow('table product');
        await expect(assertSchemaReady(client)).rejects.toThrow('prisma:migrate:deploy');
    });

    it('reports a missing column even when the table exists', async () => {
        await createTables(true);
        await expect(assertSchemaReady(client)).rejects.toThrow('column product.image_urls');
    });

    it('accepts a database with all mapped tables and columns', async () => {
        await createTables();
        await expect(assertSchemaReady(client)).resolves.toBeUndefined();
    });
});
