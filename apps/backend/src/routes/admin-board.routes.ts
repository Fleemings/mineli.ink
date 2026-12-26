import { Router, Response, NextFunction } from 'express';
import multer from 'multer';
import { VALIDATION_ERROR_CODES } from '@mineli-ink/shared';
import {
    ValidationFailedError,
    apiSuccessResponseSchema,
    categoryListSchema,
    categorySchema,
    createCategorySchema,
    createSubCategorySchema,
    HTTP_STATUS,
    PRODUCT_IMAGE_MAX_SIZE_BYTES,
    productAdminListSchema,
    upsertProductAdminSchema,
    uploadedProductImageSchema,
} from '../contracts';
import { authMiddleware, authorizeRoles, validate, type AuthenticatedRequest } from '../middleware';
import { AdminBoardService } from '../services/admin-board/admin-board.service';
import { z } from 'zod';

const router = Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: PRODUCT_IMAGE_MAX_SIZE_BYTES + 1, files: 1, fields: 1, parts: 3, fieldSize: 1024 },
});
const adminBoardService = new AdminBoardService();

function uploadProductFile(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    upload.single('file')(req, res, (error: unknown) => {
        if (error instanceof multer.MulterError) {
            next(new ValidationFailedError([{
                field: 'file',
                code: error.code === 'LIMIT_FILE_SIZE' ? VALIDATION_ERROR_CODES.FILE_TOO_LARGE : VALIDATION_ERROR_CODES.FILE_UPLOAD_INVALID,
                message: 'Invalid file upload.',
            }]));
            return;
        }
        next(error);
    });
}

router.get(
    '/products',
    authMiddleware,
    authorizeRoles('admin'),
    async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const products = await adminBoardService.listProducts();
            const response = apiSuccessResponseSchema(productAdminListSchema).parse({
                success: true,
                data: products,
            });
            res.status(HTTP_STATUS.OK).json(response);
        } catch (error) {
            next(error);
        }
    },
);

router.post(
    '/products',
    authMiddleware,
    authorizeRoles('admin'),
    validate(upsertProductAdminSchema),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const payload = upsertProductAdminSchema.parse(req.body);
            await adminBoardService.createProduct(payload);
            res.status(HTTP_STATUS.CREATED).json({
                success: true,
                data: { saved: true },
            });
        } catch (error) {
            next(error);
        }
    },
);

router.patch(
    '/products/:productId',
    authMiddleware,
    authorizeRoles('admin'),
    validate(upsertProductAdminSchema),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const payload = upsertProductAdminSchema.parse(req.body);
            await adminBoardService.updateProduct(String(req.params.productId), payload);
            res.status(HTTP_STATUS.OK).json({
                success: true,
                data: { saved: true },
            });
        } catch (error) {
            next(error);
        }
    },
);

router.delete(
    '/products/:productId',
    authMiddleware,
    authorizeRoles('admin'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            await adminBoardService.deleteProduct(String(req.params.productId));
            res.status(HTTP_STATUS.OK).json({
                success: true,
                data: { deleted: true },
            });
        } catch (error) {
            next(error);
        }
    },
);

router.get(
    '/categories',
    authMiddleware,
    authorizeRoles('admin'),
    async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const categories = await adminBoardService.listCategories();
            const response = apiSuccessResponseSchema(categoryListSchema).parse({
                success: true,
                data: categories,
            });
            res.status(HTTP_STATUS.OK).json(response);
        } catch (error) {
            next(error);
        }
    },
);

router.post(
    '/categories',
    authMiddleware,
    authorizeRoles('admin'),
    validate(createCategorySchema),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const payload = createCategorySchema.parse(req.body);
            const category = await adminBoardService.createCategory(payload);
            const response = apiSuccessResponseSchema(categorySchema).parse({
                success: true,
                data: category,
            });
            res.status(HTTP_STATUS.CREATED).json(response);
        } catch (error) {
            next(error);
        }
    },
);

router.get(
    '/sub-categories',
    authMiddleware,
    authorizeRoles('admin'),
    async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const subCategories = await adminBoardService.listSubCategories();
            const response = apiSuccessResponseSchema(z.array(z.string().min(1))).parse({
                success: true,
                data: subCategories,
            });
            res.status(HTTP_STATUS.OK).json(response);
        } catch (error) {
            next(error);
        }
    },
);

router.post(
    '/sub-categories',
    authMiddleware,
    authorizeRoles('admin'),
    validate(createSubCategorySchema),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const payload = createSubCategorySchema.parse(req.body);
            const subCategory = await adminBoardService.createSubCategory(payload);
            const response = apiSuccessResponseSchema(z.object({ id: z.string().min(1), name: z.string().min(1) })).parse({
                success: true,
                data: subCategory,
            });
            res.status(HTTP_STATUS.CREATED).json(response);
        } catch (error) {
            next(error);
        }
    },
);

router.post(
    '/upload-image',
    authMiddleware,
    authorizeRoles('admin'),
    uploadProductFile,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const file = req.file;
            if (!file) {
                throw new ValidationFailedError([{ field: 'file', code: VALIDATION_ERROR_CODES.FILE_REQUIRED, message: 'File is required.' }]);
            }
            if (file.size > PRODUCT_IMAGE_MAX_SIZE_BYTES) {
                throw new ValidationFailedError([{ field: 'file', code: VALIDATION_ERROR_CODES.FILE_TOO_LARGE, message: 'Invalid file upload.' }]);
            }

            const category = String(req.body.category ?? '').trim();
            if (!category) {
                throw new ValidationFailedError([{ field: 'category', code: VALIDATION_ERROR_CODES.INVALID_INPUT, message: 'Category is required.' }]);
            }

            const uploaded = await adminBoardService.uploadProductImage({
                category,
                fileName: file.originalname,
                contentType: file.mimetype,
                bytes: file.buffer,
            });

            const response = apiSuccessResponseSchema(uploadedProductImageSchema).parse({
                success: true,
                data: uploaded,
            });
            res.status(HTTP_STATUS.CREATED).json(response);
        } catch (error) {
            next(error);
        }
    },
);

export default router;
