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
});
