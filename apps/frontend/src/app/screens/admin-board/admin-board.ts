import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
  viewChild
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { AdminBoardService } from '../../core/services/admin/admin-board.service';
import type { AdminCategory, AdminProduct } from '../../core/api/openapi.types';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { readApiError, type ApiErrorDetailView } from '../../core/api/api-error.utils';
import { ApiErrorDetails } from '../../shared/components/api-error-details/api-error-details';
import { FileUpload } from '../../shared/components/file-upload/file-upload';
import { mediaImageUrl } from '../../core/services/flash/media-image-url';
import { environment } from '../../../environments/environment';
import {
  buildProductRequest,
  createProductForm,
  hasValidProductDetails,
  type ProductFormModel
} from './admin-board-form.utils';

type BoardTab = 'products' | 'configure';

const MAX_PRODUCT_IMAGES = 5;

@Component({
  selector: 'app-admin-board',
  standalone: true,
  imports: [DecimalPipe, LoadingSpinner, TranslatePipe, ApiErrorDetails, FileUpload],
  templateUrl: './admin-board.html',
  styleUrl: './admin-board.sass',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminBoard implements OnInit {
  private readonly adminBoard = inject(AdminBoardService);

  protected readonly activeTab = signal<BoardTab>('products');
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorDetails = signal<ApiErrorDetailView[]>([]);

  protected readonly products = signal<AdminProduct[]>([]);
  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly subCategories = signal<string[]>([]);
  protected readonly form = signal(createProductForm());

  protected readonly newCategoryName = signal('');
  protected readonly newSubCategoryName = signal('');
  protected readonly showNewCategory = signal(false);
  protected readonly showNewSubCategory = signal(false);
  protected readonly uploading = signal(false);
  protected readonly selectedFiles = signal<File[]>([]);
  protected readonly imageUpload = viewChild<FileUpload>('imageUpload');
  protected readonly remainingImageSlots = computed(() =>
    Math.max(0, MAX_PRODUCT_IMAGES - this.form().imageUrls.length)
  );

  private readonly selectedCategory = computed(() =>
    this.categories().find((category) => category.id === this.form().categoryId)
  );
  private readonly pendingCategoryName = computed(() =>
    this.showNewCategory() ? this.newCategoryName().trim() : ''
  );
  private readonly pendingSubCategoryName = computed(() =>
    this.showNewSubCategory() ? this.newSubCategoryName().trim() : ''
  );
  private readonly uploadedFiles = new Map<File, { categoryId: string; key: string }>();
  private readonly createdCategories = new Map<string, AdminCategory>();

  ngOnInit(): void {
    void this.load();
  }

  protected selectTab(tab: BoardTab): void {
    this.activeTab.set(tab);
  }

  protected updateForm(patch: Partial<ProductFormModel>): void {
    this.form.update((current) => ({ ...current, ...patch }));
  }

  protected startCreate(): void {
    this.openEditor();
  }

  protected startEdit(product: AdminProduct): void {
    this.openEditor(product);
  }

  protected async saveProduct(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) {
      return;
    }

    if (!this.validateProductForm(event.target)) {
      this.errorDetails.set([]);
      this.error.set('adminBoard.errors.invalidProduct');
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    try {
      await this.persistProduct();
      await this.load();
      this.startCreate();
      this.activeTab.set('products');
    } catch (error) {
      this.setApiError(error);
      console.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected async deleteProduct(product: AdminProduct): Promise<void> {
    this.error.set(null);
    try {
      await this.adminBoard.deleteProduct(product.id);
      await this.load();
    } catch (error) {
      this.setApiError(error);
      console.error(error);
    }
  }

  protected toggleNewCategory(): void {
    this.showNewCategory.update((visible) => !visible);
    if (!this.showNewCategory()) this.newCategoryName.set('');
  }

  protected toggleNewSubCategory(): void {
    this.showNewSubCategory.update((visible) => !visible);
    if (!this.showNewSubCategory()) this.newSubCategoryName.set('');
  }

  protected toggleSubCategory(name: string, selected: boolean): void {
    const names = this.form().subCategoryNames;
    this.updateForm({
      subCategoryNames: selected ? [...new Set([...names, name])] : names.filter((n) => n !== name)
    });
  }

  protected removeImage(index: number): void {
    this.updateForm({ imageUrls: this.form().imageUrls.filter((_, i) => i !== index) });
  }

  protected imageUrl(key: string): string {
    return mediaImageUrl(key, environment.apiUrl);
  }

  private openEditor(product?: AdminProduct): void {
    this.resetImages();
    this.resetNewOptions();
    this.form.set(createProductForm(product));
    this.activeTab.set('configure');
  }

  private validateProductForm(target: EventTarget | null): boolean {
    this.imageUpload()?.markAsTouched();
    if (!(target instanceof HTMLFormElement) || !target.reportValidity()) {
      return false;
    }

    const hasCategory = this.showNewCategory()
      ? Boolean(this.pendingCategoryName())
      : Boolean(this.selectedCategory());
    const hasSubCategory = !this.showNewSubCategory() || Boolean(this.pendingSubCategoryName());
    const imageCount = this.form().imageUrls.length + this.selectedFiles().length;
    const hasValidImages =
      this.imageUpload()?.valid() && imageCount >= 1 && imageCount <= MAX_PRODUCT_IMAGES;

    return (
      hasValidProductDetails(this.form()) &&
      hasCategory &&
      hasSubCategory &&
      Boolean(hasValidImages)
    );
  }

  private async persistProduct(): Promise<void> {
    const form = this.form();
    const newSubCategoryName = this.pendingSubCategoryName();
    const category = await this.resolveCategory();
    const uploadedKeys = await this.uploadImages(category);
    const payload = buildProductRequest(form, category.id, uploadedKeys, newSubCategoryName);

    if (form.id) {
      await this.adminBoard.updateProduct(form.id, payload);
    } else {
      await this.adminBoard.createProduct(payload);
    }
  }

  private async resolveCategory(): Promise<AdminCategory> {
    const newCategoryName = this.pendingCategoryName();
    if (!newCategoryName) {
      const category = this.selectedCategory();
      if (!category) {
        throw new Error('A product category is required.');
      }
      return category;
    }

    const existing = this.createdCategories.get(newCategoryName);
    if (existing) {
      return existing;
    }

    const created = await this.adminBoard.createCategory(newCategoryName);
    this.createdCategories.set(newCategoryName, created);
    this.categories.update((items) =>
      [...items, created].sort((a, b) => a.name.localeCompare(b.name))
    );
    return created;
  }

  private async uploadImages(category: AdminCategory): Promise<string[]> {
    this.uploading.set(true);
    try {
      const uploadedKeys: string[] = [];
      for (const file of this.selectedFiles()) {
        let uploaded = this.uploadedFiles.get(file);
        if (uploaded?.categoryId !== category.id) {
          const key = await this.adminBoard.uploadImage(file, category.name);
          uploaded = { categoryId: category.id, key };
          this.uploadedFiles.set(file, uploaded);
        }
        uploadedKeys.push(uploaded.key);
      }
      return uploadedKeys;
    } finally {
      this.uploading.set(false);
    }
  }

  private resetImages(): void {
    this.imageUpload()?.reset();
    this.selectedFiles.set([]);
    this.uploadedFiles.clear();
  }

  private resetNewOptions(): void {
    this.showNewCategory.set(false);
    this.showNewSubCategory.set(false);
    this.newCategoryName.set('');
    this.newSubCategoryName.set('');
    this.createdCategories.clear();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [products, categories, subCategories] = await Promise.all([
        this.adminBoard.listProducts(),
        this.adminBoard.listCategories(),
        this.adminBoard.listSubCategories()
      ]);
      this.products.set(products);
      this.categories.set(categories);
      this.subCategories.set(subCategories);
    } catch (error) {
      this.setApiError(error);
      console.error(error);
    } finally {
      this.loading.set(false);
    }
  }

  private setApiError(error: unknown): void {
    const apiError = readApiError(error);
    this.error.set(apiError.messageKey);
    this.errorDetails.set(apiError.details);
  }
}
