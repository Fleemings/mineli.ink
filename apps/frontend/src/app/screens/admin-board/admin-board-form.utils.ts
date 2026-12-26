import type {
  AdminProduct,
  ProductStatus,
  UpsertAdminProductRequest
} from '../../core/api/openapi.types';

export type ProductFormModel = {
  id: string | null;
  name: string;
  description: string;
  size: string;
  price: string;
  status: ProductStatus;
  categoryId: string;
  subCategoryNames: string[];
  imageUrls: string[];
};

export function createProductForm(product?: AdminProduct): ProductFormModel {
  return {
    id: product?.id ?? null,
    name: product?.name ?? '',
    description: product?.description ?? '',
    size: product?.size ?? '',
    price: product ? String(product.price) : '',
    status: product?.status ?? 'available',
    categoryId: product?.category.id ?? '',
    subCategoryNames: [...(product?.subCategoryNames ?? [])],
    imageUrls: [...(product?.imageUrls ?? [])]
  };
}

export function hasValidProductDetails(form: ProductFormModel): boolean {
  const price = Number(form.price);
  const hasRequiredText = Boolean(form.name.trim() && form.size.trim());
  const hasValidPrice = Boolean(form.price.trim()) && Number.isFinite(price) && price > 0;
  const hasValidStatus = (['available', 'reserved', 'sold'] as const).includes(form.status);

  return hasRequiredText && hasValidPrice && hasValidStatus;
}

export function buildProductRequest(
  form: ProductFormModel,
  categoryId: string,
  uploadedKeys: readonly string[],
  newSubCategoryName: string
): UpsertAdminProductRequest {
  const subCategoryNames = new Set(form.subCategoryNames);
  if (newSubCategoryName) {
    subCategoryNames.add(newSubCategoryName);
  }

  return {
    name: form.name.trim(),
    description: form.description.trim() || null,
    size: form.size.trim(),
    price: Number(form.price),
    status: form.status,
    categoryId,
    subCategoryNames: [...subCategoryNames],
    imageUrls: [...form.imageUrls, ...uploadedKeys]
  };
}
