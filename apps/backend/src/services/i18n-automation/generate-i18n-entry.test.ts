import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(__dirname, '../../../../..');
const frontend = join(root, 'apps/frontend/src');

describe('subcategory translation generation', () => {
    let directory: string;

    beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), 'mineli-i18n-test-'));
        mkdirSync(join(directory, 'utils'), { recursive: true });
        mkdirSync(join(directory, 'app/assets'), { recursive: true });
        cpSync(join(frontend, 'utils/generate-i18n-entry.js'), join(directory, 'utils/generate-i18n-entry.mjs'));
        cpSync(join(frontend, 'utils/validate-i18n.js'), join(directory, 'utils/validate-i18n.mjs'));
        cpSync(join(frontend, 'app/assets/i18n'), join(directory, 'app/assets/i18n'), { recursive: true });
        writeFileSync(join(directory, 'fetch.mjs'), `
            globalThis.fetch = async (_url, options) => {
                const { target } = JSON.parse(options.body);
                return { ok: true, json: async () => ({ data: { translations: [{ translatedText: 'translated-' + target }] } }) };
            };
        `);
    });

    afterEach(() => rmSync(directory, { recursive: true, force: true }));

    it.each([
        ['plain text', 'Arte Solar'],
        ['accented text with surrounding separators', '__Árte---Solar___'],
        ['long separator run', `Arte${'-'.repeat(10000)}Solar`],
    ])('derives the subcategory translation key from %s', (_label, value) => {
        const result = spawnSync(process.execPath, [
            '--import', join(directory, 'fetch.mjs'), join(directory, 'utils/generate-i18n-entry.mjs'),
        ], {
            env: {
                ...process.env,
                I18N_ENTITY_TYPE: 'sub-category',
                I18N_VALUE: value,
                I18N_KEY: '',
                I18N_SOURCE_LOCALE: 'pt-BR',
                GOOGLE_TRANSLATE_API_KEY: 'test-key',
            },
            encoding: 'utf8',
        });

        expect(result.status).toBe(0);
        const dictionary = JSON.parse(readFileSync(join(directory, 'app/assets/i18n/en-GB.json'), 'utf8'));
        expect(dictionary.flashes.subCategorySelector.subCategories.arte_solar).toBe('translated-en');
        expect(dictionary.flashes.themeSelector).toBeUndefined();
    });

    it('validates translations without changing their order or formatting', () => {
        const locale = join(directory, 'app/assets/i18n/en-GB.json');
        const original = readFileSync(locale, 'utf8');
        const result = spawnSync(process.execPath, [join(directory, 'utils/validate-i18n.mjs')], { encoding: 'utf8' });

        expect(result.status).toBe(0);
        expect(readFileSync(locale, 'utf8')).toBe(original);
    });

    it('rejects missing translation keys without modifying the locale files', () => {
        const locale = join(directory, 'app/assets/i18n/en-GB.json');
        const dictionary = JSON.parse(readFileSync(locale, 'utf8'));
        delete dictionary.auth;
        const incomplete = JSON.stringify(dictionary);
        writeFileSync(locale, incomplete);
        const result = spawnSync(process.execPath, [join(directory, 'utils/validate-i18n.mjs')], { encoding: 'utf8' });

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('Missing translation keys');
        expect(readFileSync(locale, 'utf8')).toBe(incomplete);
    });
});
