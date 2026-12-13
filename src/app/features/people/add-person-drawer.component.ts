import { Component, computed, input, output, viewChild } from '@angular/core';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { PersonWritePageComponent } from './person-write-page.component';
import { PersonListItem } from '../../core/people/people.types';

@Component({
  selector: 'app-add-person-drawer',
  imports: [CrmDrawerComponent, PersonWritePageComponent],
  template: `
    <app-crm-drawer [title]="writer()?.mode() === 'contact' ? 'Create Contact' : 'Add person'" [description]="writer()?.mode() === 'contact' ? 'Create a Contact without creating a Membership.' : 'Create a new CRM person.'"
      [busy]="writer()?.submitting() ?? false" [dirty]="writer()?.hasUnsavedEdits() ?? false"
      [closeBlocked]="writer()?.identityOverrideConfirmationOpen() ?? false" (closed)="closed.emit()">
      <app-person-write-page [drawer]="true" [initialMode]="personMode()" [lockMode]="lockMode()" [suppressCreationNavigation]="preserveContext()" [existingPersonAction]="preserveContext() ? 'select' : 'view'" (cancelled)="requestClose()" (saved)="saved.emit($event); closed.emit()" (existingPersonSelected)="selectExistingPerson($event)" />
      <div drawerFooter class="crm-actions"><button class="crm-form-button crm-form-button--secondary" type="button" [disabled]="writer()?.submitting()" (click)="requestClose()">Cancel</button><button class="crm-form-button crm-form-button--primary" type="submit" form="person-editor-drawer" [disabled]="!writer()?.canSubmit()" [attr.aria-busy]="writer()?.submitting()">{{ writer()?.submitting() ? 'Saving...' : writer()?.mode() === 'contact' ? 'Create Contact' : 'Add person' }}</button></div>
    </app-crm-drawer>
  `,
})
export class AddPersonDrawerComponent {
  readonly personMode = input<'member' | 'contact'>('member');
  readonly lockMode = input(false);
  readonly preserveContext = input(false);
  readonly writer = viewChild(PersonWritePageComponent);
  readonly sheet = viewChild(CrmDrawerComponent);
  readonly closed = output<void>();
  readonly saved = output<PersonListItem>();
  readonly existingPersonSelected = output<number>();
  readonly discardOpen = computed(() => this.sheet()?.discardOpen() ?? false);
  requestClose(): void { this.sheet()?.requestClose(); }
  selectExistingPerson(personId: number): void { this.existingPersonSelected.emit(personId); this.closed.emit(); }
}
