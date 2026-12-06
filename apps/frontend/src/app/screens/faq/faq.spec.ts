import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Faq } from './faq';

describe('Faq', () => {
  let fixture: ComponentFixture<Faq>;
  let component: Faq;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Faq]
    }).compileComponents();

    fixture = TestBed.createComponent(Faq);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the faq title heading', () => {
    const title = fixture.nativeElement.querySelector('.faq__title');
    expect(title).toBeTruthy();
  });

  it('renders the faq subtitle below the title', () => {
    const subtitle = fixture.nativeElement.querySelector('.faq__subtitle');
    expect(subtitle).toBeTruthy();
    expect(subtitle.textContent?.trim().length).toBeGreaterThan(0);
  });

  it('starts with the first accordion item expanded by default', () => {
    const firstButton: HTMLButtonElement = fixture.nativeElement.querySelector('.accordion-button');
    const firstCollapse: HTMLElement = fixture.nativeElement.querySelector('.accordion-collapse');

    expect(firstButton.classList.contains('collapsed')).toBe(false);
    expect(firstButton.getAttribute('aria-expanded')).toBe('true');
    expect(firstCollapse.classList.contains('show')).toBe(true);
  });
});
