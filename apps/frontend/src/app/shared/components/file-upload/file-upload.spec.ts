import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FileUpload } from './file-upload';

function createFile(name: string, options?: { type?: string; sizeBytes?: number }): File {
  const type = options?.type ?? 'image/jpeg';
  const sizeBytes = options?.sizeBytes ?? 1024;
  const content = new Uint8Array(sizeBytes);
  return new File([content], name, { type });
}

function selectFiles(fixture: ComponentFixture<FileUpload>, files: File[]): void {
  const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new Event('change'));
  fixture.detectChanges();
}

describe('FileUpload', () => {
  let fixture: ComponentFixture<FileUpload>;
  let component: FileUpload;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FileUpload]
    }).compileComponents();

    fixture = TestBed.createComponent(FileUpload);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('id', 'test-upload');
    fixture.componentRef.setInput('labelKey', 'shared.fileUpload.testLabel');
    fixture.componentRef.setInput('multiple', true);
    fixture.componentRef.setInput('minFiles', 1);
    fixture.componentRef.setInput('maxFiles', 5);
    fixture.detectChanges();
  });

  it('shows the empty state when no files are selected', () => {
    expect(component.files()).toEqual([]);
    const emptyHint = fixture.nativeElement.querySelector('.file-upload__empty-hint');
    expect(emptyHint).toBeTruthy();
  });

  it('allows an optional empty selection while still rejecting invalid files', () => {
    fixture.componentRef.setInput('minFiles', 0);
    fixture.detectChanges();
    expect(component.valid()).toBe(true);
    expect(fixture.nativeElement.querySelector('.file-upload__required-mark')).toBeNull();
    selectFiles(fixture, [createFile('invalid.txt', { type: 'text/plain' })]);
    expect(component.valid()).toBe(false);
  });

  it('accepts a single valid file', () => {
    selectFiles(fixture, [createFile('ref-1.jpg')]);

    expect(component.files().map((file) => file.name)).toEqual(['ref-1.jpg']);
  });

  it('accepts exactly the maximum of 5 files', () => {
    const files = Array.from({ length: 5 }, (_, i) => createFile(`ref-${i}.jpg`));
    selectFiles(fixture, files);

    expect(component.files().length).toBe(5);
    const pickerButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.file-upload__picker-button'
    );
    expect(pickerButton.disabled).toBe(true);
    component.markAsTouched();
    fixture.detectChanges();
    expect(component.hasError()).toBe(false);
  });

  it('caps the selection at 5 files when 6 are selected without losing the first 5', () => {
    const files = Array.from({ length: 6 }, (_, i) => createFile(`ref-${i}.jpg`));
    selectFiles(fixture, files);

    expect(component.files().length).toBe(5);
    expect(component.files().map((file) => file.name)).toEqual([
      'ref-0.jpg',
      'ref-1.jpg',
      'ref-2.jpg',
      'ref-3.jpg',
      'ref-4.jpg'
    ]);
  });

  it('rejects an invalid MIME type while keeping the other valid files from the same selection', () => {
    const validFile = createFile('ref-1.jpg');
    const invalidFile = createFile('malware.exe', { type: 'application/octet-stream' });
    selectFiles(fixture, [validFile, invalidFile]);

    expect(component.files().map((file) => file.name)).toEqual(['ref-1.jpg']);
    component.markAsTouched();
    fixture.detectChanges();
    expect(component.hasError()).toBe(true);
  });

  it('rejects a file that exceeds the maximum size', () => {
    fixture.componentRef.setInput('maxFileSizeMb', 1);
    fixture.detectChanges();
    const oversizedFile = createFile('big.jpg', { sizeBytes: 2 * 1024 * 1024 });
    selectFiles(fixture, [oversizedFile]);

    expect(component.files()).toEqual([]);
  });

  it('removes an individual file and recalculates the required error', () => {
    selectFiles(fixture, [createFile('ref-1.jpg')]);
    component.markAsTouched();
    fixture.detectChanges();
    expect(component.hasError()).toBe(false);

    const removeButton: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.file-upload__remove-button'
    );
    removeButton.click();
    fixture.detectChanges();

    expect(component.files()).toEqual([]);
    expect(component.hasError()).toBe(true);
  });

  it('supports selecting multiple files at once', () => {
    selectFiles(fixture, [
      createFile('ref-1.jpg'),
      createFile('ref-2.jpg'),
      createFile('ref-3.jpg')
    ]);

    expect(component.files().length).toBe(3);
  });

  it('renders the selected file names in the DOM', () => {
    selectFiles(fixture, [createFile('vacation-photo.png', { type: 'image/png' })]);

    const fileNameElement: HTMLElement =
      fixture.nativeElement.querySelector('.file-upload__file-name');
    expect(fileNameElement.textContent).toContain('vacation-photo.png');
  });
});
