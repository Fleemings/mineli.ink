#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const I18N_DIR = path.resolve(__dirname, '../app/assets/i18n');

const LOCALES = ['pt-BR', 'en-GB', 'es-MX'];
const TARGETS = {
  'pt-BR': 'pt',
  'en-GB': 'en',
  'es-MX': 'es'
};

function assertEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function toSlug(value) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/__+/g, '_');
}

function decodeHtmlEntities(value) {
  return value
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function getNested(target, keyPath) {
  const segments = keyPath.split('.');
  let current = target;
  for (const segment of segments) {
    if (!current || typeof current !== 'object' || !(segment in current)) {
      return undefined;
    }
    current = current[segment];
  }
  return current;
}

function setNested(target, keyPath, value) {
  const segments = keyPath.split('.');
  let current = target;

  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index];
    if (!current[segment] || typeof current[segment] !== 'object' || Array.isArray(current[segment])) {
      current[segment] = {};
    }
    current = current[segment];
  }

  current[segments[segments.length - 1]] = value;
}

async function translateWithGoogle({ apiKey, sourceText, sourceLang, targetLang }) {
  const response = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      q: sourceText,
      source: sourceLang,
      target: targetLang,
      format: 'text'
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Google translation failed (${response.status}): ${body.slice(0, 400)}`);
  }

  const data = await response.json();
  const translated = data?.data?.translations?.[0]?.translatedText;
  if (typeof translated !== 'string' || translated.trim().length === 0) {
    throw new Error('Google translation returned an empty value.');
  }

  return decodeHtmlEntities(translated.trim());
}

function writeOutput(name, value) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) {
    return;
  }

  fs.appendFileSync(outputPath, `${name}=${value}\n`, 'utf8');
}

async function main() {
  const entityType = assertEnv('I18N_ENTITY_TYPE');
  if (!['sub-category', 'category'].includes(entityType)) {
    throw new Error('I18N_ENTITY_TYPE must be "sub-category" or "category".');
  }

  const sourceValue = assertEnv('I18N_VALUE');
  const sourceLocale = process.env.I18N_SOURCE_LOCALE?.trim() || 'pt-BR';
  if (!LOCALES.includes(sourceLocale)) {
    throw new Error(`I18N_SOURCE_LOCALE must be one of: ${LOCALES.join(', ')}`);
  }

  const apiKey = assertEnv('GOOGLE_TRANSLATE_API_KEY');
  const providedKey = process.env.I18N_KEY?.trim();
  const key = providedKey || toSlug(sourceValue);
  if (!key) {
    throw new Error('Unable to derive a valid key from I18N_VALUE. Provide I18N_KEY explicitly.');
  }

  const basePath = entityType === 'sub-category' ? 'flashes.subCategorySelector.subCategories' : 'flashes.categorySelector.categories';
  const fullPath = `${basePath}.${key}`;
  const sourceLang = TARGETS[sourceLocale];

  const updates = new Map();
  for (const locale of LOCALES) {
    if (locale === sourceLocale) {
      updates.set(locale, sourceValue);
      continue;
    }

    updates.set(
      locale,
      await translateWithGoogle({
        apiKey,
        sourceText: sourceValue,
        sourceLang,
        targetLang: TARGETS[locale]
      })
    );
  }

  let changed = false;
  for (const locale of LOCALES) {
    const filePath = path.join(I18N_DIR, `${locale}.json`);
    const raw = fs.readFileSync(filePath, 'utf8');
    const json = JSON.parse(raw);
    const nextValue = updates.get(locale);
    const currentValue = getNested(json, fullPath);

    if (currentValue === nextValue) {
      continue;
    }

    setNested(json, fullPath, nextValue);
    fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
    changed = true;
  }

  writeOutput('changed', changed ? 'true' : 'false');
  writeOutput('key', key);
  writeOutput('path', fullPath);
  console.log(`[i18n:auto] ${changed ? 'Updated' : 'No changes'} key ${fullPath}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
