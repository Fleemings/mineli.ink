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
        section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    );

    const hashSectionId = this.readHashSectionId();
    const firstSectionId = this.sectionIds[0];
    this.sectionNavigation.setActiveSection(hashSectionId ?? firstSectionId);
    if (hashSectionId) {
      this.sectionById.get(hashSectionId)?.scrollIntoView({ behavior: 'auto', block: 'start' });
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

    const mostVisibleSection = [...this.intersectionById.entries()].sort(
      (a, b) => b[1] - a[1]
    )[0];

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
}
