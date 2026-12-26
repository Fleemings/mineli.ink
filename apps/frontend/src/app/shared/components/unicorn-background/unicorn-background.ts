import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  inject,
  input
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';

type UnicornStudioApi = {
  init: () => void;
};

const UNICORN_SCRIPT_SRC =
  'https://cdn.jsdelivr.net/gh/hiunicornstudio/unicornstudio.js@v2.6.0/dist/unicornStudio.umd.js';

@Component({
  selector: 'app-unicorn-background',
  standalone: true,
  templateUrl: './unicorn-background.html',
  styleUrl: './unicorn-background.sass',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UnicornBackground implements AfterViewInit {
  readonly projectId = input('JlqvGkADVTfpWN3tcYIj');
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly windowRef = globalThis as typeof globalThis &
    Window & {
      UnicornStudio?: UnicornStudioApi;
      __unicornStudioLoadPromise__?: Promise<void>;
    };
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  @ViewChild('unicornContainer', { static: true })
  private readonly unicornContainer!: ElementRef<HTMLElement>;

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }

    void this.initialize();
  }

  private async initialize(): Promise<void> {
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
      script.src = UNICORN_SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Unicorn Studio script.'));
      this.document.head.appendChild(script);
    });

    return this.windowRef.__unicornStudioLoadPromise__;
  }
}
