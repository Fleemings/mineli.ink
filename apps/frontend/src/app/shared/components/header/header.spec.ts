import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, computed, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';

import { Header } from './header';
import { AuthService } from '../../../core/services/auth/auth.service';
import { I18nService } from '../../../core/services/i18n/i18n.service';
import type { AuthUser } from '../../../core/api/openapi.types';

@Component({ template: '' })
class HeaderRouteTestPage {}

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  let desktop: boolean;

  const userSignal = signal<AuthUser | null>(null);
  const isAuthenticatedSignal = computed(() => Boolean(userSignal()));
  const mockAuthService = {
    user: userSignal.asReadonly(),
    isAuthenticated: isAuthenticatedSignal,
    logout: vi.fn()
  } as Partial<AuthService>;

  beforeEach(async () => {
    userSignal.set(null);
    desktop = false;
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: desktop }))
    );
    vi.mocked(mockAuthService.logout!).mockReset();
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter(
          ['', 'login', 'register', 'forgot-password', 'reset-password', 'orders'].map((path) => ({
            path,
            component: HeaderRouteTestPage
          }))
        ),
        { provide: AuthService, useValue: mockAuthService }
      ]
    }).compileComponents();

    TestBed.inject(I18nService).setLocale('en-GB');
    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    localStorage.removeItem('mineli.locale');
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('starts with the mobile menu closed', () => {
    fixture.detectChanges();

    const toggle: HTMLButtonElement = fixture.debugElement.query(
      By.css('.app-header__menu-toggle')
    ).nativeElement;
    expect(component.isMobileMenuOpen()).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the mobile menu when the toggle button is clicked', () => {
    fixture.detectChanges();

    const toggle: HTMLButtonElement = fixture.debugElement.query(
      By.css('.app-header__menu-toggle')
    ).nativeElement;
    toggle.click();
    fixture.detectChanges();

    expect(component.isMobileMenuOpen()).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows only the icon and sign-in action for guests, without a generic name', () => {
    fixture.detectChanges();

    const userToggle: HTMLButtonElement = fixture.debugElement.query(
      By.css('.app-header__user-toggle')
    ).nativeElement;
    userToggle.click();
    fixture.detectChanges();

    const panel: HTMLElement = fixture.debugElement.query(
      By.css('#app-header-user-menu nav')
    ).nativeElement;
    expect(panel.querySelector('.menu__heading')).toBeNull();
    expect(panel.textContent?.trim()).toBe('Sign in');
    expect(userToggle.textContent?.trim()).toBe('');
    expect(userToggle.querySelector('.bi-person-circle')).not.toBeNull();
  });

  it.each([
    { locale: 'pt-BR', greeting: 'Olá, Jane Doe' },
    { locale: 'en-GB', greeting: 'Hello, Jane Doe' },
    { locale: 'es-MX', greeting: 'Hola, Jane Doe' }
  ] as const)(
    'shows the full user name with a localized greeting in $locale',
    ({ locale, greeting }) => {
      userSignal.set({
        id: 'u1',
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'client'
      });
      TestBed.inject(I18nService).setLocale(locale);
      fixture.detectChanges();

      const userToggle: HTMLButtonElement = fixture.debugElement.query(
        By.css('.app-header__user-toggle')
      ).nativeElement;
      userToggle.click();
      fixture.detectChanges();

      const name: HTMLElement = fixture.debugElement.query(
        By.css('#app-header-user-menu .menu__heading')
      ).nativeElement;
      expect(name.textContent?.trim()).toBe(greeting);
    }
  );

  it('updates the greeting with locale and identity changes and removes it when signed out', () => {
    userSignal.set({
      id: 'u1',
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'client'
    });
    fixture.detectChanges();
    TestBed.inject(I18nService).setLocale('pt-BR');
    fixture.detectChanges();

    const name: HTMLElement = fixture.debugElement.query(
      By.css('#app-header-user-menu .menu__heading')
    ).nativeElement;
    expect(name.textContent?.trim()).toBe('Olá, Jane Doe');

    userSignal.set({
      id: 'u2',
      name: 'John Doe',
      email: 'john@example.com',
      role: 'client'
    });
    fixture.detectChanges();
    expect(name.textContent?.trim()).toBe('Olá, John Doe');

    userSignal.set(null);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('#app-header-user-menu .menu__heading'))).toBeNull();
    const panel: HTMLElement = fixture.debugElement.query(
      By.css('#app-header-user-menu nav')
    ).nativeElement;
    expect(panel.textContent?.trim()).toBe('Entrar');
  });

  it('keeps desktop controls ordered as language then user then menu toggle', () => {
    fixture.detectChanges();

    const controls: HTMLElement = fixture.debugElement.query(
      By.css('.app-header__controls')
    ).nativeElement;
    const language = controls.querySelector('app-language');
    const user = controls.querySelector('.app-header__user-toggle');
    const menu = controls.querySelector('.app-header__menu-toggle');

    if (!language || !user || !menu) {
      throw new Error('Expected language, user and menu controls');
    }
    expect(language.compareDocumentPosition(user) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(user.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows logout without orders, account or sign-in for authenticated users', () => {
    userSignal.set({
      id: 'u1',
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'client'
    });
    fixture.detectChanges();

    const userToggle: HTMLButtonElement = fixture.debugElement.query(
      By.css('.app-header__user-toggle')
    ).nativeElement;
    userToggle.click();
    fixture.detectChanges();

    const panelText = fixture.debugElement.query(By.css('#app-header-user-menu nav')).nativeElement
      .textContent;
    expect(panelText).not.toContain('Account');
    expect(panelText).not.toContain('Orders');
    expect(panelText).toContain('Log out');
    expect(panelText).not.toContain('Sign in');
  });

  it('reports a logout failure without closing the session', async () => {
    userSignal.set({
      id: 'u1',
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: 'client'
    });
    vi.mocked(mockAuthService.logout!).mockRejectedValueOnce(new Error('Network error'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fixture.detectChanges();

    const userToggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.app-header__user-toggle'
    );
    userToggle.click();
    fixture.detectChanges();
    const actions: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('#app-header-user-menu .menu__action')
    );
    actions.find((action) => action.textContent?.includes('Log out'))?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
    expect(userSignal()).not.toBeNull();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('opens the admin board for admin users', () => {
    userSignal.set({
      id: 'u2',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin'
    });
    fixture.detectChanges();

    const userToggle: HTMLButtonElement = fixture.debugElement.query(
      By.css('.app-header__user-toggle')
    ).nativeElement;
    userToggle.click();
    fixture.detectChanges();

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const actions: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('#app-header-user-menu .menu__action')
    );
    expect(actions.some((action) => action.textContent?.includes('Orders'))).toBe(false);
    const adminAction = actions.find((action) => action.textContent?.includes('Admin board'));
    expect(adminAction).toBeTruthy();
    adminAction?.click();
    expect(navigate).toHaveBeenCalledWith(['/admin/board'], { queryParams: undefined });
  });

  it('preserves the current route when a guest chooses sign in', async () => {
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.nativeElement.querySelector('.app-header__user-toggle').click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('#app-header-user-menu button').click();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnTo: router.url } });
    expect(component.isUserMenuOpen()).toBe(false);
  });

  it('moves focus out of the user menu before hiding it after selection', async () => {
    fixture.detectChanges();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.app-header__user-toggle'
    );
    toggle.click();
    fixture.detectChanges();
    const menu: HTMLElement = fixture.nativeElement.querySelector('#app-header-user-menu nav');
    const action: HTMLButtonElement = menu.querySelector('button')!;
    action.focus();
    expect(document.activeElement).toBe(action);
    const focus = vi.spyOn(toggle, 'focus').mockImplementation(() => {
      expect(menu.hasAttribute('aria-hidden')).toBe(false);
      HTMLButtonElement.prototype.focus.call(toggle);
    });

    action.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(focus).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(toggle);
    expect(menu.hasAttribute('inert')).toBe(true);
    focus.mockRestore();
  });

  it('moves focus out of the mobile menu before hiding it after navigation', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.app-header__menu-toggle'
    );
    toggle.style.display = 'flex';
    toggle.click();
    fixture.detectChanges();
    const menu: HTMLElement = fixture.nativeElement.querySelector('#app-header-nav nav');
    expect(component.isMobileMenuOpen()).toBe(true);
    const link: HTMLAnchorElement = menu.querySelector('a')!;
    link.focus();
    expect(document.activeElement).toBe(link);
    link.click();
    await fixture.whenStable();
    await vi.waitFor(() => expect(component.isMobileMenuOpen()).toBe(false));
    fixture.detectChanges();

    expect(document.activeElement).toBe(toggle);
    expect(menu.hasAttribute('inert')).toBe(true);
  });

  it('does not steal focus from an outside control when closing the user menu', () => {
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.app-header__user-toggle').click();
    fixture.detectChanges();
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    try {
      outside.focus();
      outside.click();
      fixture.detectChanges();
      expect(component.isUserMenuOpen()).toBe(false);
      expect(document.activeElement).toBe(outside);
    } finally {
      outside.remove();
    }
  });

  it('logs out and closes the user menu', async () => {
    userSignal.set({ id: 'u1', name: 'Jane Doe', email: 'jane@example.com', role: 'client' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.app-header__user-toggle').click();
    fixture.detectChanges();
    const actions: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('#app-header-user-menu button')
    );
    actions.find((button) => button.textContent?.trim() === 'Log out')!.click();
    await fixture.whenStable();
    expect(mockAuthService.logout).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/');
    expect(component.isUserMenuOpen()).toBe(false);
  });

  it('closes the mobile menu after a navigation link is clicked', () => {
    fixture.detectChanges();

    const toggle: HTMLButtonElement = fixture.debugElement.query(
      By.css('.app-header__menu-toggle')
    ).nativeElement;
    toggle.click();
    fixture.detectChanges();
    expect(component.isMobileMenuOpen()).toBe(true);

    const bookingLink: HTMLAnchorElement = fixture.debugElement.queryAll(
      By.css('#app-header-nav .menu__action')
    )[1].nativeElement;
    bookingLink.click();
    fixture.detectChanges();

    expect(component.isMobileMenuOpen()).toBe(false);
  });

  it('switches between menus and keeps closed panels inaccessible', () => {
    fixture.detectChanges();
    const navToggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.app-header__menu-toggle'
    );
    const userToggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.app-header__user-toggle'
    );
    const nav: HTMLElement = fixture.nativeElement.querySelector('#app-header-nav nav');
    const user: HTMLElement = fixture.nativeElement.querySelector('#app-header-user-menu nav');

    expect(nav.hasAttribute('inert')).toBe(true);
    expect(user.hasAttribute('inert')).toBe(true);
    navToggle.click();
    fixture.detectChanges();
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(navToggle.getAttribute('aria-expanded')).toBe('true');
    userToggle.click();
    fixture.detectChanges();
    expect(nav.hasAttribute('inert')).toBe(true);
    expect(user.hasAttribute('inert')).toBe(false);
    expect(userToggle.getAttribute('aria-expanded')).toBe('true');
    expect(navToggle.getAttribute('aria-controls')).toBe('app-header-nav');
    expect(userToggle.getAttribute('aria-controls')).toBe('app-header-user-menu');
  });

  it('closes on Escape and returns focus to the active toggle', () => {
    fixture.detectChanges();
    const userToggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.app-header__user-toggle'
    );
    userToggle.click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(component.isUserMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(userToggle);
  });

  it('closes an open menu when clicking outside', () => {
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.app-header__user-toggle').click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(component.isUserMenuOpen()).toBe(false);
  });

  it('closes the user menu when clicking a different header control', () => {
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.app-header__user-toggle').click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.app-header__controls-language').click();
    fixture.detectChanges();
    expect(component.isUserMenuOpen()).toBe(false);
  });

  it('keeps desktop navigation accessible and closes menus when the breakpoint changes', () => {
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.app-header__user-toggle').click();
    fixture.detectChanges();
    desktop = true;
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
    const nav: HTMLElement = fixture.nativeElement.querySelector('#app-header-nav nav');
    expect(component.isUserMenuOpen()).toBe(false);
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(nav.hasAttribute('aria-hidden')).toBe(false);
    desktop = false;
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
    expect(nav.hasAttribute('inert')).toBe(true);
  });

  it.each(['/login?returnTo=%2Forders#signin', '/register', '/forgot-password'])(
    'hides page navigation on desktop at %s while preserving the user menu and mobile navigation',
    async (url) => {
      desktop = true;
      window.dispatchEvent(new Event('resize'));
      await TestBed.inject(Router).navigateByUrl(url);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('#app-header-nav')).toBeNull();
      const userToggle: HTMLButtonElement = fixture.nativeElement.querySelector(
        '.app-header__user-toggle'
      );
      userToggle.click();
      fixture.detectChanges();
      expect(component.isUserMenuOpen()).toBe(true);
      expect(fixture.nativeElement.querySelector('#app-header-user-menu nav')).not.toBeNull();

      desktop = false;
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#app-header-nav')).not.toBeNull();
      fixture.nativeElement.querySelector('.app-header__menu-toggle').click();
      fixture.detectChanges();
      expect(component.isMobileMenuOpen()).toBe(true);
    }
  );

  it('restores desktop page navigation after leaving an authentication page', async () => {
    desktop = true;
    window.dispatchEvent(new Event('resize'));
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#app-header-nav')).toBeNull();

    for (const url of ['/orders', '/reset-password', '/']) {
      await router.navigateByUrl(url);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#app-header-nav')).not.toBeNull();
    }
  });

  it('opens on desktop hover, lets a click pin it, and closes on the next click', () => {
    desktop = true;
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
    const userToggle: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.app-header__user-toggle'
    );
    userToggle.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(component.isUserMenuOpen()).toBe(true);
    userToggle.click();
    userToggle.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(component.isUserMenuOpen()).toBe(true);
    userToggle.click();
    fixture.detectChanges();
    expect(component.isUserMenuOpen()).toBe(false);
  });
});
