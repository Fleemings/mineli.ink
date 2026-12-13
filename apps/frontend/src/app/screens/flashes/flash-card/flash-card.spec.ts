import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { FlashCard } from './flash-card';
import { Flash } from '../flashes.model';

const AVAILABLE_FLASH: Flash = {
  id: 'flash-1',
  name: 'Borboleta',
  description: 'Descrição do flash',
  imageUrls: ['/img.jpg'],
  size: '6cm x 6cm',
  price: 250,
  status: 'available'
};

const RESERVED_FLASH: Flash = {
  ...AVAILABLE_FLASH,
  id: 'flash-2',
  status: 'reserved'
};

describe('FlashCard', () => {
  let fixture: ComponentFixture<FlashCard>;
  let component: FlashCard;

  async function createWith(flash: Flash): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [FlashCard]
    }).compileComponents();

    fixture = TestBed.createComponent(FlashCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('flash', flash);
    fixture.detectChanges();
  }

  it('should create', async () => {
    await createWith(AVAILABLE_FLASH);
    expect(component).toBeTruthy();
  });

  it('renders the flash image trigger', async () => {
    await createWith(AVAILABLE_FLASH);

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.image-carousel__image-trigger'
    );
    const image: HTMLImageElement = fixture.nativeElement.querySelector('.image-carousel__image');
    expect(trigger).toBeTruthy();
    expect(image.alt).toBe('Borboleta');
    const name: HTMLElement = fixture.nativeElement.querySelector('.flash-card__name');
    const description: HTMLElement = fixture.nativeElement.querySelector(
      '.flash-card__description'
    );
    const price: HTMLElement = fixture.nativeElement.querySelector('.flash-card__price');
    expect(name.textContent).toContain('Borboleta');
    expect(description.textContent).toContain('Descrição do flash');
    expect(price.textContent).toContain('250');
  });

  it('emits imageSelected when the image is clicked', async () => {
    await createWith(AVAILABLE_FLASH);
    const spy = vi.fn();
    component.imageSelected.subscribe(spy);

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.image-carousel__image-trigger'
    );
    trigger.click();

    expect(spy).toHaveBeenCalledWith(AVAILABLE_FLASH);
  });

  it('provides a native button for keyboard activation', async () => {
    await createWith(AVAILABLE_FLASH);
    const spy = vi.fn();
    component.imageSelected.subscribe(spy);

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.image-carousel__image-trigger'
    );
    expect(trigger.type).toBe('button');
    expect(trigger.tabIndex).toBe(0);
    trigger.click();

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('shows a status badge for an unavailable flash', async () => {
    await createWith(RESERVED_FLASH);

    const badge: HTMLElement = fixture.nativeElement.querySelector('.flash-card__status-badge');
    expect(badge).toBeTruthy();
  });

  it('changes photos with an arrow without opening the lightbox', async () => {
    const flash = { ...AVAILABLE_FLASH, imageUrls: ['/front.jpg', '/detail.jpg'] };
    await createWith(flash);
    const selected = vi.fn();
    component.imageSelected.subscribe(selected);
    fixture.nativeElement.querySelector('.image-carousel__arrow--next').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.image-carousel__track').style.transform).toContain(
      '-100%'
    );
    expect(selected).not.toHaveBeenCalled();
    fixture.nativeElement.querySelectorAll('.image-carousel__image-trigger')[1].click();
    expect(selected).toHaveBeenCalledWith(flash);
  });
});
