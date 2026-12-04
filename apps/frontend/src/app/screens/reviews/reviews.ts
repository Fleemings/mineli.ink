import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, Component, PLATFORM_ID, inject } from '@angular/core';
import { ScrambleTitleDirective } from '../../shared/directives/scramble-title.directive';
import { TranslatePipe } from '../../pipes/translate.pipe';

declare global {
  interface Window {
    __elfsightLoadPromise__?: Promise<void>;
  }
}

@Component({
  selector: 'app-reviews',
  standalone: true,
  imports: [ScrambleTitleDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reviews.html',
  styleUrl: './reviews.sass'
})
export class Reviews implements AfterViewInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly windowRef = globalThis as typeof globalThis & Window;

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }

    void this.ensureElfsightScriptLoaded();
  }

  private ensureElfsightScriptLoaded(): Promise<void> {
    const existingScript = this.document.querySelector<HTMLScriptElement>(
      'script[src="https://elfsightcdn.com/platform.js"]'
    );
    if (existingScript) {
      return Promise.resolve();
    }

    if (this.windowRef.__elfsightLoadPromise__) {
      return this.windowRef.__elfsightLoadPromise__;
    }

    this.windowRef.__elfsightLoadPromise__ = new Promise<void>((resolve, reject) => {
      const script = this.document.createElement('script');
      script.src = 'https://elfsightcdn.com/platform.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Elfsight platform script.'));
      this.document.head.appendChild(script);
    });

    return this.windowRef.__elfsightLoadPromise__;
  }
}
