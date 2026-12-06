import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { RequestCtaButton } from './request-cta-button';

describe('RequestCtaButton', () => {
  let fixture: ComponentFixture<RequestCtaButton>;
  let component: RequestCtaButton;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RequestCtaButton]
    }).compileComponents();

    fixture = TestBed.createComponent(RequestCtaButton);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('emits pressed on click', () => {
    const pressedSpy = vi.fn();
    component.pressed.subscribe(pressedSpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.click();

    expect(pressedSpy).toHaveBeenCalledTimes(1);
  });

  it('respects disabled and type inputs', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.componentRef.setInput('type', 'submit');
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('type')).toBe('submit');
  });
});
