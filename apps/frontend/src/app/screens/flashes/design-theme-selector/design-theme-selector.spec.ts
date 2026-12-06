import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';

import {
  DesignThemeSelector,
  FlashTheme,
  ThemeOption
} from './design-theme-selector';

@Component({
  standalone: true,
  imports: [DesignThemeSelector],
  template: `
    <app-design-theme-selector
      [options]="options"
      [selectedTheme]="selectedTheme()"
      (themeSelected)="onThemeSelected($event)"
    />
  `
})
class HostComponent {
  readonly options: readonly ThemeOption[] = [
    { value: 'Botanica', labelKey: 'flashes.themeSelector.themes.Botanica' },
    { value: 'Oceano', labelKey: 'flashes.themeSelector.themes.Oceano' }
  ];
  readonly selectedTheme = signal<FlashTheme | null>(null);
  lastSelected: FlashTheme | null = null;

  onThemeSelected(theme: FlashTheme | null): void {
    this.lastSelected = theme;
    this.selectedTheme.set(theme);
  }
}

describe('DesignThemeSelector', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('renders all available theme options', () => {
    const buttons = fixture.nativeElement.querySelectorAll('.design-theme-selector__theme');
    expect(buttons).toHaveLength(2);
  });

  it('emits selected theme and highlights it as active', () => {
    const firstButton: HTMLButtonElement = fixture.nativeElement.querySelectorAll(
      '.design-theme-selector__theme'
    )[0];

    firstButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.lastSelected).toBe('Botanica');
    expect(firstButton.classList.contains('design-theme-selector__theme--active')).toBe(true);
  });

  it('clears selected theme when clicking the active theme again', () => {
    const firstButton: HTMLButtonElement = fixture.nativeElement.querySelectorAll(
      '.design-theme-selector__theme'
    )[0];

    firstButton.click();
    fixture.detectChanges();
    firstButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.lastSelected).toBeNull();
  });

});
