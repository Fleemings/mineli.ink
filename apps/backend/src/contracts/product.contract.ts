import { z } from 'zod';

export const productStatusSchema = z.enum(['available', 'reserved', 'sold']);

export type ProductStatus = z.infer<typeof productStatusSchema>;
