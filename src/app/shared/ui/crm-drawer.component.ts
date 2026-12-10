import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, ElementRef, inject, OnDestroy, input, output, signal, viewChild } from '@angular/core';

import { ConfirmationDialogComponent } from './confirmation-dialog.component';


let nextDrawerId = 0;

@Component({
  selector: 'app-crm-drawer',
  imports: [ConfirmationDialogComponent],
  template: `
    <dialog #dialog [id]="dialogId() || titleId + '-panel'" [attr.aria-labelledby]="titleId" [attr.aria-describedby]="descriptionId"
      (cancel)="$event.preventDefault(); requestClose()" (click)="backdropClick($event)">
      <header [attr.inert]="discardOpen() ? '' : null">
        <div>
          <h2 [id]="titleId" tabindex="-1">{{ title() }}</h2>
          <p [id]="descriptionId">{{ description() }}</p>
        </div>
        <button type="button" class="close crm-button crm-button--quiet" [attr.aria-label]="'Close ' + title()"
          [disabled]="busy()" (click)="requestClose()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
        </button>
      </header>
      <div class="body" [attr.inert]="discardOpen() ? '' : null">
        <ng-content />
      </div>
      <footer class="drawer-footer" [attr.inert]="discardOpen() ? '' : null"><div class="footer-content"><ng-content select="[drawerFooter]" /></div></footer>
      <div (keydown.escape)="$event.preventDefault(); $event.stopPropagation()">
        <app-confirmation-dialog [open]="discardOpen()" preset="unsaved-changes" title="Discard unsaved changes?"
          message="You have unsaved changes. If you leave now, your changes will be lost."
          (discardRequested)="discard()" (continueEditing)="discardOpen.set(false)" />
      </div>
    </dialog>
  `,
  styles: `
    dialog { position:fixed; inset:0 0 0 auto; width:min(var(--crm-drawer-width,36rem),100%); height:100dvh; max-width:100%; max-height:100dvh; margin:0; padding:0; border:0; border-left:1px solid var(--crm-border); background:var(--crm-surface); color:var(--crm-text-strong); box-shadow:var(--crm-shadow-dialog); overflow:hidden; }
    dialog[open] { display:flex; flex-direction:column; }
    dialog::backdrop { background:var(--crm-overlay); }
    header { display:flex; flex:none; align-items:start; justify-content:space-between; gap:1rem; padding:1.5rem; border-bottom:1px solid var(--crm-border); }
    h2,p { margin:0; } h2 { font-size:var(--crm-font-title); line-height:1.25; }
    p { margin-top:.5rem; color:var(--crm-text-secondary); }
    h2:focus-visible { outline:2px solid var(--crm-focus-ring); outline-offset:4px; }
    .close { min-width:2.75rem; min-height:2.75rem; padding:.6rem; }
    svg { width:1.25rem; height:1.25rem; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; }
    .body { flex:1 1 auto; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:1.5rem 1.5rem 0; }
    .drawer-footer { margin-top:auto; flex:none; box-sizing:border-box; padding:var(--crm-space-4) var(--crm-space-6); padding-bottom:var(--crm-space-6, 1.5rem); border-top:1px solid var(--crm-border); }
    .footer-content { display:flex; justify-content:flex-end; width:100%; }
    footer:has(.footer-content:empty) { display:none; }
    @media(max-width:42.5rem) { dialog { width:100%; border:0; } header { padding:1.25rem; } .body { padding:1.25rem 1.25rem 0; } }
  `,
})
export class CrmDrawerComponent implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly title = input.required<string>();
  readonly description = input('');
  readonly dialogId = input('');
  readonly busy = input(false);
  readonly dirty = input(false);
  readonly closeBlocked = input(false);
  readonly titleId = 'crm-drawer-' + nextDrawerId++;
  readonly descriptionId = this.titleId + '-description';
  readonly closed = output<void>();
  readonly discardOpen = signal(false);
  private readonly previousFocus = this.document.activeElement as HTMLElement | null;
  private readonly previousOverflow = this.document.body.style.overflow;

  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.showModal?.();
      const body = this.dialog().nativeElement.querySelector<HTMLElement>('.body');
      body?.scrollTo?.({ top: 0 });
      this.rehomeNestedFooterActions(body);
      this.document.body.style.overflow = 'hidden';
      this.dialog().nativeElement.querySelector<HTMLElement>('h2')?.focus();
    });
  }

  private rehomeNestedFooterActions(body: HTMLElement | null): void {
    const footer = this.dialog().nativeElement.querySelector<HTMLElement>('.footer-content');
    if (!body || !footer) return;
    body.querySelectorAll<HTMLElement>('[drawerFooter]').forEach(actions => {
      const form = actions.closest('form');
      if (form && !form.id) form.id = `crm-drawer-form-${this.titleId}`;
      if (form) {
        actions.querySelectorAll<HTMLButtonElement>('button[type="submit"]').forEach(button => {
          button.setAttribute('form', form.id);
        });
      }
      footer.appendChild(actions);
    });
  }

  requestClose(): void {
    if (this.busy() || this.closeBlocked() || this.discardOpen()) return;
    if (this.dirty()) this.discardOpen.set(true);
    else this.closed.emit();
  }

  backdropClick(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) this.requestClose();
  }

  discard(): void {
    if (this.busy()) return;
    this.discardOpen.set(false);
    this.closed.emit();
  }

  ngOnDestroy(): void {
    this.dialog().nativeElement.close?.();
    this.document.body.style.overflow = this.previousOverflow;
    // Restore after nested confirmation components have finished their cleanup.
    queueMicrotask(() => { if (this.previousFocus?.isConnected) this.previousFocus.focus(); });
  }
}
