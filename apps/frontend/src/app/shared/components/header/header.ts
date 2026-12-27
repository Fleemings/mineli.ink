import { NgOptimizedImage } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, PRIMARY_OUTLET, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { SectionNavigationService } from '../../../core/services/navigation/section-navigation.service';
import { ThemeService } from '../../../core/services/theme/theme.service';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { Language } from '../language/language';
import { ThemeMode } from '../theme-mode/theme-mode';
import { isSectionId, SectionId } from '../../../core/services/navigation/section.model';
import { AuthService } from '../../../core/services/auth/auth.service';
import { I18nService } from '../../../core/services/i18n/i18n.service';
import { Menu, MenuItem, MenuSelection } from '../menu/menu';
import { LoggerService } from '../../../core/services/logger/logger.service';

const LOGO_SRC = 'assets/images/butterfly-logo-light.png';
const LOGO_SRC_NEGATIVE = 'assets/images/butterfly-logo-dark.png';
const HIDDEN_DESKTOP_NAV_ROUTES = new Set(['login', 'register', 'forgot-password']);
const NAVIGATION_ITEMS = [
  { id: 'landing', labelKey: 'header.nav.landing' },
  { id: 'flashes', labelKey: 'header.nav.flashes' },
  { id: 'booking', labelKey: 'header.nav.booking' },
  { id: 'faq', labelKey: 'header.nav.faq' }
] as const;

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [ThemeMode, Language, TranslatePipe, NgOptimizedImage, Menu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.html',
  styleUrl: './header.sass'
})
export class Header {
  protected readonly sectionNavigation = inject(SectionNavigationService);
  private readonly themeService = inject(ThemeService);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly logger = inject(LoggerService);
  protected readonly logoutError = signal(false);
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );
  @ViewChild('userToggle') private readonly userToggle?: ElementRef<HTMLButtonElement>;
  @ViewChild('menuToggle') private readonly menuToggle?: ElementRef<HTMLButtonElement>;
  @ViewChild('userMenu', { read: ElementRef }) private readonly userMenu?: ElementRef<HTMLElement>;
  @ViewChild('navMenu', { read: ElementRef }) private readonly navMenu?: ElementRef<HTMLElement>;

  private readonly isMobileMenuOpenSignal = signal(false);
  private readonly isUserMenuOpenSignal = signal(false);
  readonly isMobileMenuOpen = this.isMobileMenuOpenSignal.asReadonly();
  readonly isUserMenuOpen = this.isUserMenuOpenSignal.asReadonly();
  private userHoverCloseTimeout: ReturnType<typeof setTimeout> | null = null;
  private userMenuPinned = false;
  protected readonly isDesktopViewport = signal(this.isDesktop());
  protected readonly showPageNavigation = computed(() => {
    if (!this.isDesktopViewport()) return true;
    const path =
      this.router
        .parseUrl(this.currentUrl())
        .root.children[PRIMARY_OUTLET]?.segments.map((segment) => segment.path)
        .join('/') ?? '';
    return !HIDDEN_DESKTOP_NAV_ROUTES.has(path);
  });

  protected readonly navigationItems = computed<readonly MenuItem[]>(() =>
    NAVIGATION_ITEMS.map(({ id, labelKey }) => ({
      id,
      label: this.i18n.translate(labelKey),
      href: `#${id}`,
      active: this.sectionNavigation.activeSection() === id
    }))
  );
  protected readonly userGreeting = computed(() => {
    const user = this.auth.isAuthenticated() ? this.auth.user() : null;
    return user ? this.i18n.translate('header.user.greeting', { name: user.name }) : null;
  });
  protected readonly userItems = computed<readonly MenuItem[]>(() => {
    if (!this.auth.isAuthenticated()) {
      return [{ id: 'login', label: this.i18n.translate('header.user.signIn') }];
    }
    const items: MenuItem[] = [];
    if (this.auth.user()?.role === 'admin') {
      items.push({ id: 'admin', label: this.i18n.translate('header.user.adminBoard') });
    }
    items.push({ id: 'logout', label: this.i18n.translate('header.user.logout') });
    return items;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearUserHoverClose());
  }

  protected async scrollToSection(event: Event, sectionId: SectionId): Promise<void> {
    event.preventDefault();
    if (this.router.url !== '/') {
      await this.router.navigateByUrl('/');
    }
    this.sectionNavigation.requestSection(sectionId);
    this.closeMobileMenu();
    this.closeUserMenu();
  }

  protected selectNavigation(selection: MenuSelection): void {
    if (isSectionId(selection.id)) {
      void this.scrollToSection(selection.event, selection.id);
    }
  }

  protected selectUserAction(selection: MenuSelection): void {
    switch (selection.id) {
      case 'login':
        void this.goTo('/login');
        break;
      case 'admin':
        void this.goTo('/admin/board');
        break;
      case 'logout':
        void this.logout();
        break;
    }
  }

  protected toggleMobileMenu(): void {
    if (this.isMobileMenuOpen()) {
      this.closeMobileMenu();
    } else {
      this.isMobileMenuOpenSignal.set(true);
    }
    this.closeUserMenu();
  }

  protected closeMobileMenu(): void {
    this.restoreMenuFocus(this.navMenu, this.menuToggle);
    this.isMobileMenuOpenSignal.set(false);
  }

  protected toggleUserMenu(): void {
    this.clearUserHoverClose();
    if (this.isDesktop() && this.isUserMenuOpen() && !this.userMenuPinned) {
      this.userMenuPinned = true;
    } else if (this.isUserMenuOpen()) {
      this.closeUserMenu();
    } else {
      this.userMenuPinned = true;
      this.isUserMenuOpenSignal.set(true);
    }
    this.closeMobileMenu();
  }

  protected closeUserMenu(): void {
    this.clearUserHoverClose();
    this.userMenuPinned = false;
    this.restoreMenuFocus(this.userMenu, this.userToggle);
    this.isUserMenuOpenSignal.set(false);
  }

  protected openUserMenuOnHover(): void {
    if (!this.isDesktop()) return;
    this.clearUserHoverClose();
    this.isUserMenuOpenSignal.set(true);
    this.closeMobileMenu();
  }

  protected closeUserMenuOnHover(): void {
    if (!this.isDesktop() || this.userMenuPinned) return;
    this.clearUserHoverClose();
    this.userHoverCloseTimeout = setTimeout(() => this.closeUserMenu(), 140);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (
      this.isMobileMenuOpen() &&
      !this.menuToggle?.nativeElement.contains(target) &&
      !this.navMenu?.nativeElement.contains(target)
    ) {
      this.closeMobileMenu();
    }
    if (
      this.isUserMenuOpen() &&
      !this.userToggle?.nativeElement.contains(target) &&
      !this.userMenu?.nativeElement.contains(target)
    ) {
      this.closeUserMenu();
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.isUserMenuOpen()) {
      this.closeUserMenu();
      this.userToggle?.nativeElement.focus();
    } else if (this.isMobileMenuOpen()) {
      this.closeMobileMenu();
      this.menuToggle?.nativeElement.focus();
    }
  }

  @HostListener('window:resize')
  protected onResize(): void {
    const desktop = this.isDesktop();
    if (desktop !== this.isDesktopViewport()) {
      this.isDesktopViewport.set(desktop);
      this.closeMobileMenu();
      this.closeUserMenu();
    }
  }

  protected logoSrc(): string {
    return this.themeService.theme() === 'dark' ? LOGO_SRC_NEGATIVE : LOGO_SRC;
  }

  private async goTo(path: '/login' | '/admin/board'): Promise<void> {
    await this.router.navigate([path], {
      queryParams: path === '/login' ? { returnTo: this.router.url } : undefined
    });
    this.closeUserMenu();
    this.closeMobileMenu();
  }

  private async logout(): Promise<void> {
    this.logoutError.set(false);
    try {
      await this.auth.logout();
    } catch (error) {
      this.logger.error('Failed to log out.', error);
      this.logoutError.set(true);
      return;
    }
    this.closeUserMenu();
    this.closeMobileMenu();
    await this.router.navigateByUrl('/');
  }

  private isDesktop(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(min-width: 40.0625rem)').matches
    );
  }

  private clearUserHoverClose(): void {
    if (this.userHoverCloseTimeout !== null) {
      clearTimeout(this.userHoverCloseTimeout);
      this.userHoverCloseTimeout = null;
    }
  }

  private restoreMenuFocus(
    menu: ElementRef<HTMLElement> | undefined,
    toggle: ElementRef<HTMLButtonElement> | undefined
  ): void {
    const element = menu?.nativeElement;
    if (element?.contains(element.ownerDocument.activeElement)) {
      toggle?.nativeElement.focus();
    }
  }
}
