import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { FlashCard } from './flash-card/flash-card';
import { FlashCatalogService } from '../../core/services/flash/flash-catalog.service';
import { FlashLightbox } from './flash-lightbox/flash-lightbox';
import { FlashRequestModal } from './flash-request-modal/flash-request-modal';
import { FlashRequestService } from '../../core/services/flash/flash-request.service';
import { Flash, FlashRequestPayload } from './flashes.model';
import { ScrambleTitleDirective } from '../../shared/directives/scramble-title.directive';
import { LoggerService } from '../../core/services/logger/logger.service';

@Component({
  selector: 'app-flashes',
  standalone: true,
  imports: [
    TranslatePipe,
    FlashCard,
    FlashLightbox,
    FlashRequestModal,
    ScrambleTitleDirective
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flashes.html',
  styleUrl: './flashes.sass'
})
export class Flashes implements OnInit {
  private static readonly MOBILE_BATCH_SIZE = 6;
  private static readonly DESKTOP_VIEW_ROWS = 2;

  private readonly flashCatalogService: FlashCatalogService = inject(FlashCatalogService);
  private readonly flashRequestService: FlashRequestService = inject(FlashRequestService);
  private readonly logger = inject(LoggerService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  protected readonly flashes = this.flashCatalogService.flashes;
  protected readonly isLoading = this.flashCatalogService.isLoading;
  protected readonly isMobileViewport = signal(false);
  protected readonly mobileVisibleCount = signal(Flashes.MOBILE_BATCH_SIZE);
  protected readonly desktopBatchSize = signal(Flashes.DESKTOP_VIEW_ROWS);
  protected readonly desktopPageIndex = signal(0);
  protected readonly displayedFlashes = computed(() => {
    const allFlashes = this.flashes();
    if (this.isMobileViewport()) {
      return allFlashes.slice(0, this.mobileVisibleCount());
    }

    const batchSize = this.desktopBatchSize();
    if (allFlashes.length <= batchSize) {
      return allFlashes;
    }

    const totalPages = Math.ceil(allFlashes.length / batchSize);
    const pageIndex = this.desktopPageIndex() % totalPages;
    const start = pageIndex * batchSize;

    return allFlashes.slice(start, start + batchSize);
  });
  protected readonly hasMoreMobileFlashes = computed(
    () => this.mobileVisibleCount() < this.flashes().length
  );
  protected readonly hasDesktopCarousel = computed(
    () => this.flashes().length > this.desktopBatchSize()
  );

  protected readonly lightboxFlash = signal<Flash | null>(null);
  protected readonly requestFlashTarget = signal<Flash | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly requestSucceeded = signal(false);
  @ViewChild('flashesGrid') private flashesGridRef?: ElementRef<HTMLElement>;

  ngOnInit(): void {
    this.updateViewportMode(true);
  }

  protected onImageSelected(flash: Flash): void {
    if (this.isMobileViewport()) {
      return;
    }
    this.lightboxFlash.set(flash);
  }

  protected onLightboxClosed(): void {
    this.lightboxFlash.set(null);
  }

  protected onRequestSelected(flash: Flash): void {
    this.submitError.set(null);
    this.requestFlashTarget.set(flash);
  }

  protected onRequestModalClosed(): void {
    if (this.submitting()) {
      return;
    }
    this.requestFlashTarget.set(null);
  }

  protected async onRequestSubmitted(payload: FlashRequestPayload): Promise<void> {
    const flash = this.requestFlashTarget();
    if (!flash || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.submitError.set(null);
    try {
      await this.flashRequestService.request(flash.id, payload);
      this.requestFlashTarget.set(null);
      this.requestSucceeded.set(true);
    } catch (error) {
      this.submitError.set('flashes.requestModal.errors.submitFailed');
      this.logger.error('Failed to submit flash request.', error);
    } finally {
      this.submitting.set(false);
    }
  }

  protected onSuccessModalClosed(): void {
    this.requestSucceeded.set(false);
  }

  protected onShowMore(): void {
    if (this.isMobileViewport()) {
      this.mobileVisibleCount.update((count) => count + Flashes.MOBILE_BATCH_SIZE);
      return;
    }

    const batchSize = this.desktopBatchSize();
    const totalFlashes = this.flashes().length;
    if (totalFlashes <= batchSize) {
      return;
    }

    const totalPages = Math.ceil(totalFlashes / batchSize);
    this.desktopPageIndex.update((index) => (index + 1) % totalPages);
    this.playDesktopPageTransition('next');
  }

  protected onShowPrevious(): void {
    if (this.isMobileViewport()) {
      return;
    }

    const batchSize = this.desktopBatchSize();
    const totalFlashes = this.flashes().length;
    if (totalFlashes <= batchSize) {
      return;
    }

    const totalPages = Math.ceil(totalFlashes / batchSize);
    this.desktopPageIndex.update((index) => (index - 1 + totalPages) % totalPages);
    this.playDesktopPageTransition('previous');
  }

  @HostListener('window:resize')
  protected onViewportResize(): void {
    this.updateViewportMode();
  }

  private updateViewportMode(forceResetVisibleCount = false): void {
    if (!this.isBrowser) {
      this.isMobileViewport.set(false);
      this.desktopBatchSize.set(this.currentDesktopBatchSize());
      this.desktopPageIndex.set(0);
      this.mobileVisibleCount.set(Flashes.MOBILE_BATCH_SIZE);
      return;
    }

    const isMobile =
      typeof globalThis.matchMedia === 'function'
        ? globalThis.matchMedia('(max-width: 768px)').matches
        : globalThis.innerWidth <= 768;
    const previousIsMobile = this.isMobileViewport();
    this.isMobileViewport.set(isMobile);
    const currentBatchSize = this.currentDesktopBatchSize();
    this.desktopBatchSize.set(currentBatchSize);

    if (forceResetVisibleCount || previousIsMobile !== isMobile) {
      this.desktopPageIndex.set(0);
      this.mobileVisibleCount.set(Flashes.MOBILE_BATCH_SIZE);
      return;
    }
  }

  private currentDesktopBatchSize(): number {
    if (!this.isBrowser) {
      return 5 * Flashes.DESKTOP_VIEW_ROWS;
    }

    const viewportWidth = globalThis.innerWidth;
    let columnCount = 5;
    if (viewportWidth <= 1200) {
      columnCount = 4;
    }
    if (viewportWidth <= 992) {
      columnCount = 3;
    }
    if (viewportWidth <= 820) {
      columnCount = 2;
    }

    return columnCount * Flashes.DESKTOP_VIEW_ROWS;
  }

  private playDesktopPageTransition(direction: 'next' | 'previous'): void {
    if (!this.isBrowser || this.isMobileViewport()) {
      return;
    }

    if (
      typeof globalThis.matchMedia === 'function' &&
      globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const offsetX = direction === 'next' ? 16 : -16;
    globalThis.requestAnimationFrame(() => {
      const grid = this.flashesGridRef?.nativeElement;
      if (!grid) {
        return;
      }

      grid.animate(
        [
          { opacity: 0.9, transform: `translateX(${offsetX}px)` },
          { opacity: 1, transform: 'translateX(0)' }
        ],
        {
          duration: 680,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      );

      Array.from(grid.children).forEach((card, index) => {
        (card as HTMLElement).animate(
          [
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ],
          {
            duration: 560,
            delay: Math.min(index * 44, 280),
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'both'
          }
        );
      });
    });
  }
}
