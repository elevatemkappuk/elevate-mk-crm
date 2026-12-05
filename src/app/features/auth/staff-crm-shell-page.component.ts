import { CommonModule, DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, ElementRef, HostListener, inject, Injector, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { canManagePeople } from '../../core/auth/auth-access';
import { StaffAccessService } from '../../core/auth/staff-access.service';

interface NavigationItem {
  label: string;
  path: string;
  icon: string;
  group: 'Workspace' | 'Marketing' | 'Management';
}

@Component({
  selector: 'app-staff-crm-shell-page',
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="shell">
      <aside #sidebar id="crm-navigation" class="sidebar" [class.sidebar-open]="menuOpen()"
        [attr.inert]="narrow() && !menuOpen() ? '' : null"
        [attr.role]="narrow() && menuOpen() ? 'dialog' : null"
        [attr.aria-modal]="narrow() && menuOpen() ? 'true' : null" aria-label="Staff CRM">
        <div class="brand">
          <div class="logo"><img src="/branding/logo.png" alt="Elevate MK" /></div>
          <p>Staff CRM</p>
        </div>
        <button class="drawer-close" type="button" (click)="closeMenu()" aria-label="Close navigation menu">Close</button>
        <nav class="nav" aria-label="Staff CRM navigation">
          @for (group of groups; track group) {
            @if (hasGroup(group)) {
              <div class="nav-group">
                <p class="group-label">{{ group }}</p>
                @for (item of navigationItems(); track item.path) {
                  @if (item.group === group) {
                    <a [routerLink]="item.path" routerLinkActive="nav-link-active"
                      [routerLinkActiveOptions]="{ exact: item.path !== '/staff-management' }" ariaCurrentWhenActive="page"
                      class="nav-link" (click)="closeMenu()">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
                      <span>{{ item.label }}</span>
                    </a>
                  }
                }
              </div>
            }
          }
        </nav>
        <section class="user-panel" aria-label="Your account">
          <div class="identity">
            <span class="avatar" aria-hidden="true">{{ initials() }}</span>
            <div class="user-details">
              <p class="user-name">{{ fullName() }}</p>
              <p class="user-email" [title]="auth.currentUser()?.email || ''">{{ auth.currentUser()?.email }}</p>
            </div>
          </div>
          <button class="sign-out" type="button" (click)="logout()" [disabled]="submitting()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H4v16h6M8 12h13m-5-5 5 5-5 5" /></svg>
            {{ submitting() ? 'Signing out...' : 'Sign out' }}
          </button>
        </section>
      </aside>
      @if (narrow() && menuOpen()) {
        <div class="backdrop" aria-hidden="true" (click)="closeMenu()"></div>
      }
      <main class="main" [attr.inert]="narrow() && menuOpen() ? '' : null">
        <header class="app-bar">
          <span>Elevate MK <small>Staff CRM</small></span>
          <button #menuTrigger type="button" class="menu-button" aria-label="Open navigation menu"
            [attr.aria-expanded]="menuOpen()" aria-controls="crm-navigation" (click)="toggleMenu()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>Menu
          </button>
        </header>
        <section class="content"><router-outlet /></section>
      </main>
    </div>
  `,
  styleUrl: './staff-crm-shell-page.component.scss',
})
export class StaffCrmShellPageComponent {
  readonly auth = inject(AuthService);
  private readonly staffAccess = inject(StaffAccessService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private readonly menuTrigger = viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');
  readonly submitting = signal(false);
  readonly menuOpen = signal(false);
  // Matches the shared SCSS medium breakpoint.
  readonly narrow = signal(this.document.defaultView?.matchMedia?.('(max-width: 900px)').matches ?? false);
  readonly groups = ['Workspace', 'Marketing', 'Management'] as const;

  readonly navigationItems = computed<NavigationItem[]>(() => {
    const items: NavigationItem[] = [{ label: 'Dashboard', path: '/dashboard', group: 'Workspace', icon: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z' }, {
      label: 'People', path: '/people', group: 'Workspace',
      icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 11a4 4 0 1 0 0-8',
    }, {
      label: 'Audience Preview', path: '/marketing/audience-preview', group: 'Marketing',
      icon: 'M4 5h16M4 12h16M4 19h16M8 5v14M16 5v14',
    }];
    if (this.staffAccess.hasCapability('EVENTS_READ')) {
      items.push({ label: 'Events', path: '/events', group: 'Workspace', icon: 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 9h16 M8 13h2 M12 13h2 M16 13h2 M8 17h2 M12 17h2' });
      items.push({ label: 'Event Series', path: '/event-series', group: 'Workspace', icon: 'M4 6h16 M4 12h10 M4 18h16 M17 9v6 M14 12h6' });
      items.push({ label: 'Venues', path: '/venues', group: 'Workspace', icon: 'M4 20V6l8-3 8 3v14M8 20v-5h8v5M8 9h.01M12 9h.01M16 9h.01' });
    }
    items.push({ label: 'Campaigns', path: '/marketing/campaigns', group: 'Marketing', icon: 'M4 5h16v14H4zM8 9h8M8 13h5' });
    if (canManagePeople(this.auth.currentUser())) {
      items.push({ label: 'Moderation', path: '/moderation', group: 'Management', icon: 'M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6Zm0 5v4m0 3h.01' });
    }
    if (this.auth.isCrmAdmin() || this.auth.currentUser()?.access?.staff_management === true) {
      items.push({ label: 'Staff Management', path: '/staff-management', group: 'Management', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0-8M17 11a4 4 0 0 0 4-4 4 4 0 0 0-4-4' });
      items.push({ label: 'Historical Imports', path: '/imports', group: 'Management', icon: 'M12 16V3m-5 5 5-5 5 5M4 14v7h16v-7' });
      items.push({ label: 'Administration', path: '/administration', group: 'Management', icon: 'm9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8' });
    }
    if (this.staffAccess.hasCapability('EVENTS_FACILITY_CATALOGUE_MANAGE')) {
      items.push({ label: 'Facilities catalogue', path: '/administration/catalogue/facilities', group: 'Management', icon: 'M4 5h16v14H4zM8 9h8M8 13h5' });
    }
    if (this.staffAccess.hasCapability('EVENTS_LAYOUT_CATALOGUE_MANAGE')) {
      items.push({ label: 'Layout types', path: '/administration/catalogue/layout-types', group: 'Management', icon: 'M4 5h16v14H4zM8 9h8M8 13h5' });
    }
    const canManageCategories = this.staffAccess.hasCapability('EVENTS_CATEGORY_MANAGE') || this.staffAccess.hasCapability('EVENTS_TAXONOMY_MANAGE');
    const canManageTags = this.staffAccess.hasCapability('EVENTS_TAG_MANAGE') || this.staffAccess.hasCapability('EVENTS_TAXONOMY_MANAGE');
    if (canManageCategories) items.push({ label: 'Event categories', path: '/administration/event-categories', group: 'Management', icon: 'M4 5h16v14H4zM8 9h8M8 13h5' });
    if (canManageTags) items.push({ label: 'Event tags', path: '/administration/event-tags', group: 'Management', icon: 'M4 5h16v14H4zM8 9h8M8 13h5' });
    if (this.auth.hasPrivacyAdministration()) {
      items.push({ label: 'Privacy administration', path: '/privacy-administration', group: 'Management', icon: 'M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6Zm0 5v5m0 3h.01' });
    }
    if (this.auth.hasLegalHoldAdministration()) {
      items.push({ label: 'Legal holds', path: '/legal-holds', group: 'Management', icon: 'M12 3 5 6v5c0 4.5 2.7 8 7 10 4.3-2 7-5.5 7-10V6Zm0 5v4m0 3h.01' });
    }
    return items;
  });

  hasGroup(group: NavigationItem['group']): boolean {
    return this.navigationItems().some(item => item.group === group);
  }

  fullName(): string {
    const person = this.auth.currentUser()?.person;
    return person ? `${person.first_name} ${person.last_name}` : 'Staff CRM';
  }

  initials(): string {
    const person = this.auth.currentUser()?.person;
    return person ? ((person.first_name?.[0] || '') + (person.last_name?.[0] || '')).toUpperCase() : 'MK';
  }

  @HostListener('window:resize')
  updateViewport(): void {
    this.narrow.set(this.document.defaultView?.matchMedia?.('(max-width: 900px)').matches ?? false);
    if (!this.narrow()) this.menuOpen.set(false);
  }

  toggleMenu(): void {
    if (this.menuOpen()) {
      this.closeMenu();
      return;
    }
    this.menuOpen.set(true);
    afterNextRender(() => {
      if (this.menuOpen() && this.narrow()) {
        const sidebar = this.sidebar()?.nativeElement;
        const currentPath = this.router.url.split(/[?#]/, 1)[0];
        const currentLink = Array.from(sidebar?.querySelectorAll<HTMLAnchorElement>('.nav-link') ?? [])
          .find((link) => link.getAttribute('href') === currentPath);
        (currentLink ?? sidebar?.querySelector<HTMLElement>('.nav-link'))?.focus();
      }
    }, { injector: this.injector });
  }

  closeMenu(): void {
    const restore = this.menuOpen() && this.narrow();
    this.menuOpen.set(false);
    if (restore) afterNextRender(() => this.menuTrigger()?.nativeElement.focus(), { injector: this.injector });
  }

  @HostListener('document:keydown', ['$event'])
  handleDrawerKey(event: KeyboardEvent): void {
    if (!this.menuOpen() || !this.narrow()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeMenu();
    } else if (event.key === 'Tab') {
      const controls = this.sidebar()?.nativeElement.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)');
      if (!controls?.length) return;
      const first = this.sidebar()?.nativeElement.querySelector<HTMLElement>('.drawer-close') ?? controls[0];
      const last = this.sidebar()?.nativeElement.querySelector<HTMLElement>('.sign-out') ?? controls[controls.length - 1];
      if (event.shiftKey && this.document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && this.document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  logout(): void {
    this.submitting.set(true);
    this.auth.logout().subscribe({
      next: () => {
        this.closeMenu();
        void this.router.navigateByUrl('/login');
      },
      error: () => this.submitting.set(false),
      complete: () => this.submitting.set(false),
    });
  }
}
