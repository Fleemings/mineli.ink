import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { InstagramGalleryService } from '../../core/services/instagram-gallery/instagram-gallery.service';
import { InstagramGalleryPost } from '../../core/api/openapi.types';
import { ScrambleTitleDirective } from '../../shared/directives/scramble-title.directive';
import { clampSlideIndex } from '../../shared/utils/carousel.utils';
import { SwipeNavigationDirective } from '../../shared/directives/swipe-navigation.directive';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';

const INSTAGRAM_DISPLAY_LIMIT = 30;
const POSTS_PER_SLIDE = 17;
const GALLERY_CARD_VARIANTS = [
  'tall',
  'portrait',
  'square',
  'wide',
  'square',
  'portrait',
  'tall',
  'square',
  'wide',
  'square',
  'portrait',
  'square',
  'tall',
  'portrait',
  'wide',
  'square',
  'portrait'
] as const;

type GalleryCardVariant = (typeof GALLERY_CARD_VARIANTS)[number];

function chunkPosts(posts: readonly InstagramGalleryPost[]): InstagramGalleryPost[][] {
  const chunks: InstagramGalleryPost[][] = [];
  for (let index = 0; index < posts.length; index += POSTS_PER_SLIDE) {
    chunks.push(posts.slice(index, index + POSTS_PER_SLIDE));
  }
  return chunks;
}

function padPostsForFullSlides(posts: readonly InstagramGalleryPost[]): InstagramGalleryPost[] {
  if (posts.length === 0) {
    return [];
  }

  const slideCount = Math.ceil(posts.length / POSTS_PER_SLIDE);
  const targetCount = slideCount * POSTS_PER_SLIDE;
  if (posts.length === targetCount) {
    return [...posts];
  }

  const padded = [...posts];
  let index = 0;
  while (padded.length < targetCount) {
    const source = posts[index % posts.length];
    padded.push({
      ...source,
      id: `${source.id}--repeat-${index + 1}`
    });
    index += 1;
  }

  return padded;
}

function ensureThirtyPosts(posts: readonly InstagramGalleryPost[]): InstagramGalleryPost[] {
  const limited = posts.slice(0, INSTAGRAM_DISPLAY_LIMIT);
  if (limited.length === 0 || limited.length === INSTAGRAM_DISPLAY_LIMIT) {
    return [...limited];
  }

  const filled = [...limited];
  let index = 0;
  while (filled.length < INSTAGRAM_DISPLAY_LIMIT) {
    const source = limited[index % limited.length];
    filled.push({
      ...source,
      id: `${source.id}--loop-${index + 1}`
    });
    index += 1;
  }

  return filled;
}

@Component({
  selector: 'app-landing-art-gallery',
  standalone: true,
  imports: [TranslatePipe, ScrambleTitleDirective, SwipeNavigationDirective, LoadingSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-art-gallery.html',
  styleUrl: './landing-art-gallery.sass'
})
export class LandingArtGallery {
  private readonly instagramGalleryService = inject(InstagramGalleryService);
  private readonly currentSlideIndexSignal = signal(0);
  protected readonly currentSlideIndex = this.currentSlideIndexSignal.asReadonly();
  protected readonly dragOffset = signal(0);

  protected readonly galleryIsLoading = this.instagramGalleryService.isLoading;
  protected readonly gallerySlides = computed(() =>
    chunkPosts(padPostsForFullSlides(ensureThirtyPosts(this.instagramGalleryService.posts())))
  );
  protected readonly postsPerSlide = POSTS_PER_SLIDE;
  protected readonly totalSlides = computed(() => this.gallerySlides().length);
  protected readonly canGoPreviousSlide = computed(() => this.currentSlideIndexSignal() > 0);
  protected readonly canGoNextSlide = computed(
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

  protected onPreviousSlide(): void {
    if (!this.canGoPreviousSlide()) {
      return;
    }
    this.currentSlideIndexSignal.update((value) => value - 1);
  }

  protected onNextSlide(): void {
    if (!this.canGoNextSlide()) {
      return;
    }
    this.currentSlideIndexSignal.update((value) => value + 1);
  }

  protected galleryTrackTransform(): string {
    if (this.dragOffset() === 0) return `translateX(-${this.currentSlideIndexSignal() * 100}%)`;
    return `translateX(calc(-${this.currentSlideIndexSignal() * 100}% + ${this.dragOffset()}px))`;
  }

  protected onSwipeOffset(offset: number): void {
    this.dragOffset.set(
      (offset > 0 && !this.canGoPreviousSlide()) || (offset < 0 && !this.canGoNextSlide())
        ? 0
        : offset
    );
  }

  protected galleryCardVariantClass(slideLocalIndex: number): string {
    const variant: GalleryCardVariant =
      GALLERY_CARD_VARIANTS[slideLocalIndex % GALLERY_CARD_VARIANTS.length];
    return `landing-area__gallery-card--${variant}`;
  }

  protected galleryImageAlt(post: InstagramGalleryPost, oneBasedIndex: number): string {
    return post.caption ?? `Instagram post ${oneBasedIndex}`;
  }
}
