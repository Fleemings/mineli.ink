import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { ScrambleTitleDirective } from '../../shared/directives/scramble-title.directive';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { GooglePlaceReviewsService } from '../../core/services/google-place-reviews/google-place-reviews.service';
import { GooglePlaceReview } from '../../core/api/openapi.types';
import { clampSlideIndex } from '../../shared/utils/carousel.utils';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';

const REVIEWS_PER_SLIDE = 3;

function chunkReviews(
  reviews: readonly GooglePlaceReview[],
  chunkSize: number
): GooglePlaceReview[][] {
  const chunks: GooglePlaceReview[][] = [];
  for (let index = 0; index < reviews.length; index += chunkSize) {
    chunks.push(reviews.slice(index, index + chunkSize));
  }
  return chunks;
}

@Component({
  selector: 'app-reviews',
  standalone: true,
  imports: [ScrambleTitleDirective, TranslatePipe, LoadingSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reviews.html',
  styleUrl: './reviews.sass'
})
export class Reviews {
  private readonly reviewsService = inject(GooglePlaceReviewsService);
  private readonly currentSlideIndexSignal = signal(0);

  protected readonly isLoading = this.reviewsService.isLoading;
  protected readonly placeRating = this.reviewsService.placeRating;
  protected readonly totalRatings = this.reviewsService.totalRatings;
  protected readonly reviews = this.reviewsService.reviews;

  protected readonly reviewSlides = computed(() => chunkReviews(this.reviews(), REVIEWS_PER_SLIDE));
  protected readonly totalSlides = computed(() => this.reviewSlides().length);

  protected readonly canGoPrevious = computed(() => this.currentSlideIndexSignal() > 0);
  protected readonly canGoNext = computed(
    () => this.currentSlideIndexSignal() < this.totalSlides() - 1
  );

  constructor() {
    effect(() => {
      const total = this.totalSlides();
      const current = this.currentSlideIndexSignal();
      const clampedIndex = clampSlideIndex(current, total);
      if (current !== clampedIndex) {
        this.currentSlideIndexSignal.set(clampedIndex);
      }
    });
  }

  protected getTrackTransform(): string {
    return `translateX(-${this.currentSlideIndexSignal() * 100}%)`;
  }

  protected onPrevious(): void {
    if (!this.canGoPrevious()) {
      return;
    }

    this.currentSlideIndexSignal.update((value) => value - 1);
  }

  protected onNext(): void {
    if (!this.canGoNext()) {
      return;
    }

    this.currentSlideIndexSignal.update((value) => value + 1);
  }

  protected starArray(rating: number): number[] {
    const rounded = Math.max(0, Math.min(5, Math.round(rating)));
    return Array.from({ length: rounded }, (_, index) => index);
  }
}
