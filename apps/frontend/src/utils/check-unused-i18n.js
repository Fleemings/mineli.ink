#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '..');
const APP_ROOT = path.join(SRC_ROOT, 'app');
const I18N_PATH = path.join(APP_ROOT, 'assets', 'i18n', 'pt-BR.json');

const CODE_EXTENSIONS = new Set(['.ts', '.html']);
const IGNORED_DIRECTORIES = new Set([
  'assets',
  'node_modules',
  'dist',
  '.angular',
  'coverage'
]);

function logInfo(message) {
  console.log(`[i18n:unused] ${message}`);
}

function logError(message) {
  console.error(`[i18n:unused] ${message}`);
}

function flattenLeafKeys(objectValue, prefix = '', output = []) {
  if (!objectValue || typeof objectValue !== 'object' || Array.isArray(objectValue)) {
    if (prefix) {
      output.push(prefix);
    }
    return output;
  }

  for (const [key, value] of Object.entries(objectValue)) {
    const next = prefix ? `${prefix}.${key}` : key;
    flattenLeafKeys(value, next, output);
  }

  return output;
}

function collectSourceFiles(rootDir) {
  const files = [];

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) {
        continue;
      }

      const absolutePath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.has(entry.name)) {
          continue;
        }
        walk(absolutePath);
        continue;
      }

      if (CODE_EXTENSIONS.has(path.extname(entry.name))) {
        files.push(absolutePath);
      }
    }
  }

  walk(rootDir);
  return files;
}

function isKeyUsedInContent(key, content) {
  if (
    content.includes(`'${key}'`) ||
    content.includes(`"${key}"`) ||
    content.includes(`\`${key}\``)
  ) {
    return true;
  }

  const segments = key.split('.');
  for (let index = segments.length - 1; index > 0; index -= 1) {
    const prefix = segments.slice(0, index).join('.');
    const prefixWithDot = `${prefix}.`;
    if (
      content.includes(`'${prefix}'`) ||
      content.includes(`"${prefix}"`) ||
      content.includes(`\`${prefix}\``) ||
      content.includes(`'${prefixWithDot}'`) ||
      content.includes(`"${prefixWithDot}"`) ||
      content.includes(`\`${prefixWithDot}\``) ||
      content.includes(`${prefixWithDot}\${`) ||
      content.includes(prefixWithDot)
    ) {
      return true;
    }
  }

  return false;
}

function main() {
  logInfo(`Scanning i18n base file: ${path.relative(SRC_ROOT, I18N_PATH)}`);

  if (!fs.existsSync(I18N_PATH)) {
    throw new Error(`Base i18n file not found: ${I18N_PATH}`);
  }

  const baseI18n = JSON.parse(fs.readFileSync(I18N_PATH, 'utf8'));
  const keys = flattenLeafKeys(baseI18n).sort((a, b) => a.localeCompare(b));

  const sourceFiles = collectSourceFiles(APP_ROOT);
  logInfo(`Scanning ${sourceFiles.length} source files (${[...CODE_EXTENSIONS].join(', ')})`);
  const allSource = sourceFiles
    .map((filePath) => fs.readFileSync(filePath, 'utf8'))
    .join('\n');

  const unused = keys.filter((key) => !isKeyUsedInContent(key, allSource));

  if (unused.length > 0) {
    logError(`Unused i18n keys found (${unused.length}).`);
    for (const key of unused) {
      console.error(`  - ${key}`);
    }
    logError('Remove dead keys or reference them in templates/TS files before committing.');
    process.exit(1);
  }

  logInfo(`✅ No unused i18n keys found (${keys.length} keys checked).`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
