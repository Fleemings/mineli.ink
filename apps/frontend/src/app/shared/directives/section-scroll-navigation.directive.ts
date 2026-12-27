import {
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  inject
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Subscription } from 'rxjs';
import { isSectionId, SectionId } from '../../core/services/navigation/section.model';
import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';

gsap.registerPlugin(ScrollTrigger);

@Directive({
  selector: '[appSectionScrollNavigation]',
  standalone: true
})
export class SectionScrollNavigationDirective {
  private static readonly SCROLL_DURATION_MS = 620;
  private static readonly HEADER_GAP_PX = 5;

  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly sectionNavigation = inject(SectionNavigationService);

  private readonly sectionById = new Map<SectionId, HTMLElement>();
  private readonly intersectionById = new Map<SectionId, number>();
  private sectionIds: SectionId[] = [];
  private sectionRequestSubscription?: Subscription;
  private sectionObserver?: IntersectionObserver;
  private gsapContext?: gsap.Context;
  private activeScrollAnimationFrameId: number | null = null;
  private initialized = false;

  constructor() {
    afterRenderEffect(() => {
      if (this.initialized || !isPlatformBrowser(this.platformId)) {
        return;
      }

      this.initialized = true;
      this.initialize();
    });

    this.destroyRef.onDestroy(() => {
      this.sectionRequestSubscription?.unsubscribe();
      this.sectionObserver?.disconnect();
      this.gsapContext?.revert();
      this.cancelActiveScrollAnimation();
      ScrollTrigger.refresh();
    });
  }

  private initialize(): void {
    this.sectionIds = this.collectSections(this.hostRef.nativeElement);
    if (this.sectionIds.length === 0) {
      return;
    }

    this.sectionRequestSubscription = this.sectionNavigation.sectionRequests$.subscribe(
      (sectionId) => {
        const section = this.sectionById.get(sectionId);
        if (!section) {
          return;
        }

        this.scrollToSection(section, false);
      }
    );

    const hashSectionId = this.readHashSectionId();
    const firstSectionId = this.sectionIds[0];
    this.sectionNavigation.setActiveSection(hashSectionId ?? firstSectionId);
    if (hashSectionId) {
      const section = this.sectionById.get(hashSectionId);
      if (section) {
        this.scrollToSection(section, true);
      }
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.sectionObserver = new IntersectionObserver(
        (entries) => this.updateActiveSection(entries),
        {
          threshold: [0.1, 0.25, 0.5],
          rootMargin: '-18% 0px -22% 0px'
        }
      );

      for (const sectionId of this.sectionIds) {
        const section = this.sectionById.get(sectionId);
        if (!section) {
          continue;
        }
        this.sectionObserver.observe(section);
      }
    }

    this.setupProgressivePullUpAnimations();
  }

  private collectSections(contentRoot: HTMLElement): SectionId[] {
    const sections = [...contentRoot.querySelectorAll<HTMLElement>('section[id]')];
    const recognizedSections: SectionId[] = [];

    for (const section of sections) {
      if (!isSectionId(section.id)) {
        continue;
      }
      this.sectionById.set(section.id, section);
      this.intersectionById.set(section.id, 0);
      recognizedSections.push(section.id);
    }

    return recognizedSections;
  }

  private updateActiveSection(entries: IntersectionObserverEntry[]): void {
    for (const entry of entries) {
      const sectionId = entry.target.id;
      if (!isSectionId(sectionId)) {
        continue;
      }
      this.intersectionById.set(sectionId, entry.isIntersecting ? entry.intersectionRatio : 0);
    }

    const mostVisibleSection = [...this.intersectionById.entries()].sort((a, b) => b[1] - a[1])[0];

    if (mostVisibleSection && mostVisibleSection[1] > 0) {
      this.sectionNavigation.setActiveSection(mostVisibleSection[0]);
    }
  }

