import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { FlashCard } from './flash-card';
import { Flash } from '../flashes.model';

const AVAILABLE_FLASH: Flash = {
  id: 'flash-1',
  name: 'Borboleta',
  imageUrl: '/img.jpg',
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
      '.flash-card__image-trigger'
    );
    const image: HTMLImageElement = fixture.nativeElement.querySelector('.flash-card__image');
    expect(trigger).toBeTruthy();
    expect(image.alt).toBe('Borboleta');
    const name: HTMLElement = fixture.nativeElement.querySelector('.flash-card__name');
    const price: HTMLElement = fixture.nativeElement.querySelector('.flash-card__price');
    expect(name.textContent).toContain('Borboleta');
    expect(price.textContent).toContain('250');
  });

  it('emits imageSelected when the image is clicked', async () => {
    await createWith(AVAILABLE_FLASH);
    const spy = vi.fn();
    component.imageSelected.subscribe(spy);

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.flash-card__image-trigger'
    );
    trigger.click();

    expect(spy).toHaveBeenCalledWith(AVAILABLE_FLASH);
  });

  it('emits imageSelected on Enter/Space keydown', async () => {
    await createWith(AVAILABLE_FLASH);
    const spy = vi.fn();
    component.imageSelected.subscribe(spy);

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.flash-card__image-trigger'
    );
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('shows a status badge for an unavailable flash', async () => {
    await createWith(RESERVED_FLASH);

    const badge: HTMLElement = fixture.nativeElement.querySelector('.flash-card__status-badge');
    expect(badge).toBeTruthy();
  });
});
