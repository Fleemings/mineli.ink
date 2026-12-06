#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '..');
const APP_ROOT = path.join(SRC_ROOT, 'app');
const I18N_DIR = path.join(APP_ROOT, 'assets', 'i18n');

function logInfo(message) {
  console.log(`[i18n:check] ${message}`);
}

function logError(message) {
  console.error(`[i18n:check] ${message}`);
}

function normalize(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function listFolderNames(rootDir) {
  const folderNames = new Set();

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      if (entry.name.startsWith('.')) {
        continue;
      }

      const fullPath = path.join(currentDir, entry.name);
      folderNames.add(entry.name);
      walk(fullPath);
    }
  }

  walk(rootDir);
  return [...folderNames].sort((a, b) => a.localeCompare(b));
}

function folderMatchForKey(key, sortedFolderNames) {
  const keyNorm = normalize(key);
  for (const folderName of sortedFolderNames) {
    const folderNorm = normalize(folderName);
    if (
      folderNorm.length > 0 &&
      (keyNorm === folderNorm || keyNorm.includes(folderNorm) || folderNorm.includes(keyNorm))
    ) {
      return folderName;
    }
  }

  return null;
}

function reorderTopLevelKeysByFolder(objectValue, sortedFolderNames) {
  const keys = Object.keys(objectValue);
  const sortedKeys = [...keys].sort((left, right) => {
    const leftMatch = folderMatchForKey(left, sortedFolderNames);
    const rightMatch = folderMatchForKey(right, sortedFolderNames);

    if (leftMatch && rightMatch) {
      const folderOrder = leftMatch.localeCompare(rightMatch);
      if (folderOrder !== 0) {
        return folderOrder;
      }
    } else if (leftMatch && !rightMatch) {
      return -1;
    } else if (!leftMatch && rightMatch) {
      return 1;
    }

    return left.localeCompare(right);
  });

  const reordered = {};
  for (const key of sortedKeys) {
    reordered[key] = objectValue[key];
  }
  return reordered;
}

function flattenKeyPaths(objectValue, prefix = '', output = new Set()) {
  if (!objectValue || typeof objectValue !== 'object' || Array.isArray(objectValue)) {
    if (prefix) {
      output.add(prefix);
    }
    return output;
  }

  const entries = Object.entries(objectValue);
  if (entries.length === 0 && prefix) {
    output.add(prefix);
    return output;
  }

  for (const [key, value] of entries) {
    const nextPrefix = prefix ? `${prefix}.${key}` : key;
    flattenKeyPaths(value, nextPrefix, output);
  }

  return output;
}

function hasKeyPath(objectValue, keyPath) {
  const parts = keyPath.split('.');
  let current = objectValue;

  for (const part of parts) {
    if (!current || typeof current !== 'object' || !(part in current)) {
      return false;
    }
    current = current[part];
  }

  return true;
}

function main() {
  logInfo(`Validating i18n directory: ${path.relative(SRC_ROOT, I18N_DIR)}`);

  if (!fs.existsSync(I18N_DIR)) {
    throw new Error(`i18n directory not found: ${I18N_DIR}`);
  }

  const i18nFiles = fs
    .readdirSync(I18N_DIR)
    .filter((fileName) => fileName.endsWith('.json'))
    .sort((a, b) => a.localeCompare(b));

  if (i18nFiles.length === 0) {
    throw new Error(`No i18n JSON files found in: ${I18N_DIR}`);
  }

  const sortedFolderNames = listFolderNames(APP_ROOT);
  logInfo(`Found ${i18nFiles.length} locale files and ${sortedFolderNames.length} app folders.`);

  const parsedByFile = new Map();
  let reorderedCount = 0;

  for (const fileName of i18nFiles) {
    const absolutePath = path.join(I18N_DIR, fileName);
    const raw = fs.readFileSync(absolutePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`Expected top-level object in ${fileName}`);
    }

    const reordered = reorderTopLevelKeysByFolder(parsed, sortedFolderNames);
    const nextRaw = `${JSON.stringify(reordered, null, 2)}\n`;

    if (nextRaw !== raw) {
      fs.writeFileSync(absolutePath, nextRaw, 'utf8');
      reorderedCount += 1;
      logInfo(`Reordered top-level keys: ${fileName}`);
    }

    parsedByFile.set(fileName, reordered);
  }

  const allKeyPaths = new Set();
  for (const parsed of parsedByFile.values()) {
    for (const keyPath of flattenKeyPaths(parsed)) {
      allKeyPaths.add(keyPath);
    }
  }

  const missingByFile = new Map();
  for (const fileName of i18nFiles) {
    const parsed = parsedByFile.get(fileName);
    const missing = [];
    for (const keyPath of allKeyPaths) {
      if (!hasKeyPath(parsed, keyPath)) {
        missing.push(keyPath);
      }
    }

    if (missing.length > 0) {
      missingByFile.set(fileName, missing.sort((a, b) => a.localeCompare(b)));
    }
  }

  if (missingByFile.size > 0) {
    logError('Missing translation keys detected.');
    for (const [fileName, missing] of missingByFile.entries()) {
      console.error(`\n  - ${fileName} (${missing.length})`);
      for (const keyPath of missing) {
        console.error(`    • ${keyPath}`);
      }
    }
    logError('Add the missing keys to every locale file and run the check again.');
    process.exit(1);
  }

  logInfo(
    `✅ i18n validation passed for ${i18nFiles.length} files. Reordered files: ${reorderedCount}.`
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
