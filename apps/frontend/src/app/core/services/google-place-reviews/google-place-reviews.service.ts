import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, resource } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse, GooglePlaceReviewsPayload } from '../../api/openapi.types';
import { LoggerService } from '../logger/logger.service';

@Injectable({
  providedIn: 'root'
})
export class GooglePlaceReviewsService {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(LoggerService);

  private readonly reviewsResource = resource<GooglePlaceReviewsPayload | null, void>({
    loader: async () => {
      if (!environment.enableGooglePlaceReviewsFetch) {
        return null;
      }

      try {
        const response = await firstValueFrom(
          this.http.get<ApiSuccessResponse<GooglePlaceReviewsPayload>>(
            `${environment.apiUrl}/google-place-reviews`
          )
        );
        return response?.data ?? null;
      } catch (error) {
        this.logger.error('Failed to load Google Place reviews.', error);
        return null;
      }
    }
  });

  readonly payload = computed(() => this.reviewsResource.value() ?? null);
  readonly reviews = computed(() => this.payload()?.reviews ?? []);
  readonly placeName = computed(() => this.payload()?.placeName ?? '');
  readonly placeRating = computed(() => this.payload()?.placeRating ?? null);
  readonly totalRatings = computed(() => this.payload()?.totalRatings ?? null);
  readonly isLoading = this.reviewsResource.isLoading;
}
