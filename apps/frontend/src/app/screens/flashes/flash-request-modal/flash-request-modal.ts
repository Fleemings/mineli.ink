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
import { closeDialogElement, handleDialogKeydown, restoreDialogFocus } from '../dialog.utils';
import { Flash, FlashRequestPayload } from '../flashes.model';
import { AvailabilitySelector } from '../../../shared/components/availability-selector/availability-selector';
import {
  AvailabilityDayPeriodValue,
  AvailabilitySelection,
  AvailabilityWeekdayValue
} from '../../../shared/components/availability-selector/availability-selector.model';
import { AuthService } from '../../../core/services/auth/auth.service';
import { LoadingSpinner } from '../../../shared/components/loading-spinner/loading-spinner';
import type { ApiErrorDetailView } from '../../../core/api/api-error.utils';
import { ApiErrorDetails } from '../../../shared/components/api-error-details/api-error-details';

const PHONE_NUMBER_PATTERN = /^\+?[0-9 ()-]{7,20}$/;

interface FlashRequestFormModel {
  name: string;
  email: string;
  phoneNumber: string;
  availabilityYear: number;
  availabilityMonths: number[];
  availabilityWeekdays: AvailabilityWeekdayValue[];
  availabilityDayPeriods: AvailabilityDayPeriodValue[];
}

@Component({
  selector: 'app-flash-request-modal',
  standalone: true,
  imports: [TranslatePipe, FormField, AvailabilitySelector, LoadingSpinner, ApiErrorDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flash-request-modal.html',
  styleUrl: './flash-request-modal.sass'
})
export class FlashRequestModal {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly authService = inject(AuthService);

  readonly flash = input<Flash | null>(null);
  readonly submitting = input(false);
  readonly submitError = input<string | null>(null);
  readonly submitErrorDetails = input<readonly ApiErrorDetailView[]>([]);

  readonly closed = output<void>();
  readonly submitted = output<FlashRequestPayload>();

  private readonly dialogElementRef = viewChild<ElementRef<HTMLDialogElement>>('dialogElement');
  private readonly firstFieldRef = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  protected readonly availabilitySelector = viewChild<AvailabilitySelector>('availabilitySelector');

  private previouslyFocusedElement: HTMLElement | null = null;

  protected readonly formModel = signal<FlashRequestFormModel>({
    name: '',
    email: '',
    phoneNumber: '',
    availabilityYear: new Date().getUTCFullYear(),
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
    const dialogEl = this.dialogElement();
    if (dialogEl) {
      handleDialogKeydown(event, dialogEl, this.document, () => this.dismiss());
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
    this.submitted.emit({
      name: model.name.trim(),
      email: model.email.trim(),
      phoneNumber: model.phoneNumber.trim(),
      availabilityYear: model.availabilityYear,
      availabilityMonths: model.availabilityMonths,
      availabilityWeekdays: model.availabilityWeekdays,
      availabilityDayPeriods: model.availabilityDayPeriods
    });
  }

  protected dismiss(): void {
    closeDialogElement(this.dialogElement(), () => this.onDialogClosed());
  }

  resetForm(): void {
    const user = this.authService.user();
    this.formModel.set({
      name: user?.name ?? '',
      email: user?.email ?? '',
      phoneNumber: '',
      availabilityYear: new Date().getUTCFullYear(),
      availabilityMonths: [],
      availabilityWeekdays: [],
      availabilityDayPeriods: []
    });
    this.availabilitySelector()?.resetTouched();
  }

  protected availabilitySelection(): AvailabilitySelection {
    const model = this.formModel();
    return {
      availabilityYear: model.availabilityYear,
      availabilityMonths: model.availabilityMonths,
      availabilityWeekdays: model.availabilityWeekdays,
      availabilityDayPeriods: model.availabilityDayPeriods
    };
  }

  protected onAvailabilityChanged(selection: AvailabilitySelection): void {
    this.formModel.update((current) => ({
      ...current,
      availabilityYear: selection.availabilityYear,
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
    this.prefillUserIdentity();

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

  private prefillUserIdentity(): void {
    const user = this.authService.user();
    if (!user) {
      return;
    }

    this.formModel.update((current) => ({
      ...current,
      name: current.name.trim() ? current.name : user.name,
      email: current.email.trim() ? current.email : user.email
    }));
  }

  private closeDialog(): void {
    closeDialogElement(this.dialogElement());
  }

  private restoreFocus(): void {
    restoreDialogFocus(this.document, this.isBrowser, this.previouslyFocusedElement);
    this.previouslyFocusedElement = null;
  }
}
