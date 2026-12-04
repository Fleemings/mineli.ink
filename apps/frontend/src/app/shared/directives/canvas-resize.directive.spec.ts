import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { CanvasResizeDimensions, CanvasResizeDirective } from './canvas-resize.directive';

/** jsdom has no `ResizeObserver` implementation; a minimal stub is enough since these
 *  tests drive resize behavior explicitly via `measureNow()`/window resize events
 *  rather than relying on the observer actually firing. */
class ResizeObserverStub {
  observe(): void {
    /* no-op */
  }
  unobserve(): void {
    /* no-op */
  }
  disconnect(): void {
    /* no-op */
  }
}

@Component({
  standalone: true,
  imports: [CanvasResizeDirective],
  template: `
    <div #container style="width: 200px; height: 100px"></div>
    <canvas #canvas [appCanvasResize]="container" (resized)="onResize($event)"></canvas>
  `
})
class HostComponent {
  lastSize?: CanvasResizeDimensions;

  onResize(size: CanvasResizeDimensions): void {
    this.lastSize = size;
  }
}

describe('CanvasResizeDirective', () => {
  let originalResizeObserver: typeof ResizeObserver | undefined;
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let canvas: HTMLCanvasElement;
  let container: HTMLDivElement;

  beforeAll(() => {
    originalResizeObserver = globalThis.ResizeObserver;
    (globalThis as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver =
      ResizeObserverStub as unknown as typeof ResizeObserver;
  });

  afterAll(() => {
    (globalThis as unknown as { ResizeObserver: typeof ResizeObserver | undefined }).ResizeObserver =
      originalResizeObserver;
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    container = fixture.nativeElement.querySelector('div');
    canvas = fixture.nativeElement.querySelector('canvas');

    // jsdom never lays elements out, so getBoundingClientRect() always reports 0x0.
    // Stub it with a realistic size for these tests.
    container.getBoundingClientRect = () =>
      ({ width: 200, height: 100 }) as DOMRect;

    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('applies the target element size to the canvas on initial render', () => {
    expect(canvas.style.width).toBe('200px');
    expect(canvas.style.height).toBe('100px');
    expect(host.lastSize).toEqual({ width: 200, height: 100 });
  });

  it('re-measures and emits when measureNow() is called again after a size change', () => {
    container.getBoundingClientRect = () => ({ width: 320, height: 240 }) as DOMRect;

    const directive = fixture.debugElement.query(By.directive(CanvasResizeDirective)).injector.get(
      CanvasResizeDirective
    );

    expect(directive.measureNow()).toEqual({ width: 320, height: 240 });
    expect(canvas.style.width).toBe('320px');
    expect(host.lastSize).toEqual({ width: 320, height: 240 });
  });

  it('does not emit when the target has zero size', () => {
    host.lastSize = undefined;
    container.getBoundingClientRect = () => ({ width: 0, height: 0 }) as DOMRect;

    const directive = fixture.debugElement.query(By.directive(CanvasResizeDirective)).injector.get(
      CanvasResizeDirective
    );

    expect(directive.measureNow()).toBeNull();
    expect(host.lastSize).toBeUndefined();
  });

  it('cleans up listeners and the resize observer on destroy without throwing', () => {
    expect(() => fixture.destroy()).not.toThrow();
  });
});
