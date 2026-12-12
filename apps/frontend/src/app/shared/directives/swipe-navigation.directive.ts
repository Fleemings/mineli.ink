import { DestroyRef, Directive, ElementRef, HostListener, inject, output } from '@angular/core';

@Directive({
  selector: '[appSwipeNavigation]',
  host: { style: 'touch-action: pan-y pinch-zoom;' }
})
export class SwipeNavigationDirective {
  readonly swipePrevious = output<void>();
  readonly swipeNext = output<void>();
  readonly swipeOffset = output<number>();

  private readonly element = inject(ElementRef<HTMLElement>);
  private start: { id: number; x: number; y: number } | null = null;
  private horizontal: boolean | null = null;
  private suppressClick = false;

  constructor() {
    const element = this.element.nativeElement;
    const onClick = (event: MouseEvent): void => {
      if (this.suppressClick) {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.suppressClick = false;
      }
    };
    element.addEventListener('click', onClick, true);
    inject(DestroyRef).onDestroy(() => element.removeEventListener('click', onClick, true));
  }

  @HostListener('pointerdown', ['$event'])
  protected onPointerDown(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0 || this.start) return;
    this.start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.horizontal = null;
    this.suppressClick = false;
  }

  @HostListener('pointermove', ['$event'])
  protected onPointerMove(event: PointerEvent): void {
    if (!this.start || event.pointerId !== this.start.id) return;
    const dx = event.clientX - this.start.x;
    const dy = event.clientY - this.start.y;
    if (this.horizontal === null && Math.max(Math.abs(dx), Math.abs(dy)) >= 8) {
      this.horizontal = Math.abs(dx) > Math.abs(dy);
      if (this.horizontal) {
        this.element.nativeElement.setPointerCapture?.(event.pointerId);
      }
    }
    if (this.horizontal) {
      this.suppressClick = true;
      this.swipeOffset.emit(dx);
    }
  }

  @HostListener('pointerup', ['$event'])
  protected onPointerUp(event: PointerEvent): void {
    if (!this.start || event.pointerId !== this.start.id) return;
    const dx = event.clientX - this.start.x;
    if (this.horizontal && Math.abs(dx) >= 40) {
      if (dx < 0) this.swipeNext.emit();
      else this.swipePrevious.emit();
    }
    this.reset();
  }

  @HostListener('pointercancel', ['$event'])
  @HostListener('lostpointercapture', ['$event'])
  protected onPointerCancelled(event: PointerEvent): void {
    if (!this.start || event.pointerId !== this.start.id) return;
    this.suppressClick = false;
    this.reset();
  }

  @HostListener('dragstart', ['$event'])
  protected onDragStart(event: DragEvent): void {
    event.preventDefault();
  }

  private reset(): void {
    this.start = null;
    this.horizontal = null;
    this.swipeOffset.emit(0);
  }
}
