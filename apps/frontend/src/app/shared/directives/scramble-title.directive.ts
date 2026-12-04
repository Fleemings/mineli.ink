import { Directive, ElementRef, OnDestroy, afterRenderEffect, inject, input } from '@angular/core';
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { SplitText } from 'gsap/SplitText';
import { SectionNavigationService } from '../../core/services/navigation/section-navigation.service';
import { SectionId, isSectionId } from '../../core/services/navigation/section.model';

gsap.registerPlugin(SplitText, ScrambleTextPlugin);

/**
 * Animates its host element's text with a char-reveal + scramble effect (GSAP
 * SplitText/ScrambleText), replaying whenever the bound text changes (e.g. on a
 * locale switch).
 *
 * When the host lives inside a page `<section id="...">` recognized as a `SectionId`,
 * the animation only plays while that section is the active one — it (re)plays every
 * time the user navigates into the section, and is skipped while inactive so it
 * doesn't burn CPU/animate off-screen. Hosts outside known sections (e.g. standalone
 * temporary-building screen) always play, since there's no section context to gate on.
 *
 * This directive is the SOLE owner of the host element's visual text content:
 * consumers must not also bind an Angular interpolation/text inside the host,
 * since GSAP's SplitText replaces the element's children to animate individual
 * characters. Provide an accessible name instead (e.g. `[attr.aria-label]`),
 * which takes precedence over child content for assistive tech.
 */
@Directive({
  selector: '[appScrambleTitle]',
  standalone: true
})
export class ScrambleTitleDirective implements OnDestroy {
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly sectionNavigation = inject(SectionNavigationService);

  readonly text = input.required<string>({ alias: 'appScrambleTitle' });

  /** Optional stagger (in seconds) before this instance's timeline starts, useful
   *  when multiple scrambled titles animate on the same screen (e.g. a two-line
   *  heading) and should reveal one after another instead of simultaneously. */
  readonly delaySeconds = input(0, { alias: 'appScrambleTitleDelay' });

  private readonly ownerSectionId = this.resolveOwnerSectionId();

  private split?: SplitText;
  private timeline?: gsap.core.Timeline;

  constructor() {
    afterRenderEffect(() => {
      const text = this.text();
      this.setStaticText(text);

      const activeSection = this.ownerSectionId
        ? this.sectionNavigation.activeSection()
        : null;

      if (this.ownerSectionId && this.ownerSectionId !== activeSection) {
        this.timeline?.kill();
        this.split?.revert();
        this.timeline = undefined;
        this.split = undefined;
        return;
      }

      this.play(text);
    });
  }

  ngOnDestroy(): void {
    this.timeline?.kill();
    this.split?.revert();
  }

  private resolveOwnerSectionId(): SectionId | null {
    const sectionElement = this.elementRef.nativeElement.closest('section[id]');
    const id = sectionElement?.id;
    return id && isSectionId(id) ? id : null;
  }

  private play(text: string): void {
    const element = this.elementRef.nativeElement;

    this.timeline?.kill();
    this.split?.revert();

    element.textContent = text;
    this.split = SplitText.create(element, { type: 'words, chars' });

    this.timeline = gsap.timeline({
      delay: this.delaySeconds(),
      onComplete: () => this.split?.revert()
    });

    this.timeline
      .from(this.split.chars, {
        opacity: 0,
        y: 30,
        stagger: 0.1,
        duration: 1.2,
        ease: 'power2.out'
      })
      .to(
        element,
        {
          duration: 2.8,
          scrambleText: {
            text,
            chars: 'XTRA',
            revealDelay: 0.2,
            speed: 0.22
          }
        },
        0
      );
  }

  private setStaticText(text: string): void {
    this.elementRef.nativeElement.textContent = text;
  }
}
