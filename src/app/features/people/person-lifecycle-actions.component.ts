import { Component, effect, input, output, signal } from '@angular/core';

import { PersonListItem } from '../../core/people/people.types';
import { ConfirmationCompactContext, ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';

@Component({
  selector: 'app-person-lifecycle-actions',
  imports: [ConfirmationDialogComponent],
  template: `
    @if (person().archived_at) {
      <button type="button" class="crm-button crm-button--primary restore" [disabled]="submitting()" (click)="openRestore()">
        <svg class="crm-button__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 5v5h5" /></svg>
        <span>Restore person</span>
      </button>
    } @else {
      <button type="button" class="crm-button crm-button--destructive-outline archive-button" [disabled]="submitting()" (click)="openArchive()">
        <svg class="crm-button__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16v13H4zM3 7h18M8 11h8" /></svg>
        <span>Archive person</span>
      </button>
    }
    @if (confirmingArchive() || confirmingRestore()) {
      <app-confirmation-dialog
        [open]="confirmingArchive() || confirmingRestore()"
        [title]="confirmingArchive() ? 'Archive person?' : 'Restore person?'"
        [compactContext]="dialogContext()"
        [contextFirst]="true"
        [message]="confirmingArchive() ? archiveMessage() : restoreMessage()"
        [secondaryMessage]="confirmingArchive() ? archiveSecondaryMessage() : restoreSecondaryMessage()"
        [confirmLabel]="confirmingArchive() ? 'Archive person' : 'Restore person'"
        [cancelLabel]="'Cancel'"
        [actionVariant]="confirmingArchive() ? 'destructive' : 'primary'"
        [showActionIcon]="confirmingRestore()"
        [busy]="submitting()"
        [busyLabel]="confirmingArchive() ? 'Archiving...' : 'Restoring...'"
        [error]="errorMessage()"
        (confirmed)="confirm()"
        (cancelled)="cancelConfirmation()" />
    }
  `,
  styles: `
    :host { display:block; min-width:0; }
  `,
})
export class PersonLifecycleActionsComponent {
  readonly person = input.required<PersonListItem>();
  readonly classification = input('Person');
  readonly submitting = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly archive = output<void>();
  readonly restore = output<void>();
  readonly confirmingArchive = signal(false);
  readonly confirmingRestore = signal(false);

  private previousArchivedState: boolean | null = null;

  constructor() {
    effect(() => {
      const archived = Boolean(this.person().archived_at);
      if (this.previousArchivedState !== null && archived !== this.previousArchivedState) {
        this.confirmingArchive.set(false);
        this.confirmingRestore.set(false);
      }
      this.previousArchivedState = archived;
    });
  }

  openArchive(): void {
    if (this.submitting()) return;
    this.confirmingRestore.set(false);
    this.confirmingArchive.set(true);
  }

  openRestore(): void {
    if (this.submitting()) return;
    this.confirmingArchive.set(false);
    this.confirmingRestore.set(true);
  }

  dialogContext(): ConfirmationCompactContext {
    const person = this.person();
    const primary = `${person.first_name} ${person.last_name}`.trim();
    return {
      primary,
      secondary: this.classification(),
      detail: person.primary_email?.trim() || 'Email not provided',
      status: person.archived_at ? 'Archived' : 'Active',
      statusTone: person.archived_at ? 'muted' : 'success',
      avatarInitials: ((person.first_name?.[0] ?? '') + (person.last_name?.[0] ?? '')).toUpperCase(),
    };
  }

  archiveMessage(): string {
    return 'Archiving will prevent new Event registrations and suspend existing tickets.';
  }

  archiveSecondaryMessage(): string { return 'Existing registrations, reserved places and CRM history will be preserved. This action is reversible.'; }

  restoreMessage(): string { return 'Restoring will return this Person to the active People directory.'; }

  restoreSecondaryMessage(): string { return 'Existing ticket restrictions will not be removed automatically.'; }

  confirm(): void {
    if (this.submitting()) return;
    if (this.confirmingArchive()) this.archive.emit();
    else if (this.confirmingRestore()) this.restore.emit();
  }

  cancelConfirmation(): void {
    if (this.submitting()) return;
    this.confirmingArchive.set(false);
    this.confirmingRestore.set(false);
  }
}
