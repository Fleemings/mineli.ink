import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { InstagramGalleryPost } from '../../core/api/openapi.types';
import { InstagramGalleryService } from '../../core/services/instagram-gallery/instagram-gallery.service';
import { LandingArtGallery } from './landing-art-gallery';

function createPost(
  index: number,
  caption: string | null = `Caption ${index}`
): InstagramGalleryPost {
  return {
    id: `post-${index}`,
    permalink: `https://instagram.com/p/post-${index}`,
    imageUrl: `/images/post-${index}.jpg`,
    caption,
    postedAt: null
  };
}

describe('LandingArtGallery', () => {
  let fixture: ComponentFixture<LandingArtGallery>;
  const postsSignal = signal<InstagramGalleryPost[]>([]);
  const loadingSignal = signal(false);

  beforeEach(async () => {
    postsSignal.set([]);
    loadingSignal.set(false);

    await TestBed.configureTestingModule({
      imports: [LandingArtGallery],
      providers: [
        {
          provide: InstagramGalleryService,
          useValue: {
            posts: postsSignal,
            isLoading: loadingSignal
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LandingArtGallery);
  });

  it('creates the component', () => {
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows loading state while gallery is loading', () => {
    loadingSignal.set(true);

    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('.landing-area__gallery-status');
    const cards = fixture.nativeElement.querySelectorAll('.landing-area__gallery-card');
    expect(status).toBeTruthy();
    expect(cards).toHaveLength(0);
  });

  it('shows empty state when loading is finished and there are no posts', () => {
    loadingSignal.set(false);
    postsSignal.set([]);

    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('.landing-area__gallery-status');
    const controls = fixture.nativeElement.querySelectorAll('.landing-area__gallery-arrow');
    expect(status).toBeTruthy();
    expect(controls).toHaveLength(0);
  });

  it('pads a short feed to complete slides and enables slide navigation controls', () => {
    postsSignal.set([createPost(1), createPost(2)]);

    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.landing-area__gallery-card');
    const buttons = fixture.nativeElement.querySelectorAll(
      '.landing-area__gallery-arrow'
    ) as NodeListOf<HTMLButtonElement>;
    expect(cards).toHaveLength(34);
    expect(buttons).toHaveLength(2);
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(false);
  });

  it('renders complete slides even when backend returns more posts than the display limit', () => {
    postsSignal.set(Array.from({ length: 32 }, (_, idx) => createPost(idx + 1)));

    fixture.detectChanges();

    const cards = fixture.nativeElement.querySelectorAll('.landing-area__gallery-card');
    expect(cards).toHaveLength(34);
  });

  it('navigates between slides and updates transform style', () => {
    postsSignal.set(Array.from({ length: 20 }, (_, idx) => createPost(idx + 1)));

    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll(
      '.landing-area__gallery-arrow'
    ) as NodeListOf<HTMLButtonElement>;
    const previous = buttons[0];
    const next = buttons[1];
    const track = fixture.nativeElement.querySelector(
      '.landing-area__gallery-track'
    ) as HTMLElement;

    expect(track.style.transform).toBe('translateX(-0%)');
    next.click();
    fixture.detectChanges();
    expect(track.style.transform).toBe('translateX(-100%)');
    expect(next.disabled).toBe(true);

    previous.click();
    fixture.detectChanges();
    expect(track.style.transform).toBe('translateX(-0%)');
    expect(previous.disabled).toBe(true);
  });

  it('uses fallback alt text when caption is null', () => {
    postsSignal.set([createPost(1, null)]);

    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector(
      '.landing-area__gallery-card img'
    ) as HTMLImageElement;
    expect(image.alt).toBe('Instagram post 1');
  });

  it('navigates with a finger swipe and preserves vertical scroll gestures', () => {
    postsSignal.set([createPost(1), createPost(2)]);
    fixture.detectChanges();
    const carousel: HTMLElement = fixture.nativeElement.querySelector(
      '.landing-area__gallery-carousel'
    );
    const track: HTMLElement = fixture.nativeElement.querySelector('.landing-area__gallery-track');
    const pointer = (type: string, x: number, y: number): void => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperties(event, {
        pointerId: { value: 1 },
        isPrimary: { value: true },
        button: { value: 0 },
        clientX: { value: x },
        clientY: { value: y }
      });
      carousel.dispatchEvent(event);
      fixture.detectChanges();
    };
    pointer('pointerdown', 150, 20);
    pointer('pointermove', 50, 20);
    expect(track.style.transform).toContain('-100px');
    pointer('pointerup', 50, 20);
    expect(track.style.transform).toBe('translateX(-100%)');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    carousel.querySelector('a')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    pointer('pointerdown', 50, 20);
    pointer('pointermove', 150, 20);
    pointer('pointerup', 150, 20);
    expect(track.style.transform).toBe('translateX(-0%)');
    pointer('pointerdown', 100, 20);
    pointer('pointermove', 90, 120);
    pointer('pointerup', 90, 120);
    expect(track.style.transform).toBe('translateX(-0%)');
  });
});
