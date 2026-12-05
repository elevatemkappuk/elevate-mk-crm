import { Directive, ElementRef, HostBinding, HostListener, Input, inject } from '@angular/core';
import { Params, Router } from '@angular/router';

/** Shared whole-row navigation for tables that already have a primary destination. */
@Directive({ selector: 'tr[crmClickableRow]', standalone: true })
export class CrmClickableRowDirective {
  private readonly router = inject(Router);
  private readonly element = inject(ElementRef<HTMLTableRowElement>);
  @Input() crmClickableRow: unknown[] = [];
  @Input() crmClickableRowQueryParams: Params | null = null;
  @Input() crmClickableRowEnabled = true;
  @HostBinding('attr.tabindex') get tabindex(): string | null { return this.crmClickableRowEnabled ? '0' : null; }
  @HostBinding('class.crm-clickable-row') get clickableClass(): boolean { return this.crmClickableRowEnabled; }

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent): void {
    if (!this.crmClickableRowEnabled || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (this.isInteractiveTarget(event.target) || !!this.element.nativeElement.ownerDocument.getSelection()?.toString()) return;
    void this.navigate();
  }

  @HostListener('keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!this.crmClickableRowEnabled || event.target !== this.element.nativeElement || !['Enter', ' '].includes(event.key) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!event.repeat) void this.navigate();
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    return target instanceof Element && !!target.closest('a,button,input,select,textarea,label,summary,[role="button"],[role="link"],[contenteditable="true"],[data-row-interactive]');
  }

  private navigate(): Promise<boolean> { return this.router.navigate(this.crmClickableRow, { queryParams: this.crmClickableRowQueryParams ?? undefined }); }
}
