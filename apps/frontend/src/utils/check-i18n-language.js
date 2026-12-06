#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const I18N_DIR = path.resolve(__dirname, '../app/assets/i18n');
const FILES = {
  pt: 'pt-BR.json',
  en: 'en-GB.json',
  es: 'es-MX.json'
};

const TOKENS = {
  pt: new Set([
    'de',
    'para',
    'com',
    'você',
    'seu',
    'sua',
    'não',
    'por',
    'favor',
    'enviar',
    'mês',
    'disponibilidade',
    'imagem',
    'carregando',
    'fechar',
    'próximo',
    'anterior',
    'tatuagem'
  ]),
  en: new Set([
    'the',
    'and',
    'you',
    'your',
    'please',
    'send',
    'close',
    'next',
    'previous',
    'loading',
    'available',
    'request',
    'month',
    'image',
    'images',
    'book',
    'quote',
    'works'
  ]),
  es: new Set([
    'de',
    'para',
    'con',
    'por',
    'favor',
    'tu',
    'tú',
    'no',
    'enviar',
    'cerrar',
    'siguiente',
    'anterior',
    'mes',
    'imagen',
    'imágenes',
    'disponible',
    'solicitud',
    'presupuesto'
  ])
};

const DIACRITIC_HINTS = {
  pt: /[ãõâêôçáéíóúà]/i,
  es: /[ñ¡¿áéíóúü]/i
};

function logInfo(message) {
  console.log(`[i18n:language] ${message}`);
}

function logError(message) {
  console.error(`[i18n:language] ${message}`);
}

function flattenLeafKeys(obj, prefix = '', out = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    out[prefix] = obj;
    return out;
  }

  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    flattenLeafKeys(value, next, out);
  }
  return out;
}

function tokenize(value) {
  return String(value)
    .toLowerCase()
    .replace(/\{[^}]+\}/g, ' ')
    .replace(/[^a-zà-ÿ0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function languageScore(value, lang) {
  const tokens = tokenize(value);
  let score = 0;
  for (const token of tokens) {
    if (TOKENS[lang].has(token)) {
      score += 1;
    }
  }

  if (lang in DIACRITIC_HINTS && DIACRITIC_HINTS[lang].test(value)) {
    score += 1;
  }

  return score;
}

function shouldAnalyzeValue(value) {
  if (typeof value !== 'string') {
    return false;
  }

  const trimmed = value.trim();
  if (trimmed.length < 12) {
    return false;
  }

  const wordCount = tokenize(trimmed).length;
  return wordCount >= 3;
}

function isLikelyWrongLanguage(current, expectedLang, allValues) {
  if (!shouldAnalyzeValue(current)) {
    return null;
  }

  const expectedScore = languageScore(current, expectedLang);
  const otherLangs = ['pt', 'en', 'es'].filter((lang) => lang !== expectedLang);
  const rankedOthers = otherLangs
    .map((lang) => ({ lang, score: languageScore(current, lang) }))
    .sort((a, b) => b.score - a.score);

  const bestOther = rankedOthers[0];
  if (!bestOther) {
    return null;
  }

  const sameAsOther = otherLangs.some((lang) => {
    const otherValue = allValues[lang];
    return typeof otherValue === 'string' && otherValue.trim() === current.trim();
  });

  if (sameAsOther && bestOther.score >= expectedScore) {
    return `value is identical to another locale and does not look ${expectedLang.toUpperCase()}`;
  }

  if (expectedScore === 0 && bestOther.score >= 2) {
    return `value looks closer to ${bestOther.lang.toUpperCase()} than ${expectedLang.toUpperCase()}`;
  }

  if (bestOther.score - expectedScore >= 2 && bestOther.score >= 3) {
    return `value looks closer to ${bestOther.lang.toUpperCase()} than ${expectedLang.toUpperCase()}`;
  }

  return null;
}

function readLocale(fileName) {
  const absolutePath = path.join(I18N_DIR, fileName);
  const raw = fs.readFileSync(absolutePath, 'utf8');
  return flattenLeafKeys(JSON.parse(raw));
}

function main() {
  logInfo(
    `Checking locale-language consistency for: ${Object.values(FILES)
      .map((file) => path.relative(I18N_DIR, path.join(I18N_DIR, file)))
      .join(', ')}`
  );

  const locales = {
    pt: readLocale(FILES.pt),
    en: readLocale(FILES.en),
    es: readLocale(FILES.es)
  };

  const allKeys = new Set([
    ...Object.keys(locales.pt),
    ...Object.keys(locales.en),
    ...Object.keys(locales.es)
  ]);

  const issues = [];

  for (const key of allKeys) {
    const values = {
      pt: locales.pt[key],
      en: locales.en[key],
      es: locales.es[key]
    };

    for (const lang of ['pt', 'en', 'es']) {
      const value = values[lang];
      if (typeof value !== 'string') {
        continue;
      }

      const reason = isLikelyWrongLanguage(value, lang, values);
      if (reason) {
        issues.push({
          key,
          lang,
          reason,
          value
        });
      }
    }
  }

  if (issues.length > 0) {
    logError(`Likely wrong-language i18n values found (${issues.length}).`);
    for (const issue of issues) {
      console.error(`  - [${issue.lang}] ${issue.key}`);
      console.error(`    reason: ${issue.reason}`);
      console.error(`    value: ${issue.value}`);
    }
    logError('Review the keys above and replace copied/mismatched translations.');
    process.exit(1);
  }

  logInfo(`✅ i18n language consistency passed (${allKeys.size} keys checked across PT/EN/ES).`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
