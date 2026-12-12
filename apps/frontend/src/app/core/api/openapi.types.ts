export type ValidationError = {
  field: string;
  message: string;
};

export type ApiErrorResponse = {
  success: false;
  error: string;
  errors?: ValidationError[];
};

export type ApiSuccessResponse<T> = {
  success: true;
  data: T;
};

export type AuthUser = {
  name: string;
  email: string;
  password: string | null;
  phoneNumber?: string | null;
};

export type AuthPayload = {
  token: string;
  user: AuthUser;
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

export type BookingSubmitResponse = {
  delivered: true;
};

export type BookingSubmitRequest = {
  name: string;
  email: string;
  placement: string;
  approximateSize: string;
  likedWorkReason: string;
  availabilityYear: number;
  availabilityMonths: number[];
  availabilityWeekdays: number[];
};

export type FlashStatus = 'available' | 'reserved' | 'sold';

export type Flash = {
  id: string;
  name: string;
  description?: string | null;
  imageUrls: string[];
  size: string;
  price: number;
  status: FlashStatus;
};

export type FlashRequestPayload = {
  name: string;
  email: string;
  phoneNumber: string;
  availabilityYear: number;
  availabilityMonths: number[];
  availabilityWeekdays: number[];
  availabilityDayPeriods: string[];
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
