import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';
import { SectionScrollNavigationDirective } from './section-scroll-navigation.directive';

vi.mock('gsap', () => ({
  default: {
    registerPlugin: vi.fn(),
    context: (setup: () => void) => {
      setup();
      return { revert: vi.fn() };
    },
    fromTo: vi.fn()
  }
}));
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { refresh: vi.fn() } }));

@Component({
  imports: [SectionScrollNavigationDirective],
  template: `
    <header class="app-header"></header>
    <main appSectionScrollNavigation>
      <section id="landing"><div></div></section>
      <section id="booking">
        <div><h1>Booking</h1></div>
      </section>
    </main>
  `
})
class TestHost {}

describe('SectionScrollNavigationDirective', () => {
  let fixture: ComponentFixture<TestHost>;
  let section: HTMLElement;
  let sectionTop: number;
  let reducedMotion: boolean;
  let scrollTo: ReturnType<typeof vi.fn>;
  let frames: FrameRequestCallback[];

  beforeEach(async () => {
    sectionTop = 2000;
    reducedMotion = true;
    frames = [];
    scrollTo = vi.fn();
    vi.stubGlobal('scrollY', 0);
    vi.stubGlobal('scrollTo', scrollTo);
    vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    await TestBed.configureTestingModule({ imports: [TestHost] }).compileComponents();
    fixture = TestBed.createComponent(TestHost);
    section = fixture.nativeElement.querySelector('#booking');
    const heading: HTMLElement = section.querySelector('h1')!;
    const header: HTMLElement = fixture.nativeElement.querySelector('.app-header');
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
    vi.spyOn(section, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, sectionTop - globalThis.scrollY, 100, 100)
    );
    Object.defineProperty(section, 'offsetTop', { get: () => sectionTop });
    Object.defineProperty(heading, 'offsetTop', { get: () => sectionTop + 80 });
    Object.defineProperty(section, 'offsetParent', { value: document.body });
    Object.defineProperty(heading, 'offsetParent', { value: document.body });
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('scrolls to the booking heading without counting its page offset twice', () => {
    TestBed.inject(SectionNavigationService).requestSection('booking');

    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 1975, behavior: 'instant' });
  });

  it('tracks layout changes while scrolling to the booking section', () => {
    reducedMotion = false;
    vi.spyOn(performance, 'now').mockReturnValue(0);
    TestBed.inject(SectionNavigationService).requestSection('booking');
    const firstFrame = frames.at(-1);
    expect(firstFrame).toBeDefined();
    firstFrame!(310);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, top: 987.5, behavior: 'instant' });

    sectionTop = 2400;
    const frame = frames.at(-1);
    expect(frame).toBeDefined();
    frame!(620);

    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, top: 2375, behavior: 'instant' });
  });
});
