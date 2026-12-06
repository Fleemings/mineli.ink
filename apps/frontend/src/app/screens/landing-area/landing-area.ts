import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  inject
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';
import { SectionId } from '../../core/services/navigation/section.model';
import { ScrambleTitleDirective } from '../../shared/directives/scramble-title.directive';
import { DrawBorderDirective } from '../../shared/directives/draw-border.directive';
import { LandingArtGallery } from '../art-gallery/landing-art-gallery';

type UnicornStudioApi = {
  init: () => void;
  isInitialized?: boolean;
};

declare global {
  interface Window {
    UnicornStudio?: UnicornStudioApi;
    __unicornStudioLoadPromise__?: Promise<void>;
  }
}

@Component({
  selector: 'app-landing-area',
  standalone: true,
  imports: [TranslatePipe, ScrambleTitleDirective, DrawBorderDirective, LandingArtGallery],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing-area.html',
  styleUrl: './landing-area.sass'
})
export class LandingArea implements AfterViewInit {
  protected readonly sectionNavigation = inject(SectionNavigationService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly windowRef = globalThis as typeof globalThis & Window;

  @ViewChild('unicornContainer', { static: true })
  private readonly unicornContainer!: ElementRef<HTMLElement>;

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }

    void this.initializeUnicornBackground();
  }

  protected scrollToSection(event: Event, sectionId: SectionId): void {
    event.preventDefault();
    this.sectionNavigation.requestSection(sectionId);
  }

  private async initializeUnicornBackground(): Promise<void> {
    await this.ensureUnicornScriptLoaded();

    const unicorn = this.windowRef.UnicornStudio;
    if (!unicorn?.init) {
      return;
    }

    this.unicornContainer.nativeElement.style.width = '100%';
    this.unicornContainer.nativeElement.style.height = '100%';
    unicorn.init();
  }

  private ensureUnicornScriptLoaded(): Promise<void> {
    const existingApi = this.windowRef.UnicornStudio;
    if (existingApi?.init) {
      return Promise.resolve();
    }

    if (this.windowRef.__unicornStudioLoadPromise__) {
      return this.windowRef.__unicornStudioLoadPromise__;
    }

    this.windowRef.__unicornStudioLoadPromise__ = new Promise<void>((resolve, reject) => {
      const script = this.document.createElement('script');
      script.src =
        'https://cdn.jsdelivr.net/gh/hiunicornstudio/unicornstudio.js@v2.6.0/dist/unicornStudio.umd.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Unicorn Studio script.'));

      this.document.head.appendChild(script);
    });

    return this.windowRef.__unicornStudioLoadPromise__;
  }
}
