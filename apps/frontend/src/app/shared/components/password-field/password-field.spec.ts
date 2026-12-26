import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, required, validate } from '@angular/forms/signals';
import { vi } from 'vitest';
import { I18nService } from '../../../core/services/i18n/i18n.service';
import { isValidNewPassword } from '../../forms/password-policy';
import { PasswordField } from './password-field';

@Component({
  imports: [PasswordField],
  template: `
    <form>
      <label for="password">Password</label>
      <app-password-field
        inputId="password"
        [field]="passwordForm.password"
        [showRequirements]="true"
      />
    </form>
  `
})
class TestHost {
  readonly model = signal({ password: '' });
  readonly passwordForm = form(this.model, (path) => {
    required(path.password);
    validate(path.password, ({ value }) =>
      isValidNewPassword(value()) ? null : { kind: 'passwordPolicy' }
    );
  });
}

describe('PasswordField', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHost],
      providers: [{ provide: I18nService, useValue: { translate: (key: string) => key } }]
    }).compileComponents();
  });

  it('updates requirement states and form value as the user types', () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const list: HTMLUListElement = fixture.nativeElement.querySelector('ul');

    expect(list.querySelectorAll('.password-field__requirement--error')).toHaveLength(0);
    expect(input.getAttribute('aria-describedby')).toBe('password-requirements');
    input.value = 'Abc';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.model().password).toBe('Abc');
    expect(list.querySelectorAll('.password-field__requirement--success')).toHaveLength(1);
    expect(list.querySelectorAll('.password-field__requirement--error')).toHaveLength(3);
    expect(input.getAttribute('aria-invalid')).toBe('true');

    input.value = 'Password123!';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(list.querySelectorAll('.password-field__requirement--success')).toHaveLength(4);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('shows errors when the form is submitted without interacting', () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    fixture.componentInstance.passwordForm().markAsTouched();
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelectorAll('.password-field__requirement--error')
    ).toHaveLength(4);
  });

  it('toggles password visibility without submitting the form or changing its value', () => {
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    const formElement: HTMLFormElement = fixture.nativeElement.querySelector('form');
    const submit = vi.fn((event: Event) => event.preventDefault());
    formElement.addEventListener('submit', submit);
    input.value = 'Password123!';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(input.type).toBe('password');
    expect(button.getAttribute('aria-label')).toBe('auth.password.show');
    button.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(input.value).toBe('Password123!');
    expect(button.getAttribute('aria-label')).toBe('auth.password.hide');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.querySelector('.password-field__slash--visible')).not.toBeNull();
    expect(submit).not.toHaveBeenCalled();

    button.click();
    fixture.detectChanges();
    expect(input.type).toBe('password');
    expect(fixture.componentInstance.model().password).toBe('Password123!');
  });
});
