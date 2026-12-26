import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { Menu, MenuSelection } from './menu';

@Component({
  imports: [Menu],
  template: `
    <app-menu
      variant="navigation"
      [items]="items"
      [open]="open()"
      [alwaysVisible]="alwaysVisible()"
      [heading]="heading"
      label="Example menu"
      [showPrefix]="true"
      (selected)="onSelected($event)"
    >
      <span menu-prefix>Extra content</span>
    </app-menu>
  `
})
class MenuTestHost {
  items = [
    { id: 'home', label: 'Home', href: '#home', active: true },
    { id: 'logout', label: 'Log out' }
  ];
  open = signal(false);
  alwaysVisible = signal(false);
  heading: string | null = 'Hello, Jane';
  selection: MenuSelection | null = null;

  onSelected(selection: MenuSelection): void {
    selection.event.preventDefault();
    this.selection = selection;
  }
}

describe('Menu', () => {
  let fixture: ComponentFixture<MenuTestHost>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MenuTestHost] });
    fixture = TestBed.createComponent(MenuTestHost);
    fixture.detectChanges();
  });

  it('renders supplied content and keeps a closed panel inaccessible', () => {
    const nav: HTMLElement = fixture.nativeElement.querySelector('nav');
    expect(nav.getAttribute('aria-label')).toBe('Example menu');
    expect(nav.getAttribute('aria-hidden')).toBe('true');
    expect(nav.hasAttribute('inert')).toBe(true);
    expect(nav.textContent).toContain('Hello, Jane');
    expect(nav.textContent).toContain('Extra content');
    const link: HTMLAnchorElement = nav.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('#home');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('opens and emits selected links and buttons', () => {
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    const nav: HTMLElement = fixture.nativeElement.querySelector('nav');
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(nav.hasAttribute('aria-hidden')).toBe(false);
    nav.querySelector('a')!.click();
    expect(fixture.componentInstance.selection?.id).toBe('home');
    nav.querySelector('button')!.click();
    expect(fixture.componentInstance.selection?.id).toBe('logout');
  });

  it('keeps an always-visible menu accessible even when its expandable state is closed', () => {
    fixture.componentInstance.alwaysVisible.set(true);
    fixture.detectChanges();
    const nav: HTMLElement = fixture.nativeElement.querySelector('nav');
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(nav.hasAttribute('aria-hidden')).toBe(false);
  });
});
