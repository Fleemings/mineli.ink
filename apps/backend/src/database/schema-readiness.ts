import { Prisma, PrismaClient } from '@prisma/client';

export async function assertSchemaReady(client: Pick<PrismaClient, '$queryRaw'>): Promise<void> {
    const missing: string[] = [];

    for (const model of Prisma.dmmf.datamodel.models) {
        const table = model.dbName ?? model.name;
        const columns = await client.$queryRaw<{ name: string }[]>`SELECT name FROM pragma_table_info(${table})`;

        if (columns.length === 0) {
            missing.push(`table ${table}`);
            continue;
        }

        const columnNames = new Set(columns.map((column) => column.name));
        for (const field of model.fields) {
            if (field.kind === 'object') continue;
            const column = field.dbName ?? field.name;
            if (!columnNames.has(column)) missing.push(`column ${table}.${column}`);
        }
    }

    if (missing.length > 0) {
        throw new Error(
            `Database schema is not ready (missing ${missing.join(', ')}). ` +
                'Check DATABASE_URL and migration status; for a new local database run ' +
                '`npm run prisma:migrate:deploy` from apps/backend.',
        );
    }
}
