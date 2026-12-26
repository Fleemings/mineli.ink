import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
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
import { AuthService } from '../../core/services/auth/auth.service';
import { OrderService } from '../../core/services/order/order.service';
import {
  DesignSubCategorySelector,
  SubCategoryOption
} from './design-sub-category-selector/design-sub-category-selector';
import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { readApiError, type ApiErrorDetailView } from '../../core/api/api-error.utils';

@Component({
  selector: 'app-flashes',
  standalone: true,
  imports: [
    TranslatePipe,
    LoadingSpinner,
    FlashCard,
    FlashLightbox,
    FlashRequestModal,
    ScrambleTitleDirective,
    DesignSubCategorySelector
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flashes.html',
  styleUrl: './flashes.sass'
})
export class Flashes implements OnInit {
  private static readonly MOBILE_PAGE_SIZE = 4;
  private static readonly DEFAULT_SUB_CATEGORY_OPTIONS = [
    'Botanica',
    'Criaturas',
    'borboletas',
    'Oceano'
  ] as const;
  private backToTopTriggerY: number | null = null;

  private readonly flashCatalogService: FlashCatalogService = inject(FlashCatalogService);
  private readonly flashRequestService: FlashRequestService = inject(FlashRequestService);
  private readonly sectionNavigation = inject(SectionNavigationService);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly logger = inject(LoggerService);
  private readonly auth = inject(AuthService);
  private readonly orderService = inject(OrderService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  protected readonly subCategoryOptions = signal<readonly SubCategoryOption[]>([]);
  protected readonly selectedSubCategory = signal<string | null>(null);
  protected readonly allFlashes = signal<Flash[]>([]);
  protected readonly initialCount = signal(Flashes.MOBILE_PAGE_SIZE);
  private readonly visiblePages = signal(1);
  protected readonly visibleCount = computed(() => this.initialCount() * this.visiblePages());
  protected readonly isLoading = signal(true);
  protected readonly isMobileViewport = signal(false);
  protected readonly showBackToTopArrow = signal(false);
  protected readonly displayedFlashes = computed(() =>
    this.allFlashes().slice(0, this.visibleCount())
  );
  protected readonly hasMoreFlashes = computed(
    () => this.visibleCount() < this.allFlashes().length
  );
  protected readonly canShowLess = computed(
    () => !this.hasMoreFlashes() && this.allFlashes().length > this.initialCount()
  );

  protected readonly lightboxFlash = signal<Flash | null>(null);
  protected readonly requestFlashTarget = signal<Flash | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly submitErrorDetails = signal<ApiErrorDetailView[]>([]);

  ngOnInit(): void {
    this.updateViewportMode();
    void this.loadSubCategoryOptions();
    void this.loadFlashes(null);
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
    this.submitErrorDetails.set([]);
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
    this.submitErrorDetails.set([]);
    try {
      await this.flashRequestService.request(flash.id, payload);
      this.requestFlashTarget.set(null);
      if (this.auth.isAuthenticated()) {
        try {
          await this.orderService.save({
            productId: flash.id,
            intent: 'requested'
          });
        } catch (error) {
          this.logger.error('Failed to save the flash order.', error);
        }
      }
    } catch (error) {
      const apiError = readApiError(error);
      this.submitError.set(apiError.messageKey);
      this.submitErrorDetails.set(apiError.details);
      this.logger.error('Failed to submit flash request.', error);
    } finally {
      this.submitting.set(false);
    }
  }

  protected onSubCategorySelected(subCategory: string | null): void {
    this.selectedSubCategory.set(subCategory);
    this.lightboxFlash.set(null);
    void this.loadFlashes(subCategory);
  }

  protected onShowMore(): void {
    this.visiblePages.update((current) => current + 1);
    this.scheduleBackToTopRefresh();
  }

  protected onShowLess(): void {
    this.visiblePages.set(1);
    this.scheduleBackToTopRefresh();
  }

  protected onBackToTopClicked(): void {
    this.sectionNavigation.requestSection('flashes');
  }

  @HostListener('window:resize')
  protected onViewportResize(): void {
    this.updateViewportMode();
    this.scheduleBackToTopRefresh();
  }

  @HostListener('window:scroll')
  protected onWindowScroll(): void {
    this.updateBackToTopVisibility();
  }

  private updateViewportMode(): void {
    if (!this.isBrowser) {
      this.isMobileViewport.set(false);
      this.initialCount.set(Flashes.MOBILE_PAGE_SIZE);
      return;
    }

    const width = globalThis.innerWidth;
    const isMobile = width <= 768;
    this.isMobileViewport.set(isMobile);
    let columns = 2;
    if (width > 1200) {
      columns = 5;
    } else if (width > 992) {
      columns = 4;
    } else if (width > 820) {
      columns = 3;
    }
    this.initialCount.set(isMobile ? Flashes.MOBILE_PAGE_SIZE : columns * 2);
    if (!isMobile) {
      this.backToTopTriggerY = null;
      this.showBackToTopArrow.set(false);
    }
  }

  private async loadFlashes(subCategory: string | null): Promise<void> {
    this.isLoading.set(true);
    const allFlashes = await this.flashCatalogService.list(subCategory ?? undefined);
    const orderedFlashes = subCategory ? allFlashes : this.shuffleFlashes(allFlashes);
    this.allFlashes.set(orderedFlashes);
    this.visiblePages.set(1);
    this.isLoading.set(false);
    this.scheduleBackToTopRefresh();
  }

  private async loadSubCategoryOptions(): Promise<void> {
    const subCategories = await this.flashCatalogService.listSubCategories();
    const mergedSubCategories = [
      ...new Set([...Flashes.DEFAULT_SUB_CATEGORY_OPTIONS, ...subCategories])
    ];
    this.subCategoryOptions.set(
      mergedSubCategories.map((subCategory) => ({
        value: subCategory,
        label: subCategory
      }))
    );
  }

  private scheduleBackToTopRefresh(): void {
    if (!this.isBrowser) {
      return;
    }

    globalThis.requestAnimationFrame(() => {
      this.computeBackToTopTrigger();
      this.updateBackToTopVisibility();
    });
  }

  private computeBackToTopTrigger(): void {
    if (!this.isBrowser || !this.isMobileViewport() || this.displayedFlashes().length < 2) {
      this.backToTopTriggerY = null;
      this.showBackToTopArrow.set(false);
      return;
    }

    const secondCard = this.hostRef.nativeElement.querySelector(
      '.flashes__grid app-flash-card:nth-child(2)'
    ) as HTMLElement | null;
    if (!secondCard) {
      this.backToTopTriggerY = null;
      this.showBackToTopArrow.set(false);
      return;
    }

    this.backToTopTriggerY =
      secondCard.getBoundingClientRect().top + this.getScrollTop() - this.getHeaderHeight();
  }

  private getHeaderHeight(): number {
    return document.querySelector<HTMLElement>('.app-header')?.getBoundingClientRect().height ?? 0;
  }

  private updateBackToTopVisibility(): void {
    if (!this.isBrowser || !this.isMobileViewport() || this.backToTopTriggerY === null) {
      this.showBackToTopArrow.set(false);
      return;
    }

    const currentTop = this.getScrollTop() + this.getHeaderHeight();
    this.showBackToTopArrow.set(currentTop >= this.backToTopTriggerY);
  }

  private getScrollTop(): number {
    return globalThis.scrollY ?? globalThis.pageYOffset ?? document.documentElement.scrollTop ?? 0;
  }

  private shuffleFlashes(flashes: readonly Flash[]): Flash[] {
    const shuffled = [...flashes];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = this.randomIndex(index);
      [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
    }
    return shuffled;
  }

  private randomIndex(maxInclusive: number): number {
    if (this.isBrowser && typeof globalThis.crypto?.getRandomValues === 'function') {
      const randomValues = new Uint32Array(1);
      globalThis.crypto.getRandomValues(randomValues);
      return randomValues[0] % (maxInclusive + 1);
    }

    return maxInclusive;
  }
}
