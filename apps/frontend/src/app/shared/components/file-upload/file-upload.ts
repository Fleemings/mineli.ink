import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import {
  DEFAULT_ACCEPTED_IMAGE_MIME_TYPES,
  DEFAULT_MAX_FILE_SIZE_MB,
  FileUploadErrorCode
} from './file-upload.model';

const DISABLE_MULTI_PICKER_AT_FILES_COUNT = 5;
@Component({
  selector: 'app-file-upload',
  standalone: true,
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-upload.html',
  styleUrl: './file-upload.sass'
})
export class FileUpload {
  readonly id = input.required<string>();
  readonly labelKey = input.required<string>();
  readonly hintKey = input<string | null>(null);
  readonly multiple = input<boolean>(false);
  readonly minFiles = input<number>(1);
  readonly maxFiles = input<number>(1);
  readonly accept = input<string>('image/*');
  readonly acceptedMimeTypes = input<readonly string[]>(DEFAULT_ACCEPTED_IMAGE_MIME_TYPES);
  readonly maxFileSizeMb = input<number>(DEFAULT_MAX_FILE_SIZE_MB);

  readonly files = model<File[]>([]);

  protected readonly touched = signal(false);
  protected readonly rejectedFileNames = signal<readonly string[]>([]);

  protected readonly errorCode = computed<FileUploadErrorCode | null>(() => {
    if (this.rejectedFileNames().length > 0) {
      return 'invalidFiles';
    }

    const count = this.files().length;
    if (count < this.minFiles()) {
      return 'required';
    }

    if (count > this.maxFiles()) {
      return 'max';
    }

    return null;
  });

  readonly valid = computed(() => this.errorCode() === null);
  readonly hasError = computed(() => this.touched() && this.errorCode() !== null);

  protected readonly errorMessageKey = computed(() => {
    const code = this.errorCode();
    return code ? `shared.fileUpload.errors.${code}` : null;
  });

  protected readonly isPickerDisabled = computed(() => {
    if (!this.multiple()) {
      return false;
    }

    const disableAt = Math.min(this.maxFiles(), DISABLE_MULTI_PICKER_AT_FILES_COUNT);
    return this.files().length >= disableAt;
  });

  markAsTouched(): void {
    this.touched.set(true);
  }

  /** Clears any selected files and returns the control to its untouched, pristine state. */
  reset(): void {
    this.touched.set(false);
    this.rejectedFileNames.set([]);
    this.files.set([]);
  }

  protected openPicker(input: HTMLInputElement): void {
    if (this.isPickerDisabled()) {
      return;
    }
    input.click();
  }

  protected onFilesSelected(event: Event): void {
    this.touched.set(true);
    const input = event.target as HTMLInputElement;
    const incoming = Array.from(input.files ?? []);
    // Reset the native input so re-selecting the exact same file(s) still fires a change event.
    input.value = '';

    if (incoming.length === 0) {
      return;
    }

    const valid: File[] = [];
    const rejected: string[] = [];
    for (const file of incoming) {
      if (this.isFileValid(file)) {
        valid.push(file);
      } else {
        rejected.push(file.name);
      }
    }
    this.rejectedFileNames.set(rejected);

    const merged = this.multiple() ? [...this.files(), ...valid] : valid.slice(0, 1);
    this.files.set(merged.slice(0, this.maxFiles()));
  }

  protected removeFile(index: number): void {
    this.touched.set(true);
    this.rejectedFileNames.set([]);
    const next = this.files().slice();
    next.splice(index, 1);
    this.files.set(next);
  }

  private isFileValid(file: File): boolean {
    const withinSize = file.size <= this.maxFileSizeMb() * 1024 * 1024;
    const acceptedType = this.acceptedMimeTypes().includes(file.type);
    return withinSize && acceptedType;
  }
}
