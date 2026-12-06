import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { vi } from 'vitest';

import { InstagramGalleryService } from '../../core/services/instagram-gallery/instagram-gallery.service';
import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';
import { LandingArea } from './landing-area';

const UNICORN_SRC =
  'https://cdn.jsdelivr.net/gh/hiunicornstudio/unicornstudio.js@v2.6.0/dist/unicornStudio.umd.js';

describe('LandingArea', () => {
  let fixture: ComponentFixture<LandingArea>;
  let component: LandingArea;
  const requestSection = vi.fn();
  const windowRef = globalThis as typeof globalThis & {
    UnicornStudio?: { init: () => void };
    __unicornStudioLoadPromise__?: Promise<void>;
  };

  function removeUnicornScripts(): void {
    document.querySelectorAll(`script[src="${UNICORN_SRC}"]`).forEach((script) => script.remove());
  }

  beforeEach(async () => {
    requestSection.mockReset();
    removeUnicornScripts();
    delete windowRef.UnicornStudio;
    delete windowRef.__unicornStudioLoadPromise__;

    await TestBed.configureTestingModule({
      imports: [LandingArea],
      providers: [
        {
          provide: SectionNavigationService,
          useValue: { requestSection }
        },
        {
          provide: InstagramGalleryService,
          useValue: {
            posts: signal([]),
            isLoading: signal(false)
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LandingArea);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    removeUnicornScripts();
    delete windowRef.UnicornStudio;
    delete windowRef.__unicornStudioLoadPromise__;
  });

  it('creates and renders CTA button', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(fixture.debugElement.query(By.css('.landing-area__cta-button'))).toBeTruthy();
  });

  it('requests booking section and prevents default when CTA scroll action is triggered', () => {
    fixture.detectChanges();

    const preventDefault = vi.fn();
    (component as any).scrollToSection({ preventDefault } as unknown as Event, 'booking');

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(requestSection).toHaveBeenCalledWith('booking');
  });

  it('initializes Unicorn background when UnicornStudio API is already available', async () => {
    const init = vi.fn();
    windowRef.UnicornStudio = { init };

    fixture.detectChanges();
    await fixture.whenStable();

    const unicornContainer: HTMLElement = fixture.debugElement.query(
      By.css('.landing-area__unicorn')
    ).nativeElement;
    expect(unicornContainer.style.width).toBe('100%');
    expect(unicornContainer.style.height).toBe('100%');
    expect(init).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll(`script[src="${UNICORN_SRC}"]`)).toHaveLength(0);
  });

  it('injects Unicorn script only once and reuses the same load promise', () => {
    fixture.detectChanges();

    const firstPromise = (component as any).ensureUnicornScriptLoaded() as Promise<void>;
    const secondPromise = (component as any).ensureUnicornScriptLoaded() as Promise<void>;

    const scripts = document.querySelectorAll(`script[src="${UNICORN_SRC}"]`);
    expect(scripts).toHaveLength(1);
    expect(firstPromise).toBe(secondPromise);
  });
});
