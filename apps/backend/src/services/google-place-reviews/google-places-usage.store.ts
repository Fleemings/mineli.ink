import { promises as fs } from 'fs';
import path from 'path';
import { logger } from '../../utils/logger';

export type GooglePlacesUsage = {
    month: string;
    count: number;
    updatedAt: string;
};

const EMPTY_USAGE: GooglePlacesUsage = {
    month: '',
    count: 0,
    updatedAt: new Date(0).toISOString(),
};

export class GooglePlacesUsageStore {
    constructor(private readonly filePath: string) {}

    async load(): Promise<GooglePlacesUsage> {
        try {
            const content = await fs.readFile(this.filePath, 'utf8');
            const parsed = JSON.parse(content) as Partial<GooglePlacesUsage>;

            return {
                month: typeof parsed.month === 'string' ? parsed.month : EMPTY_USAGE.month,
                count: typeof parsed.count === 'number' && parsed.count >= 0 ? Math.floor(parsed.count) : 0,
                updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : EMPTY_USAGE.updatedAt,
            };
        } catch (error) {
            logger.warn('Failed to read Google Places usage file, using empty usage snapshot.', {
                filePath: this.filePath,
                error,
            });
            return { ...EMPTY_USAGE };
        }
    }

    async save(usage: GooglePlacesUsage): Promise<void> {
        try {
            const directory = path.dirname(this.filePath);
            await fs.mkdir(directory, { recursive: true });

            const tempFilePath = `${this.filePath}.tmp`;
            await fs.writeFile(tempFilePath, JSON.stringify(usage), 'utf8');
            await fs.rename(tempFilePath, this.filePath);
        } catch (error) {
            logger.warn('Failed to persist Google Places usage file.', {
                filePath: this.filePath,
                error,
            });
        }
    }
}
