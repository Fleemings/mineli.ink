import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormField, email, form, required } from '@angular/forms/signals';
import { TranslatePipe } from '../../pipes/translate.pipe';
import {
  SubmissionStatus,
  SubmissionStatusVariant
} from '../../shared/components/submission-status/submission-status';
import { FileUpload } from '../../shared/components/file-upload/file-upload';
import { BookingService } from '../../core/services/booking/booking.service';
import { getApproximateSizeLabelKey, getStepTitleKey } from './booking-form.utils';
import {
  APPROXIMATE_SIZE_OPTIONS,
  ApproximateSizeValue,
  BookingFormModel,
  MAX_REFERENCE_IMAGES,
  MIN_REFERENCE_IMAGES
} from './booking.model';
import { NgOptimizedImage } from '@angular/common';
import { ScrambleTitleDirective } from '../../shared/directives/scramble-title.directive';
import { LoggerService } from '../../core/services/logger/logger.service';
import { AvailabilitySelection } from '../../shared/components/availability-selector/availability-selector.model';
import { AvailabilitySelector } from '../../shared/components/availability-selector/availability-selector';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { readApiError, type ApiErrorDetailView } from '../../core/api/api-error.utils';
import { getAvailabilityValidationErrorCode } from '../../shared/components/availability-selector/availability-selector.utils';

type BookingStep = 1 | 2 | 3;

function createInitialBookingModel(): BookingFormModel {
  const today = new Date();
  return {
    name: '',
    email: '',
    placement: '',
    approximateSize: '',
    likedWorkReason: '',
    availabilityYear: today.getUTCFullYear(),
    availabilityMonths: [],
    availabilityWeekdays: [],
    availabilityDayPeriods: []
  };
}

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [
    TranslatePipe,
    LoadingSpinner,
    FormField,
    FileUpload,
    AvailabilitySelector,
    SubmissionStatus,
    NgOptimizedImage,
    ScrambleTitleDirective
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booking.html',
  styleUrl: './booking.sass'
})
export class Booking {
  private readonly bookingService = inject(BookingService);
  private readonly logger = inject(LoggerService);

  protected readonly totalSteps = 3;
  protected readonly minReferenceImages = MIN_REFERENCE_IMAGES;
  protected readonly maxReferenceImages = MAX_REFERENCE_IMAGES;
  protected readonly currentStep = signal<BookingStep>(1);
  protected readonly progressPercent = computed(
    () => ((this.currentStep() - 1) / (this.totalSteps - 1)) * 100
  );
  protected readonly submitted = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly submitErrorDetails = signal<ApiErrorDetailView[]>([]);

  /**
   * Drives the `SubmissionStatus` toast: `null` while neither `submitted` nor
   * `submitError` is set, otherwise the variant to render. Success takes priority,
   * but in practice the two signals are mutually exclusive (see `onSubmit`).
   */
  protected readonly submissionStatusVariant = computed<SubmissionStatusVariant | null>(() => {
    if (this.submitted()) {
      return 'success';
    }
    return this.submitError() ? 'error' : null;
  });

  protected readonly submissionStatusMessageKey = computed(
    () => this.submitError() ?? 'booking.form.success'
  );
  protected readonly approximateSizeOptions = APPROXIMATE_SIZE_OPTIONS;

  private readonly stepFields: Readonly<Record<BookingStep, readonly (keyof BookingFormModel)[]>> =
    {
      1: ['name', 'email'],
      2: ['placement', 'approximateSize'],
      3: []
    };

  private readonly bookingModel = signal<BookingFormModel>(createInitialBookingModel());
  protected readonly availabilitySelection = computed<AvailabilitySelection>(() => ({
    availabilityYear: this.bookingModel().availabilityYear,
    availabilityMonths: this.bookingModel().availabilityMonths,
    availabilityWeekdays: this.bookingModel().availabilityWeekdays,
    availabilityDayPeriods: this.bookingModel().availabilityDayPeriods
  }));

  protected referenceImageFiles = signal<File[]>([]);
  protected placementPhotoFiles = signal<File[]>([]);

  protected readonly referenceImagesUpload = viewChild<FileUpload>('referenceImagesUpload');
  protected readonly placementPhotoUpload = viewChild<FileUpload>('placementPhotoUpload');
  protected readonly availabilitySelector = viewChild<AvailabilitySelector>('availabilitySelector');

  protected readonly bookingForm = form(this.bookingModel, (path) => {
    required(path.name);
    required(path.email);
    email(path.email);
    required(path.placement);
    required(path.approximateSize);
  });

  protected readonly getStepTitleKey = getStepTitleKey;

  protected isCurrentStep(step: BookingStep): boolean {
    return this.currentStep() === step;
  }

  protected getApproximateSizeLabelKey(value: ApproximateSizeValue): string {
    return getApproximateSizeLabelKey(value);
  }

