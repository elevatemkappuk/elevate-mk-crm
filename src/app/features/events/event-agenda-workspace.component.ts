import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { EventsService } from '../../core/events/events.service';
import { AgendaItem, EventAgenda, EventRecord } from '../../core/events/events.types';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { ParentSpeakerAssignment } from '../../core/speakers/speaker.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-event-agenda-workspace', standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ConfirmationDialogComponent, CrmDrawerComponent, CrmSectionCardComponent, StateMessageComponent, StatusBadgeComponent],
  templateUrl: './event-agenda-workspace.component.html', styleUrl: './event-agenda-workspace.component.css',
})
export class EventAgendaWorkspaceComponent {
  readonly event = input.required<EventRecord>();
  readonly canEdit = input(false);
  private readonly events = inject(EventsService); private readonly speakers = inject(SpeakerService); private readonly access = inject(StaffAccessService); private readonly toast = inject(ToastService); private readonly fb = inject(FormBuilder); private readonly destroyRef = inject(DestroyRef);
  readonly agenda = signal<EventAgenda | null>(null); readonly assignments = signal<ParentSpeakerAssignment[]>([]); readonly state = signal<'loading' | 'ready' | 'error'>('loading'); readonly error = signal<string | null>(null); readonly drawerOpen = signal(false); readonly editing = signal<AgendaItem | null>(null); readonly busy = signal(false); readonly deleteItem = signal<AgendaItem | null>(null); readonly deleteBusy = signal(false); readonly publishBusy = signal(false); readonly formError = signal<string | null>(null);
  readonly form = this.fb.nonNullable.group({ title: ['', [Validators.required, Validators.maxLength(255)]], description: ['', Validators.maxLength(4000)], start_at: ['', Validators.required], event_speaker_ids: this.fb.nonNullable.control<number[]>([]) });
  private requestVersion = 0;
  constructor() { effect(() => { const item = this.event(); const readable = this.access.hasCapability('EVENTS_READ'); if (item?.id && readable) this.load(); if (!readable) { this.requestVersion += 1; this.agenda.set(null); this.assignments.set([]); this.drawerOpen.set(false); this.deleteItem.set(null); } }); }
  canManage(): boolean { return this.canEdit() && this.access.hasCapability('EVENTS_EDIT') && !this.event().is_archived; }
  load(): void { const version = ++this.requestVersion; this.state.set('loading'); this.error.set(null); this.events.getAgenda(this.event().id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion || !this.access.hasCapability('EVENTS_READ')) return; this.agenda.set(value); this.state.set('ready'); this.loadAssignments(version); }, error: error => { if (version !== this.requestVersion) return; this.state.set('error'); this.error.set(error.status === 401 || error.status === 403 ? 'You do not have permission to view the agenda.' : 'The agenda could not be loaded.'); } }); }
  private loadAssignments(version: number): void { this.speakers.listAssignments('event', this.event().id, false).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version === this.requestVersion && this.access.hasCapability('EVENTS_READ')) this.assignments.set(value.filter(item => item.active)); }, error: () => { if (version === this.requestVersion) this.assignments.set([]); } }); }
  openCreate(): void { if (!this.canManage() || !this.event().end_at) return; this.editing.set(null); this.form.reset({ title: '', description: '', start_at: this.localInput(this.event().start_at), event_speaker_ids: [] }); this.formError.set(null); this.drawerOpen.set(true); }
  openEdit(item: AgendaItem): void { if (!this.canManage()) return; this.editing.set(item); this.form.reset({ title: item.title, description: item.description, start_at: this.localInput(item.start_at), event_speaker_ids: item.speakers.map(speaker => speaker.id) }); this.formError.set(null); this.drawerOpen.set(true); }
  closeDrawer(): void { if (!this.busy()) this.drawerOpen.set(false); }
  toggleSpeaker(id: number, checked: boolean): void { const ids = this.form.controls.event_speaker_ids.value; this.form.controls.event_speaker_ids.setValue(checked ? [...new Set([...ids, id])] : ids.filter(value => value !== id)); }
  isSpeakerSelected(id: number): boolean { return this.form.controls.event_speaker_ids.value.includes(id); }
  save(): void {
    if (this.busy() || !this.canManage() || this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue();
    const start = this.toIso(value.start_at);
    if (!start) { this.formError.set('Enter a valid date and time for the Event timezone.'); return; }
    this.busy.set(true); this.formError.set(null);
    const item = this.editing();
    const request = item
      ? this.events.updateAgendaItem(this.event().id, item.id, { expected_revision: item.revision, title: value.title.trim(), description: value.description, start_at: start, event_speaker_ids: value.event_speaker_ids })
      : this.events.createAgendaItem(this.event().id, { title: value.title.trim(), description: value.description, start_at: start, event_speaker_ids: value.event_speaker_ids, expected_agenda_revision: this.agenda()?.revision ?? null });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { this.agenda.set(response.agenda); this.busy.set(false); this.drawerOpen.set(false); this.toast.success(item ? 'Agenda item updated' : 'Agenda item added'); }, error: error => { this.busy.set(false); this.formError.set(this.errorText(error)); } });
  }
  requestDelete(item: AgendaItem): void { if (this.canManage()) this.deleteItem.set(item); }
  delete(): void { const item = this.deleteItem(); const agenda = this.agenda(); if (!item || !agenda?.revision || this.deleteBusy()) return; this.deleteBusy.set(true); this.events.removeAgendaItem(this.event().id, item.id, { expected_revision: item.revision, expected_agenda_revision: agenda.revision, expected_agenda_publication_status: agenda.publication_status, expected_agenda_item_count: agenda.items.length, confirm_deletion: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.agenda.set(value); this.deleteItem.set(null); this.deleteBusy.set(false); this.toast.success('Agenda item removed'); }, error: error => { this.deleteBusy.set(false); this.deleteItem.set(null); this.handleConflict(error); } }); }
  publish(): void { const agenda = this.agenda(); if (!this.canManage() || !agenda?.revision || !agenda.items.length || this.publishBusy()) return; this.publishBusy.set(true); const call = agenda.publication_status === 'PUBLISHED' ? this.events.unpublishAgenda(this.event().id, agenda.revision) : this.events.publishAgenda(this.event().id, agenda.revision); call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.agenda.set(value); this.publishBusy.set(false); this.toast.success(value.publication_status === 'PUBLISHED' ? 'Agenda published' : 'Agenda unpublished'); }, error: error => { this.publishBusy.set(false); this.handleConflict(error); } }); }
  private handleConflict(error: HttpErrorResponse): void { const parsed = parseApiValidationError(error); this.toast.error(error.status === 409 ? 'Agenda changed' : 'Agenda action failed', error.status === 409 ? 'The agenda changed elsewhere. Refreshing the latest programme.' : parsed.summary ?? undefined); if (error.status === 409) this.load(); }
  private errorText(error: HttpErrorResponse): string { return error.status === 409 ? 'The agenda changed elsewhere. Refresh and review your edits before trying again.' : parseApiValidationError(error).summary ?? parseApiValidationError(error).message; }
  itemTime(item: AgendaItem): string { return new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: this.event().timezone }).format(new Date(item.start_at)); }
  itemDateLabel(item: AgendaItem): string { return new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: this.event().timezone }).format(new Date(item.start_at)); }
  startsNewDate(items: AgendaItem[], index: number): boolean { return index === 0 || this.dateKey(items[index - 1]) !== this.dateKey(items[index]); }
  private dateKey(item: AgendaItem): string { return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: this.event().timezone }).format(new Date(item.start_at)); }
  private localInput(value: string): string { const date = new Date(value); const pad = (n: number) => String(n).padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`; }
  private toIso(value: string): string | null { const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date.toISOString(); }
}
