import { Component, effect, input, output } from '@angular/core';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { VenueContact } from '../../core/venues/venue.types';

export interface VenueContactDraft {
  name: string;
  role: string;
  email: string;
  phone: string;
  notes: string;
  is_primary: boolean;
  is_active: boolean;
}

@Component({
  selector: 'app-venue-contact-write-drawer',
  imports: [CrmDrawerComponent],
  templateUrl: './venue-contact-write-drawer.component.html',
  styleUrl: './venue-contact-write-drawer.component.css',
})
export class VenueContactWriteDrawerComponent {
  readonly contact = input<VenueContact | null>(null);
  readonly currentPrimaryName = input<string | null>(null);
  readonly busy = input(false);
  readonly canManage = input(false);
  readonly closed = output<void>();
  readonly submitted = output<VenueContactDraft>();
  readonly formId = `venue-contact-form-${Math.random().toString(36).slice(2)}`;
  draft: VenueContactDraft = this.emptyDraft();
  submittedOnce = false;

  constructor() {
    effect(() => {
      const contact = this.contact();
      this.draft = {
        name: contact?.name || '', role: contact?.role || '', email: contact?.email || '', phone: contact?.phone || '', notes: contact?.notes || '',
        is_primary: contact?.is_primary ?? false, is_active: contact?.is_active ?? true,
      };
      this.submittedOnce = false;
    });
  }

  private emptyDraft(): VenueContactDraft { return { name: '', role: '', email: '', phone: '', notes: '', is_primary: false, is_active: true }; }
  title(): string { return this.contact() ? 'Edit contact' : 'Add contact'; }
  canSubmit(): boolean { return this.canManage() && Boolean(this.draft.name.trim()) && !this.submittedOnce; }
  submit(form: HTMLFormElement): void {
    if (!this.canSubmit() || !form.reportValidity()) return;
    this.submittedOnce = true;
    this.submitted.emit({ ...this.draft, name: this.draft.name.trim(), role: this.draft.role.trim(), email: this.draft.email.trim(), phone: this.draft.phone.trim(), notes: this.draft.notes.trim() });
  }
}
