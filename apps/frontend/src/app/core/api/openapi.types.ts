export type { ApiErrorResponse } from '@mineli-ink/shared';

export type ApiSuccessResponse<T> = {
  success: true;
  data: T;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: 'client' | 'admin';
  phoneNumber?: string | null;
};

export type AuthPayload = {
  user: AuthUser;
};

export type GoogleAuthConfig = {
  clientId: string;
};

export type RegisterRequest = {
  name: string;
  email: string;
  password: string;
  phoneNumber?: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type GoogleLoginRequest = {
  idToken: string;
};

export type ForgotPasswordRequest = {
  email: string;
};

export type ResetPasswordRequest = {
  token: string;
  password: string;
};

export type ForgotPasswordResponse = {
  message: string;
};

export type ProductOrderIntent = 'requested' | 'purchased';

export type UpsertOrderRequest = {
  productId: string;
  intent?: ProductOrderIntent;
};

export type UserOrder = {
  id: string;
  productId: string;
  productName: string;
  productStatus: ProductStatus;
  intent: ProductOrderIntent;
  createdAt: string;
  updatedAt: string;
};

export type BookingSubmitResponse = {
  delivered: true;
};
export type ProductStatus = 'available' | 'reserved' | 'sold';

type ProductBase = {
  id: string;
  name: string;
  description?: string | null;
  imageUrls: string[];
  size: string;
  price: number;
  status: ProductStatus;
};

export type FlashStatus = ProductStatus;

export type Flash = ProductBase;

export type FlashRequestPayload = {
  name: string;
  email: string;
  phoneNumber: string;
  availabilityYear: number;
  availabilityMonths: number[];
  availabilityWeekdays: (2 | 3 | 5 | 6)[];
  availabilityDayPeriods: ('morning' | 'afternoon')[];
  description?: string;
};

export type FlashRequestResponse = {
  delivered: true;
};

export type InstagramGalleryPost = {
  id: string;
  permalink: string;
  imageUrl: string;
  caption: string | null;
  postedAt: string | null;
};

export type GooglePlaceReview = {
  authorName: string;
  rating: number;
  comment: string;
  relativeTimeDescription: string;
  publishedAt: string | null;
  commentImageUrl: string | null;
};

export type GooglePlaceReviewsPayload = {
  placeName: string;
  placeRating: number | null;
  totalRatings: number | null;
  monthlyUsage: {
    limit: number;
    used: number;
    remaining: number;
    month: string;
  };
  reviews: GooglePlaceReview[];
};

export type AdminCategory = {
  id: string;
  name: string;
};

export type AdminProductStatus = ProductStatus;

export type AdminProduct = ProductBase & {
  category: AdminCategory;
  subCategoryNames: string[];
  createdAt: string;
  updatedAt: string;
};

export type UpsertAdminProductRequest = {
  name: string;
  description?: string | null;
  imageUrls: string[];
  size: string;
  price: number;
  status: AdminProductStatus;
  categoryId: string;
  subCategoryNames: string[];
};
