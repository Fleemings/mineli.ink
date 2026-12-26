import { getPrismaClient } from '../../database/prisma';

export class GooglePlacesUsageStore {
    async count(month: string): Promise<number> {
        const usage = await getPrismaClient().googlePlacesUsage.findUnique({ where: { month } });
        return usage?.count ?? 0;
    }

    async consume(month: string, units: number, limit: number): Promise<number | null> {
        const rows = await getPrismaClient().$queryRaw<{ count: number }[]>`
            INSERT INTO "google_places_usage" ("month", "count")
            SELECT ${month}, ${units} WHERE ${units} <= ${limit}
            ON CONFLICT ("month") DO UPDATE SET "count" = "count" + ${units}
            WHERE "count" + ${units} <= ${limit}
            RETURNING "count"
        `;
        return rows[0]?.count ?? null;
    }
}
