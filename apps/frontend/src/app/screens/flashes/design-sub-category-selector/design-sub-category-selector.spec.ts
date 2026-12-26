import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';

import { DesignSubCategorySelector, SubCategoryOption } from './design-sub-category-selector';

@Component({
  standalone: true,
  imports: [DesignSubCategorySelector],
  template: `
    <app-design-sub-category-selector
      [options]="options"
      [selectedSubCategory]="selectedSubCategory()"
      (subCategorySelected)="onSubCategorySelected($event)"
    />
  `
})
class HostComponent {
  readonly options: readonly SubCategoryOption[] = [
    { value: 'Botanica', label: 'Botânica' },
    { value: 'Oceano', label: 'Oceano' }
  ];
  readonly selectedSubCategory = signal<string | null>(null);
  lastSelected: string | null = null;

  onSubCategorySelected(subCategory: string | null): void {
    this.lastSelected = subCategory;
    this.selectedSubCategory.set(subCategory);
  }
}

describe('DesignSubCategorySelector', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('renders all available subCategory options', () => {
    const buttons = fixture.nativeElement.querySelectorAll(
      '.design-sub-category-selector__sub-category'
    );
    expect(buttons).toHaveLength(2);
  });

  it('emits selected subCategory and highlights it as active', () => {
    const firstButton: HTMLButtonElement = fixture.nativeElement.querySelectorAll(
      '.design-sub-category-selector__sub-category'
    )[0];

    firstButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.lastSelected).toBe('Botanica');
    expect(
      firstButton.classList.contains('design-sub-category-selector__sub-category--active')
    ).toBe(true);
  });

  it('clears selected subCategory when clicking the active subCategory again', () => {
    const firstButton: HTMLButtonElement = fixture.nativeElement.querySelectorAll(
      '.design-sub-category-selector__sub-category'
    )[0];

    firstButton.click();
    fixture.detectChanges();
    firstButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.lastSelected).toBeNull();
  });
});
