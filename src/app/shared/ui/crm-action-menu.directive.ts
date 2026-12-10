import { Directive, ElementRef, HostListener, Injectable, OnDestroy, AfterViewInit, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CrmActionMenuRegistry {
  private openMenu: CrmActionMenuDirective | null = null;
  private externalClose: (() => void) | null = null;

  open(menu: CrmActionMenuDirective): void {
    this.closeExternal();
    if (this.openMenu && this.openMenu !== menu) this.openMenu.close(false);
    this.openMenu = menu;
  }

  closed(menu: CrmActionMenuDirective): void {
    if (this.openMenu === menu) this.openMenu = null;
  }

  openExternal(close: () => void): void {
    if (this.openMenu) this.openMenu.close(false);
    this.closeExternal();
    this.externalClose = close;
  }

  closeExternal(): void {
    const close = this.externalClose;
    this.externalClose = null;
    close?.();
  }
}

@Directive({
  selector: 'details.actions-menu',
  standalone: true,
})
export class CrmActionMenuDirective implements AfterViewInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLDetailsElement>);
  private readonly registry = inject(CrmActionMenuRegistry);

  ngAfterViewInit(): void {
    this.updateTriggerState();
  }

  @HostListener('toggle')
  onToggle(): void {
    const isOpen = this.host.nativeElement.open;
    this.updateTriggerState();
    if (isOpen) this.registry.open(this);
    else this.registry.closed(this);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.host.nativeElement.open && !this.host.nativeElement.contains(event.target as Node)) this.close(true);
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (!this.host.nativeElement.open) return;
    event.preventDefault();
    event.stopPropagation();
    this.close(true);
  }

  close(restoreFocus = false): void {
    if (!this.host.nativeElement.open) return;
    this.host.nativeElement.open = false;
    this.updateTriggerState();
    this.registry.closed(this);
    if (restoreFocus) this.trigger()?.focus();
  }

  ngOnDestroy(): void {
    this.registry.closed(this);
  }

  private trigger(): HTMLElement | null {
    return this.host.nativeElement.querySelector('summary');
  }

  private updateTriggerState(): void {
    const trigger = this.trigger();
    trigger?.setAttribute('aria-expanded', String(this.host.nativeElement.open));
    trigger?.setAttribute('aria-haspopup', 'menu');
  }
}
