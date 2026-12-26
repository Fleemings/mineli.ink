import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';

import { GooglePlaceReview, GooglePlaceReviewsPayload } from '../../core/api/openapi.types';
import { GooglePlaceReviewsService } from '../../core/services/google-place-reviews/google-place-reviews.service';
import { Reviews } from './reviews';

function createReview(index: number): GooglePlaceReview {
  return {
    authorName: `Author ${index}`,
    rating: 5,
    comment: `Amazing work ${index}`,
    relativeTimeDescription: `${index} week ago`,
    publishedAt: null,
    commentImageUrl: null
  };
}

describe('Reviews', () => {
  let fixture: ComponentFixture<Reviews>;
  const isLoadingSignal = signal(false);
  const payloadSignal = signal<GooglePlaceReviewsPayload | null>(null);

  beforeEach(async () => {
    isLoadingSignal.set(false);
    payloadSignal.set(null);

    await TestBed.configureTestingModule({
      imports: [Reviews],
      providers: [
        {
          provide: GooglePlaceReviewsService,
          useValue: {
            isLoading: isLoadingSignal,
            payload: computed(() => payloadSignal()),
            reviews: computed(() => payloadSignal()?.reviews ?? []),
            placeName: computed(() => payloadSignal()?.placeName ?? ''),
            placeRating: computed(() => payloadSignal()?.placeRating ?? null),
            totalRatings: computed(() => payloadSignal()?.totalRatings ?? null)
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Reviews);
  });

  it('creates and renders loading state', () => {
    isLoadingSignal.set(true);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.reviews__status')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[role="status"] .spinner-border')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('[role="status"] .visually-hidden').textContent.trim()
    ).toBeTruthy();
  });

  it('renders empty state when there are no reviews', () => {
    payloadSignal.set({
      placeName: 'Mineli Silva Tattoo',
      placeRating: 4.9,
      totalRatings: 90,
      monthlyUsage: { limit: 900, used: 1, remaining: 899, month: '2026-12' },
      reviews: []
    });

    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.reviews__status')).toBeTruthy();
  });

  it('renders cards and enables carousel navigation with multiple slides', () => {
    payloadSignal.set({
      placeName: 'Mineli Silva Tattoo',
      placeRating: 4.9,
      totalRatings: 90,
      monthlyUsage: { limit: 900, used: 1, remaining: 899, month: '2026-12' },
      reviews: Array.from({ length: 4 }, (_, index) => createReview(index + 1))
    });

    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.reviews__card');
    const arrows = fixture.nativeElement.querySelectorAll(
      '.reviews__arrow'
    ) as NodeListOf<HTMLButtonElement>;
    const track = fixture.nativeElement.querySelector('.reviews__track') as HTMLElement;

    expect(cards.length).toBeGreaterThan(0);
    expect(arrows).toHaveLength(2);
    expect(track.style.transform).toBe('translateX(-0%)');

    arrows[1].click();
    fixture.detectChanges();
    expect(track.style.transform).toBe('translateX(-100%)');
  });
});
