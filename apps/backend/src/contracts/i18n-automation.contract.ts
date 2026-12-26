import { z } from 'zod';

export const i18nAutomationEntityTypeSchema = z.enum(['sub-category', 'category']);
export const i18nAutomationSourceLocaleSchema = z.enum(['pt-BR', 'en-GB', 'es-MX']);

export const i18nAutomationTriggerSchema = z.object({
    entityType: i18nAutomationEntityTypeSchema,
    value: z.string().trim().min(1).max(120),
    key: z.string().trim().regex(/^[a-z0-9_][a-z0-9_-]*$/i).max(120).optional(),
    sourceLocale: i18nAutomationSourceLocaleSchema.default('pt-BR'),
});

export const i18nAutomationTriggerResponseSchema = z.object({
    dispatched: z.literal(true),
});

export type I18nAutomationTriggerPayload = z.infer<typeof i18nAutomationTriggerSchema>;
