import { Directive, ElementRef, OnDestroy, afterRenderEffect, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subject, filter, takeUntil } from 'rxjs';
import { SectionId, isSectionId } from '../../core/services/navigation/section.model';
import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

@Directive({
  selector: '[appSectionScrollNavigation]',
  standalone: true
})
export class SectionScrollNavigationDirective implements OnDestroy {
  private static readonly HEADER_GAP_PX = 12;
  private static readonly SCROLL_DURATION_MS = 640;

  private readonly sectionNavigation = inject(SectionNavigationService);
  private readonly router = inject(Router);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly destroy$ = new Subject<void>();

  private readonly sectionById = new Map<SectionId, HTMLElement>();
  private readonly intersectionById = new Map<SectionId, number>();
  private sectionIds: SectionId[] = [];
  private intersectionObserver: IntersectionObserver | null = null;
  private hasInitialized = false;
  private gsapContext: gsap.Context | null = null;
  private activeScrollAnimationFrameId: number | null = null;

  constructor() {
    gsap.registerPlugin(ScrollTrigger);

    afterRenderEffect(
      () => {
        this.tryInitialize();
      },
      { phase: 'read' }
    );

    this.sectionNavigation.sectionRequests$
      .pipe(takeUntil(this.destroy$))
      .subscribe((sectionId: SectionId) => {
        const section = this.sectionById.get(sectionId);
        if (!section) {
          return;
        }

        this.scrollToSection(section, false);
      });

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.tryInitialize();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;
    this.gsapContext?.revert();
    this.gsapContext = null;
    this.cancelActiveScrollAnimation();
    ScrollTrigger.killAll(false);
  }

  private tryInitialize(): void {
    const recognizedSections = this.collectSections();
    if (!recognizedSections.length) {
      return;
    }

    const sectionIdsChanged =
      recognizedSections.length !== this.sectionIds.length ||
      recognizedSections.some((sectionId, index) => sectionId !== this.sectionIds[index]);

    if (this.hasInitialized && !sectionIdsChanged) {
      return;
    }

    this.sectionIds = recognizedSections;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = new IntersectionObserver(
      (entries) => this.updateActiveSection(entries),
      { threshold: [0.2, 0.4, 0.6, 0.8] }
    );
    for (const section of this.sectionById.values()) {
      this.intersectionObserver.observe(section);
    }

    this.gsapContext?.revert();
    this.setupProgressivePullUpAnimations();

    const hashSectionId = this.readHashSectionId();
    const firstSectionId = this.sectionIds[0];
    this.sectionNavigation.setActiveSection(hashSectionId ?? firstSectionId);
    if (hashSectionId) {
      const section = this.sectionById.get(hashSectionId);
      if (section) {
        this.scrollToSection(section, true);
      }
    }

    this.hasInitialized = true;
  }

  private collectSections(): SectionId[] {
    this.sectionById.clear();
    this.intersectionById.clear();
    const host = this.hostRef.nativeElement;
    const sections = host.querySelectorAll<HTMLElement>('[id]');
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

        gsap.fromTo(sectionContent, { y: 72 }, {
          y: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'top 28%',
            scrub: true
          }
        });
      }
    }, this.hostRef.nativeElement);

    ScrollTrigger.refresh();
  }

  private scrollToSection(section: HTMLElement, immediate: boolean): void {
    const headerOffset = this.getHeaderOffset();
    const anchorElement = this.getSectionAnchorElement(section);
    const startTop =
      globalThis.scrollY ??
      globalThis.pageYOffset ??
      document.documentElement.scrollTop ??
      0;
    const targetTop = Math.max(0, this.getAnchorTop(section, anchorElement, startTop) - headerOffset);

    if (immediate || this.shouldReduceMotion()) {
      globalThis.scrollTo(0, targetTop);
      return;
    }

    this.cancelActiveScrollAnimation();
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
      globalThis.scrollTo(0, startTop + distance * easedProgress);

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

    return sectionTop + this.getOffsetWithinAncestor(anchor, section);
  }

  private getOffsetWithinAncestor(element: HTMLElement, ancestor: HTMLElement): number {
    let offset = 0;
    let current: HTMLElement | null = element;

    while (current && current !== ancestor) {
      offset += current.offsetTop;
      const offsetParent: Element | null = current.offsetParent;
      current = offsetParent instanceof HTMLElement ? offsetParent : current.parentElement;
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
