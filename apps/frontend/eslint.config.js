import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import angularPlugin from "@angular-eslint/eslint-plugin";
import angularTemplatePlugin from "@angular-eslint/eslint-plugin-template";
import unusedImportsPlugin from "eslint-plugin-unused-imports";
import angularTemplateParser from "@angular-eslint/template-parser";

export default [
  {
    ignores: ['node_modules', 'dist', 'build', '.angular']
  },
  // ESLint JS recommended
  js.configs.recommended,
  // TypeScript ESLint recommended
  ...tseslint.configs.recommended,
  // TypeScript files
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        sourceType: 'module'
      }
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      'unused-imports': unusedImportsPlugin,
      '@angular-eslint': angularPlugin
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
      ],
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-duplicate-imports': ['error'],
      'unused-imports/no-unused-imports': 'error',
      '@angular-eslint/prefer-on-push-component-change-detection': 'error'
    }
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { globals: globals.browser }
  },
  {
    files: ['**/*.js'],
    languageOptions: { globals: globals.nodeBuiltin }
  },
  {
    files: ['**/*.spec.ts', '**/*.test.ts', 'src/app/core/api/openapi.types.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off'
    }
  },
  // Angular template files (component templates only)
  {
    files: ['**/*.html'],
    ignores: ['src/index.html'],
    languageOptions: {
      parser: angularTemplateParser
    },
    plugins: {
      '@angular-eslint/template': angularTemplatePlugin
    },
    rules: {}
  }
];
