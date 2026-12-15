import { DOCUMENT } from '@angular/common';
import { afterRenderEffect, Component, DestroyRef, ElementRef, effect, inject, input, OnDestroy, output, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CrmDatePickerComponent } from './crm-date-picker.component';
import { CrmSelectComponent } from './crm-select.component';
import { StatusBadgeComponent, StatusBadgeTone } from './status-badge.component';

let nextDialogId = 0;

export interface ConfirmationContextItem {
  readonly label: string;
  readonly value: string;
  readonly accessibleValue?: string;
}

export interface ConfirmationMessageParts {
  readonly before: string;
  readonly emphasis: string;
  readonly after: string;
}

export interface ConfirmationCompactContext {
  readonly primary: string;
  readonly secondary?: string;
  readonly detail: string;
  readonly status: string;
  readonly statusTone: StatusBadgeTone;
  readonly avatarUrl?: string | null;
  readonly avatarInitials?: string;
  readonly accessibleDetail?: string;
  readonly metrics?: readonly { label: string; value: string }[];
}

export interface ConfirmationChoiceOption { readonly value: string; readonly label: string; }

@Component({
  selector: 'app-confirmation-dialog',
  imports: [ReactiveFormsModule, CrmDatePickerComponent, CrmSelectComponent, StatusBadgeComponent],
  host: { '(document:focusin)': 'containFocus($event)' },
  template: `
    @if (open()) {
      <div class="backdrop" (click)="cancel()">
        <section
          #dialog
          class="dialog"
          tabindex="-1"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          [attr.aria-describedby]="(context() || contextItems().length || compactContextValue() ? messageId + ' ' + contextId : messageId) + (secondaryMessage() ? ' ' + secondaryMessageId : '') + (error() ? ' ' + errorId : '')"
          (click)="$event.stopPropagation()"
          (keydown.escape)="cancel()"
          (keydown)="trapTab($event)"
        >
          @if (resolvedIconPath(); as path) { <div class="dialog-heading-icon" [class.dialog-heading-icon--gold]="title() === 'Request Administrator access?'" [class.dialog-heading-icon--circle]="title() === 'Request Administrator access?'" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path [attr.d]="path" /></svg></div> }
          <h2 [id]="titleId">{{ resolvedTitle() }}</h2>
          <div class="dialog__content" [class.dialog__content--context-first]="contextFirst()">
            @if (compactContextValue(); as summary) { <div class="context-summary context-summary--compact" [id]="contextId">@if (summary.avatarUrl || summary.avatarInitials) { <span class="context-summary__avatar">@if (summary.avatarUrl) { <img [src]="summary.avatarUrl" [alt]="summary.primary" /> } @else { <span aria-hidden="true">{{ summary.avatarInitials }}</span> }</span> }<div class="context-summary__copy"><strong>{{ summary.primary }}</strong>@if (summary.secondary) { <span>{{ summary.secondary }}</span> }@if (summary.detail) { <small>{{ summary.detail }}</small> }@if (summary.accessibleDetail) { <span class="visually-hidden">{{ summary.accessibleDetail }}</span> }@if (summary.metrics?.length) { <div class="context-summary__metrics">@for (metric of summary.metrics; track metric.label) { <div><span>{{ metric.label }}</span><strong>{{ metric.value }}</strong></div> }</div> }</div><app-status-badge [label]="summary.status" [tone]="summary.statusTone" /></div> }
            @else if (contextItems().length) { <div class="context-summary context-summary--stacked" [id]="contextId">@for (item of contextItems(); track item.label) { <div class="context-summary__item"><span>{{ item.label }}</span><strong>{{ item.value }}</strong></div> }</div> }
            @else if (context(); as summary) { <div class="context-summary" [id]="contextId">{{ summary }}</div> }
            <p [id]="messageId">@if (messageParts(); as parts) { {{ parts.before }}<strong>{{ parts.emphasis }}</strong>{{ parts.after }} } @else { {{ resolvedMessage() }} }</p>
            @if (secondaryMessage(); as secondary) { <p class="dialog__secondary-message" [id]="secondaryMessageId">{{ secondary }}</p> }
            @if (warning(); as message) { <div class="confirmation-warning" role="alert"><strong>{{ warningTitle() }}</strong><p>{{ message }}</p>@if (warningActionLabel(); as label) { <button type="button" class="confirmation-warning-action" [disabled]="busy()" (click)="errorAction.emit()">{{ label }}</button> }</div> }
            @if (error(); as message) { <p class="confirmation-error" [id]="errorId" role="alert">{{ message }}</p> }
            @if (errorActionLabel(); as label) { <button type="button" class="confirmation-error-action" [disabled]="busy()" (click)="errorAction.emit()">{{ label }}</button> }
            @if (choiceOptions().length) { <div class="reason-field"><label class="crm-label" [for]="choiceId">{{ choiceLabel() }} <span aria-hidden="true">*</span><span class="visually-hidden">required</span></label><app-crm-select [id]="choiceId" [value]="choiceValue()" [options]="choiceOptions()" placeholder="Choose a status" [disabled]="busy()" (valueChanged)="choiceChanged.emit($event)" /></div> }
            @if (requireReason()) {
              <div class="reason-field"><label class="crm-label" [for]="reasonId">{{ reasonLabel() === 'Reason' && title() === 'Deactivate staff access?' ? 'Reason for deactivation' : reasonLabel() === 'Reason' && title() === 'Request Administrator access?' ? 'Reason for promotion' : reasonLabel() }} <span aria-hidden="true">*</span><span class="visually-hidden">required</span></label><textarea class="crm-control" [id]="reasonId" rows="3" [placeholder]="reasonPlaceholder() === 'Enter a reason' && title() === 'Deactivate staff access?' ? 'Explain why staff access is being removed.' : reasonPlaceholder() === 'Enter a reason' && title() === 'Request Administrator access?' ? 'Explain why Administrator access is required.' : reasonPlaceholder()" [value]="reason()" (input)="reasonChanged.emit($any($event.target).value)" required></textarea></div>
            }
            @if (dateLabel(); as label) {
              <div class="reason-field"><label class="crm-label">{{ label }} @if (dateRequired()) { <span aria-hidden="true">*</span><span class="visually-hidden">required</span> }</label><app-crm-date-picker [ariaLabel]="label" [formControl]="dateControl" />@if (dateError(); as message) { <p class="field-error" role="alert">{{ message }}</p> } @else { <small class="field-help">{{ dateHelp() }}</small> }</div>
            }
            @if (timeLabel(); as label) {
              <div class="reason-field"><label class="crm-label" [for]="timeId">{{ label }} @if (timeRequired()) { <span aria-hidden="true">*</span><span class="visually-hidden">required</span> }</label><input class="crm-control" [id]="timeId" type="time" step="60" [value]="timeValue()" [required]="timeRequired()" [disabled]="busy()" (input)="timeChanged.emit($any($event.target).value)" /><small class="field-help">{{ timeHelp() }}</small></div>
            }
          </div>
          <div class="dialog__footer crm-actions crm-actions--end">
            <button type="button" class="button-secondary crm-button crm-button--neutral" [disabled]="busy()" (click)="cancelButtonClick()">{{ resolvedCancelLabel() }}</button>
            <button type="button" class="button-primary crm-button" [class.crm-button--primary]="resolvedActionVariant() === 'primary'" [class.crm-button--destructive]="resolvedActionVariant() === 'destructive'" [class.crm-button--destructive-outline]="resolvedActionVariant() === 'destructive-outline'" [class.confirm-button--destructive]="resolvedActionVariant() === 'destructive'" [class.confirm-button--caution]="resolvedActionVariant() === 'caution'" [class.confirm-button--neutral]="resolvedActionVariant() === 'neutral'" [attr.aria-busy]="busy()" [disabled]="busy() || !valid() || (requireReason() && !reason().trim()) || (choiceOptions().length && !choiceValue()) || (dateRequired() && !dateValue()) || (timeRequired() && !timeValue())" (click)="confirmButtonClick()">
              @if (preset() !== 'unsaved-changes' && showActionIcon() && resolvedActionVariant() !== 'neutral') { <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path [attr.d]="confirmIconPath()" /></svg> }<span aria-live="polite">{{ busy() ? busyLabel() : resolvedConfirmLabel() }}</span>
            </button>
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; z-index: var(--crm-layer-dialog); display: grid; place-items: center; padding: var(--crm-space-4); background: var(--crm-overlay); }
    .dialog { width: min(100%, var(--crm-width-dialog)); max-height: calc(100dvh - var(--crm-space-8)); overflow: hidden; display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto; gap: var(--crm-space-4); padding: var(--crm-space-6); border: 1px solid var(--crm-border); border-radius: var(--crm-radius-lg); background: var(--crm-surface); box-shadow: var(--crm-shadow-dialog); }
    .dialog__content { min-height: 0; overflow-y: auto; display: grid; gap: var(--crm-space-4); padding: 0 var(--crm-space-1) var(--crm-space-1) 0; }
    .dialog__content > p:first-of-type { order: -1; }
    .dialog__content--context-first > p:first-of-type { order: initial; }
    .dialog__footer { padding-top: var(--crm-space-4); border-top: 1px solid var(--crm-border); background: var(--crm-surface); }
    .dialog:focus-visible { outline: 2px solid var(--crm-focus-ring); outline-offset: 3px; }
    h2, p { margin: 0; overflow-wrap: anywhere; }
    h2 { color: var(--crm-text-strong); font-size: var(--crm-font-lg); line-height: var(--crm-leading-heading); }
    p { color: var(--crm-text-secondary); line-height: var(--crm-leading); white-space: pre-line; }
    .dialog__secondary-message { color: var(--crm-text-muted); }
    p strong { color: var(--crm-text-strong); font-weight: var(--crm-weight-bold); }
    .dialog-heading-icon { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; border-radius: var(--crm-radius-md); background: var(--crm-warning-surface); color: var(--crm-warning); }
    .dialog-heading-icon--gold { background: var(--crm-warning-surface); color: var(--crm-shell-accent-hover); }
    .dialog-heading-icon--circle { border-radius: 50%; }
    .dialog-heading-icon svg { width: 1.35rem; height: 1.35rem; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .context-summary { padding: var(--crm-space-3); border: 1px solid var(--crm-border); border-radius: var(--crm-radius-md); background: var(--crm-surface-subtle); color: var(--crm-text-strong); font-weight: var(--crm-weight-medium); }
    .context-summary--stacked { display: grid; gap: var(--crm-space-3); }
    .context-summary--compact { display: flex; align-items: flex-start; justify-content: flex-start; gap: var(--crm-space-3); }
    .context-summary__avatar { flex: 0 0 2.5rem; width: 2.5rem; height: 2.5rem; display: grid; place-items: center; overflow: hidden; border-radius: 50%; background: var(--crm-shell-accent); color: var(--crm-text-strong); font-weight: var(--crm-weight-semibold); }
    .context-summary__avatar img { width: 100%; height: 100%; object-fit: contain; background: var(--crm-surface); }
    .context-summary__copy { flex: 1 1 auto; min-width: 0; display: grid; gap: var(--crm-space-1); }
    .context-summary__copy strong { color: var(--crm-text-strong); font-weight: var(--crm-weight-semibold); overflow-wrap: anywhere; }
    .context-summary__copy span { color: var(--crm-text-secondary); overflow-wrap: anywhere; }
    .context-summary__copy small { color: var(--crm-text-muted); line-height: var(--crm-leading); overflow-wrap: anywhere; }
    .context-summary__metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--crm-space-3); margin-top: var(--crm-space-2); }
    .context-summary__metrics div { display: grid; gap: var(--crm-space-1); min-width: 0; }
    .context-summary__metrics span { color: var(--crm-text-muted); font-size: var(--crm-font-sm); }
    .context-summary__metrics strong { color: var(--crm-text-strong); overflow-wrap: anywhere; }
    .context-summary--compact app-status-badge { flex: 0 0 auto; margin-left: auto; }
    .context-summary__item + .context-summary__item { padding-top: var(--crm-space-3); border-top: 1px solid var(--crm-border); }
    .context-summary__item { display: grid; gap: var(--crm-space-1); }
    .context-summary__item span { color: var(--crm-text-muted); font-size: var(--crm-font-sm); font-weight: var(--crm-weight-medium); }
    .context-summary__item strong { color: var(--crm-text-strong); font-weight: var(--crm-weight-medium); }
    .reason-field { display: grid; gap: var(--crm-space-2); }
    app-crm-date-picker { display: block; }
    .field-help { color: var(--crm-text-muted); line-height: var(--crm-leading); }
    .field-error { margin: 0; color: var(--crm-error); font-size: var(--crm-font-sm); line-height: var(--crm-leading); }
    .confirmation-error { padding: var(--crm-space-3); border: 1px solid var(--crm-danger); border-radius: var(--crm-radius-md); background: var(--crm-error-surface); color: var(--crm-danger); }
    .confirmation-error-action { justify-self: start; color: var(--crm-link); background: transparent; border: 0; padding: 0; font: inherit; text-decoration: underline; cursor: pointer; }
    .confirmation-warning { display: grid; gap: var(--crm-space-2); padding: var(--crm-space-3); border: 1px solid var(--crm-warning); border-radius: var(--crm-radius-md); background: var(--crm-warning-surface); color: var(--crm-text-strong); }
    .confirmation-warning p { color: var(--crm-text-secondary); }
    .confirmation-warning-action { justify-self: start; color: var(--crm-link); background: transparent; border: 0; padding: 0; font: inherit; font-weight: var(--crm-weight-semibold); text-decoration: underline; cursor: pointer; }
    textarea { min-height: 4.5rem; box-sizing: border-box; resize: vertical; }
    .crm-button svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .confirm-button--destructive { border-color: var(--crm-destructive); background: var(--crm-destructive); color: var(--crm-on-action); }
    .confirm-button--caution { border-color: var(--crm-warning); background: var(--crm-warning-surface); color: var(--crm-text-strong); }
    .confirm-button--neutral { border-color: var(--crm-control-border); background: var(--crm-surface); color: var(--crm-text-strong); }
    .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    @media (max-width: 42.5rem) { .backdrop { padding: var(--crm-space-2); } .dialog { width: 100%; max-height: calc(100dvh - var(--crm-space-4)); padding: var(--crm-space-4); gap: var(--crm-space-3); } .dialog__content { gap: var(--crm-space-3); } .context-summary__metrics { grid-template-columns: 1fr; gap: var(--crm-space-2); } }
  `,
})
export class ConfirmationDialogComponent implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private previousFocus: HTMLElement | null = null;
  private activeDialog: HTMLElement | null = null;
  private previousBodyOverflow = '';
  private bodyScrollLocked = false;
  readonly titleId = `confirmation-dialog-title-${nextDialogId++}`;
  readonly messageId = `${this.titleId}-message`;
  readonly secondaryMessageId = `${this.titleId}-secondary-message`;
  readonly errorId = `${this.titleId}-error`;
  readonly reasonId = `${this.titleId}-reason`;
  readonly choiceId = `${this.titleId}-choice`;
  readonly contextId = `${this.titleId}-context`;
  readonly open = input(false);
  readonly preset = input<'standard' | 'unsaved-changes'>('standard');
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly secondaryMessage = input<string | null>(null);
  readonly contextFirst = input(false);
  readonly messageParts = input<ConfirmationMessageParts | null>(null);
  readonly iconPath = input<string | null>(null);
  readonly actionIconPath = input<string | null>(null);
  readonly context = input<string | null>(null);
  readonly contextItems = input<readonly ConfirmationContextItem[]>([]);
  readonly compactContext = input<ConfirmationCompactContext | null>(null);
  readonly confirmLabel = input('Confirm');
  readonly busyLabel = input('Working…');
  readonly cancelLabel = input('Cancel');
  readonly reasonLabel = input('Reason');
  readonly reasonPlaceholder = input('Enter a reason');
  readonly choiceLabel = input('Status');
  readonly choiceOptions = input<readonly ConfirmationChoiceOption[]>([]);
  readonly choiceValue = input('');
  readonly choiceChanged = output<string>();
  readonly valid = input(true);
  readonly actionVariant = input<'primary' | 'destructive' | 'destructive-outline' | 'caution' | 'neutral'>('primary');
  readonly showActionIcon = input(true);
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly warning = input<string | null>(null);
  readonly warningTitle = input('Warning');
  readonly warningActionLabel = input<string | null>(null);
  readonly errorActionLabel = input<string | null>(null);
  readonly requireReason = input(false);
  readonly reason = input('');
  readonly dateValue = input('');
  readonly dateLabel = input<string | null>(null);
  readonly dateHelp = input('');
  readonly dateError = input<string | null>(null);
  readonly dateRequired = input(false);
  readonly timeValue = input('');
  readonly timeLabel = input<string | null>(null);
  readonly timeHelp = input('');
  readonly timeRequired = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  readonly discardRequested = output<void>();
  readonly continueEditing = output<void>();
  readonly reasonChanged = output<string>();
  readonly dateChanged = output<string>();
  readonly timeChanged = output<string>();
  readonly errorAction = output<void>();
  readonly dateControl = new FormControl('', { nonNullable: true });
  readonly dateId = `${this.titleId}-date`;
  readonly timeId = `${this.titleId}-time`;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.dateControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(value => this.dateChanged.emit(value));
    effect(() => {
      if (this.open()) {
        if (!this.bodyScrollLocked) {
          this.previousBodyOverflow = this.document.body.style.overflow;
          this.document.body.style.overflow = 'hidden';
          this.bodyScrollLocked = true;
        }
      } else if (this.bodyScrollLocked) {
        this.document.body.style.overflow = this.previousBodyOverflow;
        this.bodyScrollLocked = false;
      }
    });
    effect(() => {
      const value = this.dateValue();
      if (this.dateControl.value !== value) this.dateControl.setValue(value, { emitEvent: false });
    });
    afterRenderEffect(() => {
      const element = this.dialog()?.nativeElement;
      const busy = this.busy();
      if (!element) {
        this.restoreFocus();
        return;
      }
      if (this.activeDialog !== element) {
        this.previousFocus = this.document.activeElement as HTMLElement | null;
        this.activeDialog = element;
        this.focusInside();
      } else if (busy || this.document.activeElement === element) {
        this.focusInside();
      }
    });
  }

  private focusInside(): void {
    const element = this.activeDialog;
    if (!element) return;
    const first = !this.busy() && (this.resolvedActionVariant() === 'destructive' || this.resolvedActionVariant() === 'destructive-outline')
      ? element.querySelector<HTMLButtonElement>('.button-secondary:not(:disabled)')
      : !this.busy() && this.requireReason()
      ? element.querySelector<HTMLTextAreaElement>('textarea:not(:disabled)')
      : element.querySelector<HTMLButtonElement>('.crm-button--primary:not(:disabled)')
        ?? element.querySelector<HTMLButtonElement>('button:not(:disabled)');
    (first ?? element).focus();
  }

  containFocus(event: FocusEvent): void {
    if (this.open() && this.activeDialog && !this.activeDialog.contains(event.target as Node)) {
      this.focusInside();
    }
  }

  trapTab(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const element = this.activeDialog;
    if (!element) return;
    const focusables = Array.from(element.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not(:disabled), input:not(:disabled)'));
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = this.document.activeElement;
    if (!first) {
      event.preventDefault();
      element.focus();
    } else if (current === element || (event.shiftKey ? current === first : current === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  private restoreFocus(): void {
    if (!this.activeDialog) return;
    this.activeDialog = null;
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
    this.previousFocus = null;
  }

  ngOnDestroy(): void {
    this.restoreFocus();
    if (this.bodyScrollLocked) this.document.body.style.overflow = this.previousBodyOverflow;
  }

  compactContextValue(): ConfirmationCompactContext | null {
    const explicit = this.compactContext();
    if (explicit) return explicit;
    const items = this.contextItems();
    if (items.length !== 4 || items[0]?.label !== 'Sponsor' || items[1]?.label !== 'Event' || items[2]?.label !== 'Event date' || items[3]?.label !== 'Recognition status') return null;
    const status = items[3].value;
    return {
      primary: items[0].value,
      secondary: items[1].value,
      detail: items[2].value,
      accessibleDetail: items[2].accessibleValue,
      status,
      statusTone: status === 'Authorised' ? 'success' : status === 'Withdrawn' ? 'warning' : 'neutral',
    };
  }

  resolvedTitle(): string { return this.preset() === 'unsaved-changes' ? 'Discard unsaved changes?' : this.title(); }
  resolvedMessage(): string { return this.preset() === 'unsaved-changes' ? 'You have unsaved changes. If you leave now, your changes will be lost.' : this.message(); }
  resolvedConfirmLabel(): string { return this.preset() === 'unsaved-changes' ? 'Continue editing' : this.confirmLabel(); }
  resolvedCancelLabel(): string { return this.preset() === 'unsaved-changes' ? 'Discard changes' : this.cancelLabel(); }
  resolvedActionVariant(): 'primary' | 'destructive' | 'destructive-outline' | 'caution' | 'neutral' {
    return this.preset() === 'unsaved-changes' ? 'primary' : this.actionVariant();
  }
  resolvedIconPath(): string | null {
    if (this.preset() === 'unsaved-changes') return 'M12 8v4m0 4h.01M10.3 4.5 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z';
    return this.iconPath() ?? (this.title() === 'Deactivate staff access?' ? 'M15 11h6M14 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8' : this.title() === 'Request Administrator access?' ? 'M12 3 5 6v5c0 4.6 2.9 8.4 7 10 4.1-1.6 7-5.4 7-10V6l-7-3Z' : null);
  }

  cancelButtonClick(): void {
    if (this.busy()) return;
    if (this.preset() === 'unsaved-changes') this.discardRequested.emit();
    else this.cancel();
  }

  confirmButtonClick(): void {
    if (this.busy() || (this.requireReason() && !this.reason().trim()) || (this.dateRequired() && !this.dateValue()) || (this.timeRequired() && !this.timeValue())) return;
    if (this.preset() === 'unsaved-changes') this.continueEditing.emit();
    else this.confirmed.emit();
  }

  cancel(): void {
    if (!this.busy()) {
      if (this.preset() === 'unsaved-changes') this.continueEditing.emit();
      else this.cancelled.emit();
    }
  }

  confirmIconPath(): string {
    const explicitPath = this.actionIconPath();
    if (explicitPath) return explicitPath;
    return this.actionVariant() === 'destructive' || this.actionVariant() === 'destructive-outline'
      ? 'M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3'
      : this.actionVariant() === 'caution'
        ? 'M12 8v4m0 4h.01M10.3 4.5 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z'
        : 'm5 12 4 4L19 6';
  }
}
