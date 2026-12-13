import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { FlashLightbox } from './flash-lightbox';
import { Flash } from '../flashes.model';

const SAMPLE_FLASH: Flash = {
  id: 'flash-1',
  name: 'Borboleta',
  description: 'Descrição de teste',
  imageUrls: ['/img.jpg'],
  size: '6cm',
  price: 250,
  status: 'available'
};

const RESERVED_FLASH: Flash = {
  ...SAMPLE_FLASH,
  id: 'flash-2',
  status: 'reserved'
};

describe('FlashLightbox', () => {
  let fixture: ComponentFixture<FlashLightbox>;
  let component: FlashLightbox;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FlashLightbox]
    }).compileComponents();

    fixture = TestBed.createComponent(FlashLightbox);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('flash', null);
    fixture.detectChanges();
  });

  function getDialog(): HTMLDialogElement {
    return fixture.nativeElement.querySelector('dialog');
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('is closed by default', () => {
    expect(getDialog().open).toBe(false);
  });

  it('opens with the image and alt text when a flash is set', () => {
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();

    expect(getDialog().open).toBe(true);
    const img: HTMLImageElement = fixture.nativeElement.querySelector('.flash-lightbox__image img');
    expect(img.src).toContain('/img.jpg');
    expect(img.alt).toBe('Borboleta');
    const details: HTMLElement = fixture.nativeElement.querySelector('.flash-lightbox__details');
    expect(details.textContent).toContain('Borboleta');
    expect(details.textContent).toContain('Descrição de teste');
    expect(details.textContent).toContain('6cm');
    expect(details.textContent).toContain('250');
  });

  it('emits requestSelected when clicking CTA for available flash', () => {
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();

    const requestSpy = vi.fn();
    component.requestSelected.subscribe(requestSpy);

    const cta: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.flash-lightbox__cta button'
    );
    expect(cta.disabled).toBe(false);
    cta.click();

    expect(requestSpy).toHaveBeenCalledWith(SAMPLE_FLASH);
  });

  it('disables CTA for unavailable flash', () => {
    fixture.componentRef.setInput('flash', RESERVED_FLASH);
    fixture.detectChanges();

    const cta: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.flash-lightbox__cta button'
    );
    expect(cta.disabled).toBe(true);
  });

  it('changes photos without closing the dialog or submitting a request', () => {
    fixture.componentRef.setInput('flash', {
      ...SAMPLE_FLASH,
      imageUrls: ['/front.jpg', '/detail.jpg']
    });
    fixture.detectChanges();
    const closed = vi.fn();
    const requested = vi.fn();
    component.closed.subscribe(closed);
    component.requestSelected.subscribe(requested);
    fixture.nativeElement.querySelector('.image-carousel__arrow--next').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.image-carousel__track').style.transform).toContain(
      '-100%'
    );
    expect(getDialog().open).toBe(true);
    expect(closed).not.toHaveBeenCalled();
    expect(requested).not.toHaveBeenCalled();
  });

  it('closes when the flash input is cleared', () => {
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();
    expect(getDialog().open).toBe(true);

    fixture.componentRef.setInput('flash', null);
    fixture.detectChanges();

    expect(getDialog().open).toBe(false);
  });

  it('emits closed and dismisses on Escape', () => {
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();

    const closedSpy = vi.fn();
    component.closed.subscribe(closedSpy);

    const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    getDialog().dispatchEvent(escapeEvent);
    fixture.detectChanges();

    expect(closedSpy).toHaveBeenCalledTimes(1);
    expect(getDialog().open).toBe(false);
  });

  it('emits closed when the dismiss button is clicked', () => {
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();

    const closedSpy = vi.fn();
    component.closed.subscribe(closedSpy);

    const dismissButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.flash-lightbox__dismiss'
    );
    dismissButton.click();
    fixture.detectChanges();

    expect(closedSpy).toHaveBeenCalledTimes(1);
  });

  it('closes when clicking the backdrop', () => {
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();

    const dialog = getDialog();
    (component as any).openedAt = Date.now() - 300;
    const clickEvent = new MouseEvent('click', { bubbles: true });
    Object.defineProperty(clickEvent, 'target', { value: dialog, configurable: true });
    dialog.dispatchEvent(clickEvent);
    fixture.detectChanges();

    expect(dialog.open).toBe(false);
  });

  it('does not close when clicking inside the panel', () => {
    fixture.componentRef.setInput('flash', SAMPLE_FLASH);
    fixture.detectChanges();

    const panel: HTMLElement = fixture.nativeElement.querySelector('.flash-lightbox__panel');
    panel.click();
    fixture.detectChanges();

    expect(getDialog().open).toBe(true);
  });
});