  protected getFieldErrorMessageKey(fieldName: keyof BookingFormModel): string | null {
    const field = this.bookingForm[fieldName];
    const fieldState = field();
    if (!fieldState.touched()) {
      return null;
    }

    const [firstError] = fieldState.errors();
    return firstError ? `booking.form.errors.${fieldName}.${firstError.kind}` : null;
  }

  protected onAvailabilityChanged(selection: AvailabilitySelection): void {
    this.bookingModel.update((current) => ({
      ...current,
      availabilityYear: selection.availabilityYear,
      availabilityMonths: selection.availabilityMonths,
      availabilityWeekdays: selection.availabilityWeekdays,
      availabilityDayPeriods: selection.availabilityDayPeriods
    }));
  }

  protected goToNextStep(): void {
    const step = this.currentStep();
    this.markStepAsTouched(step);
    if (this.hasStepErrors(step)) {
      return;
    }

    if (step < this.totalSteps) {
      this.currentStep.set((step + 1) as BookingStep);
    }
  }

  protected goToPreviousStep(): void {
    const step = this.currentStep();
    if (step > 1) {
      this.currentStep.set((step - 1) as BookingStep);
    }
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.submitting()) {
      return;
    }

    this.bookingForm().markAsTouched();
    this.referenceImagesUpload()?.markAsTouched();
    this.placementPhotoUpload()?.markAsTouched();
    const firstInvalidStep = this.findFirstInvalidStep();
    if (firstInvalidStep) {
      this.currentStep.set(firstInvalidStep);
      if (firstInvalidStep === 3) {
        queueMicrotask(() => this.availabilitySelector()?.markAsTouched());
      }
      return;
    }

    this.submitting.set(true);
    this.submitError.set(null);
    this.submitErrorDetails.set([]);
    try {
      await this.bookingService.submit({
        ...this.bookingModel(),
        approximateSize: this.bookingModel().approximateSize as ApproximateSizeValue,
        referenceImages: this.referenceImageFiles(),
        placementPhoto: this.placementPhotoFiles()
      });
      this.submitted.set(true);
      this.resetForm();
    } catch (error) {
      const apiError = readApiError(error);
      this.submitError.set(apiError.messageKey);
      this.submitErrorDetails.set(apiError.details);
      this.logger.error('Failed to submit booking form.', error);
    } finally {
      this.submitting.set(false);
    }
  }

  protected onSubmissionStatusDismissed(): void {
    this.submitted.set(false);
    this.submitError.set(null);
  }

  /**
   * Returns the form to a clean, blank state after a successful submission: resets the
   * reactive form's values/touched/dirty state, clears both upload controls, and jumps
   * back to the first step so the user can start a new request without any leftover data.
   */
  private resetForm(): void {
    this.bookingForm().reset(createInitialBookingModel());
    this.referenceImagesUpload()?.reset();
    this.placementPhotoUpload()?.reset();
    this.availabilitySelector()?.resetTouched();
    this.currentStep.set(1);
  }

  private markStepAsTouched(step: BookingStep): void {
    for (const fieldName of this.stepFields[step]) {
      this.bookingForm[fieldName]().markAsTouched();
    }

    if (step === 2) {
      this.referenceImagesUpload()?.markAsTouched();
      this.placementPhotoUpload()?.markAsTouched();
      return;
    }

    if (step === 3) {
      this.availabilitySelector()?.markAsTouched();
    }
  }

  private hasStepErrors(step: BookingStep): boolean {
    if (step === 2) {
      const hasFieldErrors = this.stepFields[step].some((fieldName) =>
        this.bookingForm[fieldName]().invalid()
      );
      const referenceImagesInvalid =
        this.referenceImagesUpload()?.hasError() ??
        this.referenceImageFiles().length < MIN_REFERENCE_IMAGES;
      const placementPhotoInvalid =
        this.placementPhotoUpload()?.hasError() ?? this.placementPhotoFiles().length < 1;
      return hasFieldErrors || referenceImagesInvalid || placementPhotoInvalid;
    }

    if (step === 3) {
      return (
        getAvailabilityValidationErrorCode(
          {
            availabilityYear: this.bookingModel().availabilityYear,
            availabilityMonths: this.bookingModel().availabilityMonths,
            availabilityWeekdays: this.bookingModel().availabilityWeekdays,
            availabilityDayPeriods: this.bookingModel().availabilityDayPeriods
          },
          new Date()
        ) !== null
      );
    }

    return this.stepFields[step].some((fieldName) => this.bookingForm[fieldName]().invalid());
  }

  private findFirstInvalidStep(): BookingStep | null {
    const steps: BookingStep[] = [1, 2, 3];
    return steps.find((step) => this.hasStepErrors(step)) ?? null;
  }
}
