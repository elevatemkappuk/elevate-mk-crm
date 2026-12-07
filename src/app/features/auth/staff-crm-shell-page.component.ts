import { CommonModule, DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, ElementRef, HostListener, inject, Injector, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { canManagePeople } from '../../core/auth/auth-access';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { CrmNavigationItem, CrmNavigationModule, CRM_NAVIGATION } from './crm-navigation';

interface NavigationGroup {
  readonly label: string | null;
  readonly items: readonly CrmNavigationItem[];
}

@Component({
  selector: 'app-staff-crm-shell-page',
  imports: [CommonModule, RouterLink, RouterOutlet],
  templateUrl: './staff-crm-shell-page.component.html',
  styleUrl: './staff-crm-shell-page.component.scss',
})
export class StaffCrmShellPageComponent {
  readonly auth = inject(AuthService);
  private readonly staffAccess = inject(StaffAccessService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private readonly menuTrigger = viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');
  readonly submitting = signal(false);
  readonly menuOpen = signal(false);
  readonly collapsed = signal(this.readCollapsedPreference());
  readonly expandedModuleId = signal<string | null>(null);
  readonly routeVersion = signal(0);
  readonly narrow = signal(this.document.defaultView?.matchMedia?.('(max-width: 900px)').matches ?? false);
  readonly navigationModules = computed<readonly CrmNavigationModule[]>(() => CRM_NAVIGATION.map(module => ({
    ...module,
    direct: module.direct && this.isItemVisible(module.direct) ? module.direct : undefined,
    children: module.children?.filter(item => this.isItemVisible(item)),
  })).filter(module => !!module.direct || !!module.children?.length));
  readonly activeModuleId = computed(() => {
    this.routeVersion();
    return this.navigationModules().find(module => {
      const items = module.children ?? (module.direct ? [module.direct] : []);
      return items.some(item => this.isItemActive(item));
    })?.id ?? null;
  });

  constructor() {
    this.expandedModuleId.set(this.activeModuleId());
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.routeVersion.update(value => value + 1);
      const activeModule = this.activeModuleId();
      if (activeModule) this.expandedModuleId.set(activeModule);
      if (this.narrow()) this.closeMenu();
    });
  }

  isItemVisible(item: CrmNavigationItem): boolean {
    if (item.anyCapabilities?.length && !item.anyCapabilities.some(capability => this.staffAccess.hasCapability(capability))) return false;
    switch (item.visibleKey) {
      case 'crmAdmin': return this.auth.isCrmAdmin();
      case 'staffManagement': return this.auth.isCrmAdmin() || this.auth.currentUser()?.access?.staff_management === true;
      case 'moderation': return canManagePeople(this.auth.currentUser());
      case 'privacy': return this.auth.hasPrivacyAdministration();
      case 'legalHolds': return this.auth.hasLegalHoldAdministration();
      case 'administration': return this.auth.isCrmAdmin() || this.auth.currentUser()?.access?.staff_management === true;
      default: return true;
    }
  }

  isItemActive(item: CrmNavigationItem): boolean {
    return this.router.isActive(item.path, { paths: item.exact ? 'exact' : 'subset', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' });
  }

  moduleIsExpanded(module: CrmNavigationModule): boolean { return this.expandedModuleId() === module.id; }

  childGroups(module: CrmNavigationModule): readonly NavigationGroup[] {
    const groups = new Map<string | null, CrmNavigationItem[]>();
    for (const child of module.children ?? []) {
      const items = groups.get(child.group ?? null) ?? [];
      items.push(child);
      groups.set(child.group ?? null, items);
    }
    return Array.from(groups, ([label, items]) => ({ label, items }));
  }

  toggleModule(module: CrmNavigationModule): void {
    if (this.collapsed() && !this.narrow()) {
      this.setCollapsed(false);
      this.expandedModuleId.set(module.id);
      return;
    }
    this.expandedModuleId.set(this.moduleIsExpanded(module) ? null : module.id);
  }

  setCollapsed(value: boolean): void {
    this.collapsed.set(value);
    try { this.document.defaultView?.localStorage.setItem('elevate-mk.crm.sidebar-collapsed', String(value)); } catch { /* presentation preference is optional */ }
  }

  private readCollapsedPreference(): boolean {
    try { return this.document.defaultView?.localStorage.getItem('elevate-mk.crm.sidebar-collapsed') === 'true'; } catch { return false; }
  }

  fullName(): string { const person = this.auth.currentUser()?.person; return person ? `${person.first_name} ${person.last_name}` : 'Staff CRM'; }
  initials(): string { const person = this.auth.currentUser()?.person; return person ? ((person.first_name?.[0] || '') + (person.last_name?.[0] || '')).toUpperCase() : 'MK'; }

  @HostListener('window:resize')
  updateViewport(): void {
    this.narrow.set(this.document.defaultView?.matchMedia?.('(max-width: 900px)').matches ?? false);
    if (!this.narrow()) this.menuOpen.set(false);
  }

  toggleMenu(): void {
    if (this.menuOpen()) { this.closeMenu(); return; }
    this.menuOpen.set(true);
    afterNextRender(() => {
      if (this.menuOpen() && this.narrow()) {
        const sidebar = this.sidebar()?.nativeElement;
        const currentPath = this.router.url.split(/[?#]/, 1)[0];
        const currentLink = Array.from(sidebar?.querySelectorAll<HTMLAnchorElement>('.nav-link') ?? []).find(link => link.getAttribute('href') === currentPath);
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
    if (event.key === 'Escape') { event.preventDefault(); this.closeMenu(); }
    else if (event.key === 'Tab') {
      const controls = this.sidebar()?.nativeElement.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)');
      if (!controls?.length) return;
      const first = this.sidebar()?.nativeElement.querySelector<HTMLElement>('.drawer-close') ?? controls[0];
      const last = this.sidebar()?.nativeElement.querySelector<HTMLElement>('.sign-out') ?? controls[controls.length - 1];
      if (event.shiftKey && this.document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && this.document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }

  logout(): void {
    this.submitting.set(true);
    this.auth.logout().subscribe({ next: () => { this.closeMenu(); void this.router.navigateByUrl('/login'); }, error: () => this.submitting.set(false), complete: () => this.submitting.set(false) });
  }
}
