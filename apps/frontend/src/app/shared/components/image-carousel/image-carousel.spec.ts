import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ImageCarousel } from './image-carousel';

describe('ImageCarousel', () => {
  let fixture: ComponentFixture<ImageCarousel>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ImageCarousel] });
    fixture = TestBed.createComponent(ImageCarousel);
    fixture.componentRef.setInput('name', 'Flash');
    fixture.componentRef.setInput('images', ['/front.jpg', '/detail.jpg', '/back.jpg']);
    fixture.detectChanges();
  });

  function arrow(direction: 'previous' | 'next'): HTMLButtonElement {
    return fixture.nativeElement.querySelector(`.image-carousel__arrow--${direction}`);
  }

  function track(): HTMLElement {
    return fixture.nativeElement.querySelector('.image-carousel__track');
  }

  function pointer(type: string, x: number, y = 20, pointerId = 1, primary = true): void {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, {
      pointerId: { value: pointerId },
      isPrimary: { value: primary },
      button: { value: 0 },
      clientX: { value: x },
      clientY: { value: y }
    });
    fixture.nativeElement.querySelector('.image-carousel__viewport').dispatchEvent(event);
    fixture.detectChanges();
  }

  it('navigates with arrows and hides them at the boundaries', () => {
    expect(arrow('previous').hidden).toBe(true);
    expect(arrow('next').hidden).toBe(false);
    arrow('next').click();
    fixture.detectChanges();
    expect(track().style.transform).toContain('-100%');
    expect(arrow('previous').hidden).toBe(false);
    arrow('next').click();
    fixture.detectChanges();
    expect(track().style.transform).toContain('-200%');
    expect(arrow('next').hidden).toBe(true);
    arrow('previous').click();
    fixture.detectChanges();
    expect(track().style.transform).toContain('-100%');
  });

  it('does not render arrows for a single image', () => {
    fixture.componentRef.setInput('images', ['/only.jpg']);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.image-carousel__arrow')).toHaveLength(0);
  });

  it('follows the finger, navigates in both directions, and suppresses swipe clicks', () => {
    const activated = vi.fn();
    fixture.componentInstance.activated.subscribe(activated);
    pointer('pointerdown', 150);
    pointer('pointermove', 60);
    expect(track().style.transform).toContain('-90px');
    pointer('pointerup', 60);
    expect(track().style.transform).toContain('-100%');
    fixture.nativeElement.querySelectorAll('.image-carousel__image-trigger')[1].click();
    expect(activated).not.toHaveBeenCalled();
    pointer('pointerdown', 50);
    pointer('pointermove', 150);
    pointer('pointerup', 150);
    expect(track().style.transform).toContain('-0%');
  });

  it('ignores vertical scrolling and short horizontal gestures', () => {
    pointer('pointerdown', 100);
    pointer('pointermove', 95, 120);
    pointer('pointerup', 95, 120);
    expect(track().style.transform).toContain('-0%');
    pointer('pointerdown', 100);
    pointer('pointermove', 80);
    pointer('pointerup', 80);
    expect(track().style.transform).toContain('-0%');
  });

  it('cancels a gesture without changing slides', () => {
    pointer('pointerdown', 150);
    pointer('pointermove', 50);
    pointer('pointercancel', 50);
    expect(track().style.transform).toContain('-0%');
    expect(track().classList.contains('image-carousel__track--dragging')).toBe(false);
  });

  it('does not navigate past the first or last image', () => {
    pointer('pointerdown', 50);
    pointer('pointermove', 150);
    pointer('pointerup', 150);
    expect(track().style.transform).toContain('-0%');
    arrow('next').click();
    arrow('next').click();
    fixture.detectChanges();
    pointer('pointerdown', 150);
    pointer('pointermove', 50);
    pointer('pointerup', 50);
    expect(track().style.transform).toContain('-200%');
  });

  it('resets the active image when the image collection changes', () => {
    arrow('next').click();
    fixture.detectChanges();
    fixture.componentRef.setInput('images', ['/replacement.jpg']);
    fixture.detectChanges();
    expect(track().style.transform).toContain('-0%');
  });

  it('ignores secondary pointers and cancellation from another finger', () => {
    pointer('pointerdown', 150, 20, 2, false);
    pointer('pointermove', 50, 20, 2, false);
    pointer('pointerup', 50, 20, 2, false);
    expect(track().style.transform).toContain('-0%');
    pointer('pointerdown', 150);
    pointer('pointermove', 100);
    pointer('pointermove', 20, 20, 2, false);
    pointer('pointercancel', 20, 20, 2, false);
    expect(track().style.transform).toContain('-50px');
    pointer('pointerup', 100);
    expect(track().style.transform).toContain('-100%');
  });

  it('captures horizontal gestures and resets on capture loss', () => {
    const viewport: HTMLElement = fixture.nativeElement.querySelector('.image-carousel__viewport');
    const capture = vi.fn();
    viewport.setPointerCapture = capture;
    pointer('pointerdown', 150);
    pointer('pointermove', 60);
    expect(capture).toHaveBeenCalledWith(1);
    pointer('lostpointercapture', 60);
    expect(track().style.transform).toContain('-0%');
  });

  it('allows a normal image tap after a swipe without opening during the swipe', () => {
    const activated = vi.fn();
    fixture.componentInstance.activated.subscribe(activated);
    pointer('pointerdown', 150);
    pointer('pointermove', 60);
    pointer('pointerup', 60);
    fixture.nativeElement.querySelectorAll('.image-carousel__image-trigger')[1].click();
    expect(activated).not.toHaveBeenCalled();
    pointer('pointerdown', 50);
    pointer('pointerup', 50);
    fixture.nativeElement.querySelectorAll('.image-carousel__image-trigger')[1].click();
    expect(activated).toHaveBeenCalledOnce();
  });

  it('supports keyboard arrows and keeps only the active image tabbable', () => {
    const viewport = fixture.nativeElement.querySelector('.image-carousel');
    viewport.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    );
    fixture.detectChanges();
    expect(track().style.transform).toContain('-100%');
    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll(
      '.image-carousel__image-trigger'
    );
    expect([...buttons].map((button) => button.tabIndex)).toEqual([-1, 0, -1]);
  });
});
