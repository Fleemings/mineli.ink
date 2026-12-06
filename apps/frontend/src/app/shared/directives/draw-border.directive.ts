import { Directive, ElementRef, OnDestroy, afterNextRender, inject } from '@angular/core';
import gsap from 'gsap';

/**
 * Draws an SVG shape's stroke in from invisible to fully visible (GSAP
 * stroke-dasharray/dashoffset technique), once after the host first renders.
 *
 * Exposes a `replay()` method via `exportAs` so consumers can re-trigger the
 * draw-in animation declaratively from the template (e.g. on hover/focus/click
 * of a nearby element) without the host component needing to know anything
 * about GSAP:
 *
 * ```html
 * <svg>
 *   <rect appDrawBorder #border="appDrawBorder" ... />
 * </svg>
 * <button (mouseenter)="border.replay()">...</button>
 * ```
 */
@Directive({
  selector: '[appDrawBorder]',
  standalone: true,
  exportAs: 'appDrawBorder'
})
export class DrawBorderDirective implements OnDestroy {
  private readonly elementRef = inject(ElementRef<SVGGeometryElement>);

  private tween?: gsap.core.Tween;

  constructor() {
    afterNextRender(() => this.setup());
  }

  ngOnDestroy(): void {
    this.tween?.kill();
  }

  /** Re-plays the draw-in animation from the start. */
  replay(): void {
    this.tween?.restart();
  }

  private setup(): void {
    const element = this.elementRef.nativeElement;

    // jsdom (used by unit tests) doesn't implement SVGGeometryElement.getTotalLength(),
    // and some older browsers may lack it too — skip the animation gracefully instead
    // of throwing, leaving the shape visible with its default stroke.
    if (typeof element.getTotalLength !== 'function') {
      return;
    }

    const length = element.getTotalLength();

    gsap.set(element, {
      strokeDasharray: length,
      strokeDashoffset: length
    });

    this.tween = gsap.to(element, {
      strokeDashoffset: 0,
      duration: 1.15,
      ease: 'power2.inOut'
    });
  }
}
