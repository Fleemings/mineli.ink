import {
  Directive,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  afterRenderEffect,
  inject,
  input,
  output
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export interface CanvasResizeDimensions {
  width: number;
  height: number;
}

/**
 * Keeps a `<canvas>` element's rendered CSS size in sync with a reference element's
 * bounding box (typically the canvas's own container), re-measuring on window resize
 * and via `ResizeObserver`, throttled to one update per animation frame.
 *
 * This directive only owns the DOM/CSS side of sizing — it sets `canvas.style.width`
 * / `canvas.style.height` and emits the rounded pixel dimensions through `(resized)`.
 * Consumers that drive their own renderer off the canvas (e.g. a WebGL/Spline scene)
 * are responsible for calling their renderer's own resize API from that output, since
 * this directive has no knowledge of what's drawing into the canvas.
 *
 * `measureNow()` is exposed (via `exportAs`) for callers that need a synchronous,
 * un-throttled measurement — e.g. right before/after loading a scene asynchronously,
 * so the very first rendered frame already has the correct size instead of waiting
 * for the next animation frame.
 */
@Directive({
  selector: 'canvas[appCanvasResize]',
  exportAs: 'appCanvasResize',
  standalone: true
})
export class CanvasResizeDirective implements OnDestroy {
  private readonly elementRef = inject(ElementRef<HTMLCanvasElement>);
  private readonly platformId = inject(PLATFORM_ID);

  /** Element whose bounding box determines the canvas's rendered size. */
  readonly target = input.required<ElementRef<HTMLElement> | HTMLElement>({ alias: 'appCanvasResize' });

  readonly resized = output<CanvasResizeDimensions>();

  private resizeObserver?: ResizeObserver;
  private rafId?: number;
  private isObserving = false;

  constructor() {
    afterRenderEffect(() => {
      // Reading target() keeps this effect reactive: if the bound element reference
      // ever changes, we tear down and re-observe the new one.
      this.target();

      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      this.teardownObserving();
      this.startObserving();
    });
  }

  ngOnDestroy(): void {
    this.teardownObserving();
  }

  /** Synchronously measures and applies the current target size, bypassing the
   *  rAF throttle. Returns `null` if the target isn't laid out yet (zero size). */
  measureNow(): CanvasResizeDimensions | null {
    return this.applySize();
  }

  private startObserving(): void {
    this.isObserving = true;
    this.measureNow();

    window.addEventListener('resize', this.scheduleSync, { passive: true });
    this.resizeObserver = new ResizeObserver(() => this.scheduleSync());
    this.resizeObserver.observe(this.resolveTarget());
  }

  private teardownObserving(): void {
    if (!this.isObserving) {
      return;
    }

    this.isObserving = false;
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;

    if (isPlatformBrowser(this.platformId)) {
      window.removeEventListener('resize', this.scheduleSync);
      if (this.rafId !== undefined) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = undefined;
      }
    }
  }

  private readonly scheduleSync = (): void => {
    if (this.rafId !== undefined) {
      window.cancelAnimationFrame(this.rafId);
    }

    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = undefined;
      this.applySize();
    });
  };

  private applySize(): CanvasResizeDimensions | null {
    const target = this.resolveTarget();
    const { width, height } = target.getBoundingClientRect();

    if (width <= 0 || height <= 0) {
      return null;
    }

    const appliedWidth = Math.round(width);
    const appliedHeight = Math.round(height);

    const canvas = this.elementRef.nativeElement;
    canvas.style.width = `${appliedWidth}px`;
    canvas.style.height = `${appliedHeight}px`;

    const dimensions: CanvasResizeDimensions = { width: appliedWidth, height: appliedHeight };
    this.resized.emit(dimensions);
    return dimensions;
  }

  private resolveTarget(): HTMLElement {
    const target = this.target();
    return target instanceof ElementRef ? target.nativeElement : target;
  }
}
