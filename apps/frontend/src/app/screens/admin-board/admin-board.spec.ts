import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AdminBoardService } from '../../core/services/admin/admin-board.service';
import { I18nService } from '../../core/services/i18n/i18n.service';
import { AdminBoard } from './admin-board';

describe('AdminBoard', () => {
  const service = {
    listProducts: vi.fn(),
    listCategories: vi.fn(),
    listSubCategories: vi.fn(),
    createCategory: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    uploadImage: vi.fn()
  };
  let fixture: ComponentFixture<AdminBoard>;

  beforeEach(async () => {
    service.listProducts.mockReset().mockResolvedValue([
      {
        id: 'p-1',
        name: 'Flash',
        description: null,
        imageUrls: ['flash/a.jpg'],
        size: '7cm',
        price: 100,
        status: 'reserved',
        category: { id: 'c-1', name: 'FLASH' },
        subCategoryNames: ['Nature'],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z'
      }
    ]);
    service.listCategories.mockReset().mockResolvedValue([{ id: 'c-1', name: 'FLASH' }]);
    service.listSubCategories.mockReset().mockResolvedValue(['Nature', 'Sea']);
    service.updateProduct.mockReset().mockResolvedValue(undefined);
    service.createCategory.mockReset();
    service.createProduct.mockReset().mockResolvedValue(undefined);
    service.uploadImage.mockReset().mockResolvedValue('flash/new.jpg');
    await TestBed.configureTestingModule({
      imports: [AdminBoard],
      providers: [
        { provide: AdminBoardService, useValue: service },
        { provide: I18nService, useValue: { translate: (key: string) => key } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(AdminBoard);
    fixture.detectChanges();
    await fixture.whenStable();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('button.btn-outline-secondary')).toBeTruthy();
    });
  });

  function buttonContaining(text: string): HTMLButtonElement {
    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button')
    );
    const button = buttons.find((item) => item.textContent?.includes(text));
    if (!button) throw new Error(`Button not found: ${text}`);
    return button;
  }

  function setInput(id: string, value: string): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector(`#${id}`);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function selectFiles(files: File[]): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function submit(): void {
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  }

  function startCreate(selectCategory = true): void {
    buttonContaining('adminBoard.actions.newProduct').click();
    fixture.detectChanges();
    const category: HTMLSelectElement = fixture.nativeElement.querySelector('#product-category');
    expect(category.value).toBe('');
    if (selectCategory) {
      category.value = 'c-1';
      category.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }
  }

  it('associates the subcategory selector with its visible label and value', () => {
    startCreate();
    const summary: HTMLElement = fixture.nativeElement.querySelector(
      '.admin-board__subcategories summary'
    );
    expect(summary.getAttribute('aria-labelledby')).toBe(
      'product-subcategories-label product-subcategories-value'
    );
    expect(
      fixture.nativeElement.querySelector('#product-subcategories-label').textContent
    ).toContain('adminBoard.form.subCategories.label');
    expect(fixture.nativeElement.querySelector('#product-subcategories-value')).toBeTruthy();
  });

  it('edits subcategories and keeps existing images while uploading new images on save', async () => {
    buttonContaining('adminBoard.actions.edit').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#product-status').value).toBe('reserved');
    const image: HTMLImageElement = fixture.nativeElement.querySelector('.admin-board__images img');
    expect(image.getAttribute('src')).toContain('/api/media/flash/a.jpg');
    const checkboxes: NodeListOf<HTMLInputElement> = fixture.nativeElement.querySelectorAll(
      '.admin-board__subcategory-options input'
    );
    expect(checkboxes[0].checked).toBe(true);
    checkboxes[1].click();
    fixture.detectChanges();
    selectFiles([new File(['data'], 'new.jpg', { type: 'image/jpeg' })]);
    expect(service.uploadImage).not.toHaveBeenCalled();

    submit();
    await vi.waitFor(() => {
      expect(service.updateProduct).toHaveBeenCalledWith(
        'p-1',
        expect.objectContaining({
          subCategoryNames: ['Nature', 'Sea'],
          imageUrls: ['flash/a.jpg', 'flash/new.jpg']
        })
      );
    });
  });

  it('does not upload until all required product fields are valid', async () => {
    startCreate();
    selectFiles([new File(['data'], 'new.jpg', { type: 'image/jpeg' })]);
    submit();
    expect(service.uploadImage).not.toHaveBeenCalled();
    setInput('product-name', '  ');
    setInput('product-size', '7cm');
    setInput('product-price', '100');
    submit();
    expect(service.uploadImage).not.toHaveBeenCalled();
    setInput('product-name', 'Flash');
    submit();
    await vi.waitFor(() => expect(service.createProduct).toHaveBeenCalledTimes(1));
    expect(service.uploadImage).toHaveBeenCalledTimes(1);
  });

  it('reuses completed uploads after partial upload and product save failures', async () => {
    startCreate();
    setInput('product-name', 'Flash');
    setInput('product-size', '7cm');
    setInput('product-price', '100');
    selectFiles([
      new File(['one'], 'one.jpg', { type: 'image/jpeg' }),
      new File(['two'], 'two.jpg', { type: 'image/jpeg' })
    ]);
    service.uploadImage
      .mockResolvedValueOnce('flash/one.jpg')
      .mockRejectedValueOnce(new Error('upload failed'))
      .mockResolvedValueOnce('flash/two.jpg');
    service.createProduct
      .mockRejectedValueOnce(new Error('save failed'))
      .mockResolvedValueOnce(undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    submit();
    await vi.waitFor(() => expect(service.uploadImage).toHaveBeenCalledTimes(2));
    await vi.waitFor(() =>
      expect(fixture.nativeElement.querySelector('fieldset').disabled).toBe(false)
    );
    expect(service.createProduct).not.toHaveBeenCalled();
    submit();
    await vi.waitFor(() => expect(service.createProduct).toHaveBeenCalledTimes(1));
    await vi.waitFor(() =>
      expect(fixture.nativeElement.querySelector('fieldset').disabled).toBe(false)
    );
    submit();
    await vi.waitFor(() => expect(service.createProduct).toHaveBeenCalledTimes(2));
    expect(service.uploadImage).toHaveBeenCalledTimes(3);
    expect(service.createProduct).toHaveBeenLastCalledWith(
      expect.objectContaining({ imageUrls: ['flash/one.jpg', 'flash/two.jpg'] })
    );
    vi.restoreAllMocks();
  });

  it('requires an image after removing the existing one', () => {
    buttonContaining('adminBoard.actions.edit').click();
    fixture.detectChanges();
    buttonContaining('adminBoard.actions.removeImage').click();
    fixture.detectChanges();
    submit();
    expect(service.updateProduct).not.toHaveBeenCalled();
    expect(service.uploadImage).not.toHaveBeenCalled();
  });

  it('limits newly selected images to the remaining product slots', () => {
    buttonContaining('adminBoard.actions.edit').click();
    fixture.detectChanges();
    selectFiles(
      Array.from({ length: 5 }, (_, i) => new File(['data'], `${i}.jpg`, { type: 'image/jpeg' }))
    );
    expect(fixture.nativeElement.querySelectorAll('.file-upload__file-item')).toHaveLength(4);
    const picker: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.file-upload__picker-button'
    );
    expect(picker.disabled).toBe(true);
  });

  it('blocks saving when a selected image is rejected', () => {
    startCreate();
    setInput('product-name', 'Flash');
    setInput('product-size', '7cm');
    setInput('product-price', '100');
    selectFiles([
      new File(['data'], 'new.jpg', { type: 'image/jpeg' }),
      new File(['data'], 'not-an-image.txt', { type: 'text/plain' })
    ]);
    submit();
    expect(service.uploadImage).not.toHaveBeenCalled();
    expect(service.createProduct).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.file-upload__error')).toBeTruthy();
  });

  it('prevents a second submission while an upload is pending', async () => {
    startCreate();
    setInput('product-name', 'Flash');
    setInput('product-size', '7cm');
    setInput('product-price', '100');
    selectFiles([new File(['data'], 'new.jpg', { type: 'image/jpeg' })]);
    let finishUpload!: (key: string) => void;
    service.uploadImage.mockReturnValue(new Promise<string>((resolve) => (finishUpload = resolve)));
    submit();
    submit();
    await vi.waitFor(() => expect(service.uploadImage).toHaveBeenCalledTimes(1));
    finishUpload('flash/new.jpg');
    await vi.waitFor(() => expect(service.createProduct).toHaveBeenCalledTimes(1));
  });

  it('requires an explicit category before creating a product', () => {
    startCreate(false);
    setInput('product-name', 'Flash');
    setInput('product-size', '7cm');
    setInput('product-price', '100');
    selectFiles([new File(['data'], 'new.jpg', { type: 'image/jpeg' })]);
    submit();
    expect(service.createCategory).not.toHaveBeenCalled();
    expect(service.uploadImage).not.toHaveBeenCalled();
    expect(service.createProduct).not.toHaveBeenCalled();
  });

  it('creates new categories and subcategories only while saving a valid product', async () => {
    startCreate(false);
    buttonContaining('adminBoard.actions.createCategory').click();
    buttonContaining('adminBoard.actions.createSubCategory').click();
    fixture.detectChanges();
    const firstSubCategory: HTMLInputElement = fixture.nativeElement.querySelector(
      '.admin-board__subcategory-options input'
    );
    firstSubCategory.click();
    fixture.detectChanges();
    setInput('new-product-category', ' New category ');
    setInput('new-product-subcategory', ' New subcategory ');
    selectFiles([new File(['data'], 'new.jpg', { type: 'image/jpeg' })]);
    submit();
    expect(service.createCategory).not.toHaveBeenCalled();
    expect(service.uploadImage).not.toHaveBeenCalled();
    setInput('product-name', 'Flash');
    setInput('product-size', '7cm');
    setInput('product-price', '100');
    service.createCategory.mockResolvedValue({ id: 'new', name: 'New category' });
    submit();
    await vi.waitFor(() => expect(service.createProduct).toHaveBeenCalledTimes(1));
    expect(service.createCategory).toHaveBeenCalledOnce();
    expect(service.uploadImage).toHaveBeenCalledWith(expect.any(File), 'New category');
    expect(service.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'new',
        subCategoryNames: ['Nature', 'New subcategory']
      })
    );
  });

  it('reuses a newly created category when product saving fails', async () => {
    startCreate(false);
    buttonContaining('adminBoard.actions.createCategory').click();
    fixture.detectChanges();
    setInput('new-product-category', 'New category');
    setInput('product-name', 'Flash');
    setInput('product-size', '7cm');
    setInput('product-price', '100');
    selectFiles([new File(['data'], 'new.jpg', { type: 'image/jpeg' })]);
    service.createCategory.mockResolvedValue({ id: 'new', name: 'New category' });
    service.createProduct
      .mockRejectedValueOnce(new Error('save failed'))
      .mockResolvedValueOnce(undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    submit();
    await vi.waitFor(() => expect(service.createProduct).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('fieldset').disabled).toBe(false);
    });
    submit();
    await vi.waitFor(() => expect(service.createProduct).toHaveBeenCalledTimes(2));
    expect(service.createCategory).toHaveBeenCalledTimes(1);
    expect(service.uploadImage).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  it('provides placeholders for text fields and reveals new fields only when requested', () => {
    startCreate(false);
    expect(fixture.nativeElement.querySelector('#new-product-category')).toBeNull();
    expect(fixture.nativeElement.querySelector('#new-product-subcategory')).toBeNull();
    for (const id of ['product-name', 'product-size', 'product-description', 'product-price']) {
      expect(
        fixture.nativeElement.querySelector(`#${id}`).getAttribute('placeholder')
      ).toBeTruthy();
    }
    buttonContaining('adminBoard.actions.createCategory').click();
    buttonContaining('adminBoard.actions.createSubCategory').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#new-product-category').placeholder).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('#new-product-subcategory').placeholder
    ).toBeTruthy();
  });
});
