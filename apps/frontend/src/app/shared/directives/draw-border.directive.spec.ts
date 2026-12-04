import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import gsap from 'gsap';

import { DrawBorderDirective } from './draw-border.directive';

@Component({
  standalone: true,
  imports: [DrawBorderDirective],
  template: `
    <svg viewBox="0 0 100 40">
      <rect appDrawBorder #border="appDrawBorder" x="1" y="1" width="98" height="38" />
    </svg>
    <button type="button" (click)="border.replay()">trigger</button>
  `
})
class HostComponent {}

describe('DrawBorderDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let rect: SVGRectElement;
  let originalGetTotalLength: (() => number) | undefined;
  let rectPrototype: { getTotalLength?: () => number };

  beforeAll(() => {
    // jsdom/happy-dom don't implement SVGGeometryElement.getTotalLength(); polyfill
    // it on the actual <rect> element's prototype (looked up dynamically so this
    // works regardless of which DOM environment the test runner uses) so the
    // directive's real GSAP setup path, not just its graceful no-op fallback, is
    // exercised here, matching real browser behavior.
    const probeRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rectPrototype = Object.getPrototypeOf(probeRect) as { getTotalLength?: () => number };
    originalGetTotalLength = rectPrototype.getTotalLength;
    rectPrototype.getTotalLength = () => 100;
  });

  afterAll(() => {
    rectPrototype.getTotalLength = originalGetTotalLength;
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    rect = fixture.nativeElement.querySelector('rect');
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('sets the initial stroke-dasharray/dashoffset to the shape length (fully hidden before it draws in)', () => {
    expect(rect.style.strokeDasharray).toBe('100');
    expect(rect.style.strokeDashoffset).toBe('100');
  });

  it('creates a GSAP tween animating the stroke-dashoffset back to 0', () => {
    expect(gsap.getTweensOf(rect).length).toBeGreaterThan(0);
  });

  it('exposes replay() via exportAs so the template can trigger it directly', async () => {
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(() => button.click()).not.toThrow();
  });

  it('cleans up the GSAP tween on destroy without throwing', () => {
    expect(() => fixture.destroy()).not.toThrow();
  });
});
