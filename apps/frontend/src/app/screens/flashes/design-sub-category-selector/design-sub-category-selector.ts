import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type SubCategoryOption = {
  value: string;
  label: string;
};

@Component({
  selector: 'app-design-sub-category-selector',
  standalone: true,
  templateUrl: './design-sub-category-selector.html',
  styleUrl: './design-sub-category-selector.sass',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignSubCategorySelector {
  readonly options = input.required<readonly SubCategoryOption[]>();
  readonly selectedSubCategory = input<string | null>(null);

  readonly subCategorySelected = output<string | null>();

  protected onSelectSubCategory(subCategory: string): void {
    const nextSubCategory = this.selectedSubCategory() === subCategory ? null : subCategory;
    this.subCategorySelected.emit(nextSubCategory);
  }
}