  private readHashSectionId(): SectionId | null {
    const hash = globalThis.location?.hash?.replace(/^#/, '');
    return hash && isSectionId(hash) ? hash : null;
  }

  private setupProgressivePullUpAnimations(): void {
    this.gsapContext = gsap.context(() => {
      for (const sectionId of this.sectionIds) {
        if (sectionId === 'landing') {
          continue;
        }

        const section = this.sectionById.get(sectionId);
        if (!section) {
          continue;
        }

        const sectionContent = section.firstElementChild as HTMLElement | null;
        if (!sectionContent) {
          continue;
        }

        gsap.fromTo(
          sectionContent,
          { y: 72 },
          {
            y: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'top 28%',
              scrub: true
            }
          }
        );
      }
    }, this.hostRef.nativeElement);

    ScrollTrigger.refresh();
  }

  private scrollToSection(section: HTMLElement, immediate: boolean): void {
    const anchorElement = this.getSectionAnchorElement(section);
    const startTop =
      globalThis.scrollY ?? globalThis.pageYOffset ?? document.documentElement.scrollTop ?? 0;
    const targetTop = this.getScrollTarget(section, anchorElement, startTop);

    this.cancelActiveScrollAnimation();

    if (immediate || this.shouldReduceMotion()) {
      globalThis.scrollTo({ left: 0, top: targetTop, behavior: 'instant' });
      return;
    }

    const distance = targetTop - startTop;
    if (Math.abs(distance) < 1) {
      return;
    }

    const startTime = globalThis.performance.now();
    const duration = SectionScrollNavigationDirective.SCROLL_DURATION_MS;

    const step = (now: number): void => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const easedProgress = this.easeInOutCubic(progress);
      const pageTop =
        globalThis.scrollY ?? globalThis.pageYOffset ?? document.documentElement.scrollTop ?? 0;
      const currentTarget = this.getScrollTarget(section, anchorElement, pageTop);
      globalThis.scrollTo({
        left: 0,
        top: startTop + (currentTarget - startTop) * easedProgress,
        behavior: 'instant'
      });

      if (progress < 1) {
        this.activeScrollAnimationFrameId = globalThis.requestAnimationFrame(step);
      } else {
        this.activeScrollAnimationFrameId = null;
      }
    };

    this.activeScrollAnimationFrameId = globalThis.requestAnimationFrame(step);
  }

  private getHeaderOffset(): number {
    const header = document.querySelector<HTMLElement>('.app-header');
    const headerHeight = header?.getBoundingClientRect().height ?? 0;
    return Math.max(0, headerHeight + SectionScrollNavigationDirective.HEADER_GAP_PX);
  }

  private getSectionAnchorElement(section: HTMLElement): HTMLElement {
    const heading = section.querySelector<HTMLElement>('h1, h2, [data-scroll-anchor]');
    return heading ?? section;
  }

  private getAnchorTop(section: HTMLElement, anchor: HTMLElement, pageTop: number): number {
    const sectionTop = section.getBoundingClientRect().top + pageTop;
    if (anchor === section) {
      return sectionTop;
    }

    return sectionTop + this.getLayoutTop(anchor) - this.getLayoutTop(section);
  }

  private getScrollTarget(section: HTMLElement, anchor: HTMLElement, pageTop: number): number {
    return Math.max(0, this.getAnchorTop(section, anchor, pageTop) - this.getHeaderOffset());
  }

  private getLayoutTop(element: HTMLElement): number {
    let offset = 0;
    let current: HTMLElement | null = element;

    while (current) {
      offset += current.offsetTop;
      const offsetParent: Element | null = current.offsetParent;
      current = offsetParent instanceof HTMLElement ? offsetParent : null;
    }

    return offset;
  }

  private cancelActiveScrollAnimation(): void {
    if (this.activeScrollAnimationFrameId === null) {
      return;
    }

    globalThis.cancelAnimationFrame(this.activeScrollAnimationFrameId);
    this.activeScrollAnimationFrameId = null;
  }

  private shouldReduceMotion(): boolean {
    return typeof globalThis.matchMedia === 'function'
      ? globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  }

  private easeInOutCubic(progress: number): number {
    return progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
  }
}
