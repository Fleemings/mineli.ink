type LogLevel = 'info' | 'warn' | 'error';

function serializeMeta(meta?: unknown): string {
    if (meta === undefined) {
        return '';
    }

    try {
        return ` ${JSON.stringify(meta)}`;
    } catch {
        return ' {"meta":"[unserializable]"}';
    }
}

function writeLog(level: LogLevel, message: string, meta?: unknown): void {
    const line = `[${level.toUpperCase()}] ${message}${serializeMeta(meta)}`;
    if (level === 'error') {
        console.error(line);
        return;
    }

    console.log(line);
}

export const logger = {
    info: (message: string, meta?: unknown) => writeLog('info', message, meta),
    warn: (message: string, meta?: unknown) => writeLog('warn', message, meta),
    error: (message: string, meta?: unknown) => writeLog('error', message, meta),
};
