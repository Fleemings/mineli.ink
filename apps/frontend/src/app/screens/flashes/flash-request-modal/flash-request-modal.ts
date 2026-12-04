import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import {
  FormField,
  form,
  pattern,
  required,
  email as emailValidator
} from '@angular/forms/signals';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { trapDialogFocus } from '../dialog-focus-trap.util';
import { Flash, FlashRequestPayload } from '../flashes.model';
import { AvailabilitySelector } from '../../../shared/components/availability-selector/availability-selector';
import {
  AvailabilityDayPeriodValue,
  AvailabilitySelection,
  AvailabilityWeekdayValue
} from '../../../shared/components/availability-selector/availability-selector.model';
import { inferAvailabilityYear } from '../../../shared/components/availability-selector/availability-selector.utils';

const PHONE_NUMBER_PATTERN = /^\+?[0-9 ()-]{7,20}$/;

interface FlashRequestFormModel {
  name: string;
  email: string;
  phoneNumber: string;
  availabilityMonths: number[];
  availabilityWeekdays: AvailabilityWeekdayValue[];
  availabilityDayPeriods: AvailabilityDayPeriodValue[];
}

/**
 * Accessible per-flash request dialog ("Quero esse"). Reuses the same native
 * `<dialog>` accessible-modal pattern as `ConfirmationModal`/`FlashLightbox`. The
 * selected flash's id/name are supplied via the `flash` input and always sent as part
 * of the submitted payload - never editable by the user.
 */
@Component({
  selector: 'app-flash-request-modal',
  standalone: true,
  imports: [TranslatePipe, FormField, AvailabilitySelector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flash-request-modal.html',
  styleUrl: './flash-request-modal.sass'
})
export class FlashRequestModal {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly flash = input<Flash | null>(null);
  readonly submitting = input(false);
  readonly submitError = input<string | null>(null);

  readonly closed = output<void>();
  readonly submitted = output<FlashRequestPayload>();

  private readonly dialogElementRef = viewChild<ElementRef<HTMLDialogElement>>('dialogElement');
  private readonly firstFieldRef = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  protected readonly availabilitySelector = viewChild<AvailabilitySelector>('availabilitySelector');
  private readonly today = new Date();

  private previouslyFocusedElement: HTMLElement | null = null;

  protected readonly formModel = signal<FlashRequestFormModel>({
    name: '',
    email: '',
    phoneNumber: '',
    availabilityMonths: [],
    availabilityWeekdays: [],
    availabilityDayPeriods: []
  });

  protected readonly requestForm = form(this.formModel, (path) => {
    required(path.name);
    required(path.email);
    emailValidator(path.email);
    required(path.phoneNumber);
    pattern(path.phoneNumber, PHONE_NUMBER_PATTERN);
  });

  constructor() {
    effect(() => {
      if (this.flash()) {
        this.openDialog();
      } else {
        this.closeDialog();
      }
    });
  }

  protected getFieldErrorMessageKey(fieldName: keyof FlashRequestFormModel): string | null {
    const field = this.requestForm[fieldName];
    const fieldState = field();
    if (!fieldState.touched()) {
      return null;
    }

    const [firstError] = fieldState.errors();
    return firstError ? `flashes.requestModal.errors.${fieldName}.${firstError.kind}` : null;
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.dismiss();
  }

  protected onDialogClosed(): void {
    this.restoreFocus();
    this.closed.emit();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialogElement()) {
      this.dismiss();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.dismiss();
      return;
    }

    if (event.key === 'Tab') {
      const dialogEl = this.dialogElement();
      if (dialogEl) {
        trapDialogFocus(event, dialogEl, this.document);
      }
    }
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (this.submitting()) {
      return;
    }

    this.requestForm().markAsTouched();
    this.availabilitySelector()?.markAsTouched();
    if (this.requestForm().invalid() || this.availabilitySelector()?.hasError()) {
      return;
    }

    const model = this.formModel();
    const availabilityYear = inferAvailabilityYear(
      model.availabilityMonths,
      model.availabilityWeekdays,
      this.today
    );
    this.submitted.emit({
      name: model.name.trim(),
      email: model.email.trim(),
      phoneNumber: model.phoneNumber.trim(),
      availabilityYear,
      availabilityMonths: model.availabilityMonths,
      availabilityWeekdays: model.availabilityWeekdays,
      availabilityDayPeriods: model.availabilityDayPeriods
    });
  }

  protected dismiss(): void {
    const dialogEl = this.dialogElement();
    if (!dialogEl?.open) {
      return;
    }

    if (typeof dialogEl.close === 'function') {
      dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
      this.onDialogClosed();
    }
  }

  resetForm(): void {
    this.formModel.set({
      name: '',
      email: '',
      phoneNumber: '',
      availabilityMonths: [],
      availabilityWeekdays: [],
      availabilityDayPeriods: []
    });
    this.availabilitySelector()?.resetTouched();
  }

  protected availabilitySelection(): AvailabilitySelection {
    const model = this.formModel();
    return {
      availabilityYear: this.today.getFullYear(),
      availabilityMonths: model.availabilityMonths,
      availabilityWeekdays: model.availabilityWeekdays,
      availabilityDayPeriods: model.availabilityDayPeriods
    };
  }

  protected onAvailabilityChanged(selection: AvailabilitySelection): void {
    this.formModel.update((current) => ({
      ...current,
      availabilityMonths: selection.availabilityMonths,
      availabilityWeekdays: selection.availabilityWeekdays,
      availabilityDayPeriods: selection.availabilityDayPeriods
    }));
  }

  private dialogElement(): HTMLDialogElement | undefined {
    return this.dialogElementRef()?.nativeElement;
  }

  private openDialog(): void {
    const dialogEl = this.dialogElement();
    if (!dialogEl || dialogEl.open) {
      return;
    }

    if (this.isBrowser) {
      this.previouslyFocusedElement = this.document.activeElement as HTMLElement | null;
    }

    if (typeof dialogEl.showModal === 'function') {
      dialogEl.showModal();
    } else {
      dialogEl.setAttribute('open', '');
    }

    if (this.isBrowser) {
      queueMicrotask(() => this.firstFieldRef()?.nativeElement.focus());
      this.document.body.style.overflow = 'hidden';
    }
  }

  private closeDialog(): void {
    const dialogEl = this.dialogElement();
    if (!dialogEl?.open) {
      return;
    }

    if (typeof dialogEl.close === 'function') {
      dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
    }
  }

  private restoreFocus(): void {
    if (this.isBrowser) {
      this.document.body.style.overflow = '';
    }
    this.previouslyFocusedElement?.focus();
    this.previouslyFocusedElement = null;
  }
}
