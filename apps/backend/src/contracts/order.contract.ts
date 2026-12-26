import { z } from 'zod';
import { productStatusSchema } from './product.contract';

export const productOrderIntentSchema = z.enum(['requested', 'purchased']);

export const upsertOrderSchema = z.object({
    productId: z.string().min(1),
    intent: productOrderIntentSchema.default('requested'),
});

export const userOrderSchema = z.object({
    id: z.string().min(1),
    productId: z.string().min(1),
    productName: z.string().min(1),
    productStatus: productStatusSchema,
    intent: productOrderIntentSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
});

export const userOrderListSchema = z.array(userOrderSchema);

export type ProductOrderIntent = z.infer<typeof productOrderIntentSchema>;
export type UpsertOrderRequest = z.infer<typeof upsertOrderSchema>;
export type UserOrder = z.infer<typeof userOrderSchema>;
