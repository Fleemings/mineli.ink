import {
  ChangeDetectionStrategy,
  Component,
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
import {
  DesignThemeSelector,
  FlashTheme,
  ThemeOption
} from './design-theme-selector/design-theme-selector';

@Component({
  selector: 'app-flashes',
  standalone: true,
  imports: [
    TranslatePipe,
    FlashCard,
    FlashLightbox,
    FlashRequestModal,
    ScrambleTitleDirective,
    DesignThemeSelector
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flashes.html',
  styleUrl: './flashes.sass'
})
export class Flashes implements OnInit {
  private static readonly PAGE_SIZE = 4;

  protected readonly themeOptions: readonly ThemeOption[] = [
    { value: 'Botanica', labelKey: 'flashes.themeSelector.themes.Botanica' },
    { value: 'Criaturas', labelKey: 'flashes.themeSelector.themes.Criaturas' },
    { value: 'borboletas', labelKey: 'flashes.themeSelector.themes.borboletas' },
    { value: 'Oceano', labelKey: 'flashes.themeSelector.themes.Oceano' }
  ];

  private readonly flashCatalogService: FlashCatalogService = inject(FlashCatalogService);
  private readonly flashRequestService: FlashRequestService = inject(FlashRequestService);
  private readonly logger = inject(LoggerService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  protected readonly selectedTheme = signal<FlashTheme | null>(null);
  protected readonly allFlashes = signal<Flash[]>([]);
  protected readonly visibleCount = signal(Flashes.PAGE_SIZE);
  protected readonly isLoading = signal(true);
  protected readonly isMobileViewport = signal(false);
  protected readonly displayedFlashes = computed(() =>
    this.allFlashes().slice(0, this.visibleCount())
  );
  protected readonly hasMoreFlashes = computed(
    () => this.visibleCount() < this.allFlashes().length
  );

  protected readonly lightboxFlash = signal<Flash | null>(null);
  protected readonly requestFlashTarget = signal<Flash | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly requestSucceeded = signal(false);

  ngOnInit(): void {
    this.updateViewportMode();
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

  protected onThemeSelected(theme: FlashTheme | null): void {
    this.selectedTheme.set(theme);
    this.lightboxFlash.set(null);
    void this.loadFlashes(theme);
  }

  protected onShowMore(): void {
    this.visibleCount.update((current) => current + Flashes.PAGE_SIZE);
  }

  @HostListener('window:resize')
  protected onViewportResize(): void {
    this.updateViewportMode();
  }

  private updateViewportMode(): void {
    if (!this.isBrowser) {
      this.isMobileViewport.set(false);
      return;
    }

    const isMobile =
      typeof globalThis.matchMedia === 'function'
        ? globalThis.matchMedia('(max-width: 768px)').matches
        : globalThis.innerWidth <= 768;
    this.isMobileViewport.set(isMobile);
  }

  private async loadFlashes(theme: FlashTheme | null): Promise<void> {
    this.isLoading.set(true);
    const allFlashes = await this.flashCatalogService.list(theme ?? undefined);
    const orderedFlashes = theme ? allFlashes : this.shuffleFlashes(allFlashes);
    this.allFlashes.set(orderedFlashes);
    this.visibleCount.set(Flashes.PAGE_SIZE);
    this.isLoading.set(false);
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
