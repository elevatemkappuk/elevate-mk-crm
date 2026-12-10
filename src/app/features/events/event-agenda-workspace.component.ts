import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { EventsService } from '../../core/events/events.service';
import { AgendaItem, AgendaItemUpdate, EventAgenda, EventRecord } from '../../core/events/events.types';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { ParentSpeakerAssignment } from '../../core/speakers/speaker.types';
import { SPEAKER_ROLE_LABELS } from '../speakers/speaker-assignment-workspace.component';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { applyApiValidationErrors, clearApiValidationError, focusFirstInvalidControl, parseApiValidationError } from '../../core/http/api-validation';
import { eventLocalDateRange, formatAgendaStartBoundary, formatEventLocalDate, formatEventScheduleRange, localInputToZonedIso, zonedDateKey, zonedIsoToLocalInput } from '../../core/events/event-schedule-format';
import { ConfirmationDialogComponent, ConfirmationMessageParts } from '../../shared/ui/confirmation-dialog.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { CrmSectionCardComponent } from '../../shared/ui/crm-section-card.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';

interface AgendaDayGroup { date: string; items: AgendaItem[]; }

@Component({
  selector: 'app-event-agenda-workspace', standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ConfirmationDialogComponent, CrmDrawerComponent, CrmSectionCardComponent, StateMessageComponent, StatusBadgeComponent, FieldErrorComponent],
  templateUrl: './event-agenda-workspace.component.html', styleUrl: './event-agenda-workspace.component.css',
})
export class EventAgendaWorkspaceComponent {
  readonly event = input.required<EventRecord>();
  readonly canEdit = input(false);
  private readonly events = inject(EventsService); private readonly speakers = inject(SpeakerService); private readonly access = inject(StaffAccessService); private readonly toast = inject(ToastService); private readonly fb = inject(FormBuilder); private readonly destroyRef = inject(DestroyRef);
  readonly agenda = signal<EventAgenda | null>(null); readonly assignments = signal<ParentSpeakerAssignment[]>([]); readonly assignmentsError = signal<string | null>(null); readonly state = signal<'loading' | 'ready' | 'error'>('loading'); readonly error = signal<string | null>(null); readonly drawerOpen = signal(false); readonly editing = signal<AgendaItem | null>(null); readonly busy = signal(false); readonly deleteItem = signal<AgendaItem | null>(null); readonly deleteBusy = signal(false); readonly publishBusy = signal(false); readonly formError = signal<string | null>(null); readonly conflictError = signal<string | null>(null);
  readonly form = this.fb.nonNullable.group({ title: ['', [Validators.required, Validators.maxLength(255)]], description: ['', Validators.maxLength(4000)], event_day: ['', Validators.required], start_time: ['', [Validators.required, Validators.pattern(/^\d{2}:\d{2}$/)]], event_speaker_ids: this.fb.nonNullable.control<number[]>([]) });
  private requestVersion = 0;
  constructor() {
    effect(() => { const item = this.event(); const readable = this.access.hasCapability('EVENTS_READ'); if (item?.id && readable) this.load(); if (!readable) { this.requestVersion += 1; this.agenda.set(null); this.assignments.set([]); this.assignmentsError.set(null); this.form.reset(); this.editing.set(null); this.drawerOpen.set(false); this.deleteItem.set(null); this.busy.set(false); } });
    for (const name of ['title', 'description', 'event_day', 'start_time', 'event_speaker_ids']) {
      const control = this.form.get(name);
      control?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        clearApiValidationError(control);
        if (name === 'start_time' && control.errors?.['agendaBoundary']) {
          const { agendaBoundary: _agendaBoundary, ...remaining } = control.errors;
          control.setErrors(Object.keys(remaining).length ? remaining : null);
        }
        this.formError.set(null);
      });
    }
  }
  canManage(): boolean { return this.canEdit() && this.access.hasCapability('EVENTS_EDIT') && !this.event().is_archived; }
  canSubmit(): boolean {
    if (this.busy() || !this.canManage() || this.form.pending || this.form.invalid || !!this.conflictError() || !this.event().end_at) return false;
    const value = this.form.getRawValue();
    const start = this.toIso(this.localDateTime(value.event_day, value.start_time));
    if (!start || !this.isWithinSchedule(start)) return false;
    const item = this.editing();
    if (!item) return true;
    return value.title.trim() !== item.title || value.description !== item.description || start !== item.start_at
      || JSON.stringify(value.event_speaker_ids) !== JSON.stringify(item.speakers.map(speaker => speaker.event_speaker_id));
  }
  load(): void { const version = ++this.requestVersion; this.state.set('loading'); this.error.set(null); this.events.getAgenda(this.event().id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion || !this.access.hasCapability('EVENTS_READ')) return; this.agenda.set(value); this.state.set('ready'); this.loadAssignments(version); }, error: error => { if (version !== this.requestVersion) return; this.state.set('error'); this.error.set(error.status === 401 || error.status === 403 ? 'You do not have permission to view the agenda.' : 'The agenda could not be loaded.'); } }); }
  private loadAssignments(version: number): void { this.assignmentsError.set(null); this.speakers.listAssignments('event', this.event().id, false).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version === this.requestVersion && this.access.hasCapability('EVENTS_READ')) this.assignments.set(value.filter(item => item.active)); }, error: error => { if (version !== this.requestVersion) return; this.assignments.set([]); this.assignmentsError.set(error.status === 401 || error.status === 403 ? 'You do not have permission to view Event Speakers.' : 'Event Speakers could not be loaded.'); } }); }
  openCreate(): void { if (!this.canManage() || !this.event().end_at) return; const [eventDay, startTime] = this.localInput(this.event().start_at).split('T'); this.editing.set(null); this.form.reset({ title: '', description: '', event_day: eventDay, start_time: startTime, event_speaker_ids: [] }); this.formError.set(null); this.conflictError.set(null); this.drawerOpen.set(true); }
  openEdit(item: AgendaItem): void { if (!this.canManage()) return; const [eventDay, startTime] = this.localInput(item.start_at).split('T'); this.editing.set(item); this.form.reset({ title: item.title, description: item.description, event_day: eventDay, start_time: startTime, event_speaker_ids: item.speakers.map(speaker => speaker.event_speaker_id) }); this.formError.set(null); this.conflictError.set(null); this.drawerOpen.set(true); }
  closeDrawer(): void { if (!this.busy()) this.drawerOpen.set(false); }
  toggleSpeaker(id: number, checked: boolean): void { const ids = this.form.controls.event_speaker_ids.value; this.form.controls.event_speaker_ids.setValue(checked ? [...new Set([...ids, id])] : ids.filter(value => value !== id)); }
  isSpeakerSelected(id: number): boolean { return this.form.controls.event_speaker_ids.value.includes(id); }
  selectedSpeakerCount(): number { return this.form.controls.event_speaker_ids.value.length; }
  speakerRoleLabel(role: string): string { return SPEAKER_ROLE_LABELS.find(item => item.value === role)?.label ?? role.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, value => value.toUpperCase()); }
  speakerInitials(displayName: string): string { return displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  agendaGroups(items: AgendaItem[]): AgendaDayGroup[] { const groups: AgendaDayGroup[] = []; for (const item of items) { const date = this.dateKey(item); const existing = groups.find(group => group.date === date); if (existing) existing.items.push(item); else groups.push({ date, items: [item] }); } return groups; }
  agendaGroupLabel(date: string): string { return formatEventLocalDate(date); }
  eventScheduleLabel(): string { return formatEventScheduleRange(this.event().start_at, this.event().end_at, this.event().timezone); }
  eventDays(): string[] { const end = this.event().end_at; return end ? eventLocalDateRange(this.event().start_at, end, this.event().timezone) : []; }
  eventSpansMultipleDays(): boolean { return this.eventDays().length > 1; }
  eventDayLabel(day: string): string { return `Day ${this.eventDays().indexOf(day) + 1} — ${formatEventLocalDate(day)}`; }
  selectedDayBoundaryLabel(): string { const day = this.form.controls.event_day.value; const startDay = zonedDateKey(this.event().start_at, this.event().timezone); const end = this.event().end_at; if (!day || !end) return ''; const endDay = zonedDateKey(end, this.event().timezone); const start = day === startDay ? this.localTime(this.event().start_at) : '00:00'; const finish = day === endDay ? this.localTime(end) : '23:59'; return `Permitted time: ${start}–${finish} (${this.event().timezone})`; }
  private localTime(value: string): string { return this.localInput(value).split('T')[1]; }
  private localDateTime(day: string, time: string): string { return day && time ? `${day}T${time}` : ''; }
  fieldHasError(name: string): boolean { const control = this.form.get(name); return !!control?.touched && !!control.invalid; }
  fieldMessage(name: string): string | null {
    const errors = this.form.get(name)?.errors;
    if (!errors) return null;
    if (errors['api']) return String(errors['api']);
    if (errors['agendaBoundary']) return String(errors['agendaBoundary']);
    if (errors['required']) return 'This field is required.';
    if (errors['maxlength']) return `Enter no more than ${errors['maxlength'].requiredLength} characters.`;
    return 'Review this field.';
  }
  private agendaBoundaryMessage(): string | null { const event = this.event(); const day = this.form.controls.event_day.value; const days = this.eventDays(); const index = days.indexOf(day); if (!event.end_at || index < 0) return formatAgendaStartBoundary(event.start_at, event.end_at, event.timezone); const start = index === 0 ? event.start_at : this.toIso(`${day}T00:00`); const end = index === days.length - 1 ? event.end_at : this.toIso(`${days[index + 1]}T00:00`); return start && end ? formatAgendaStartBoundary(start, end, event.timezone) : null; }
  private isWithinSchedule(value: string): boolean { const event = this.event(); const timestamp = new Date(value).getTime(); const start = new Date(event.start_at).getTime(); const end = event.end_at ? new Date(event.end_at).getTime() : null; return Number.isFinite(timestamp) && timestamp >= start && end !== null && timestamp < end; }
  save(): void {
    if (this.busy() || !this.canManage()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); focusFirstInvalidControl(this.form); return; }
    const value = this.form.getRawValue();
    const start = this.toIso(this.localDateTime(value.event_day, value.start_time));
    if (!start || !this.isWithinSchedule(start)) { this.form.controls.start_time.setErrors({ ...(this.form.controls.start_time.errors ?? {}), api: start ? this.agendaBoundaryMessage() ?? 'Choose a start time within the Event schedule.' : 'Enter a valid start time for the Event timezone.' }); this.form.controls.start_time.markAsTouched(); focusFirstInvalidControl(this.form); return; }
    const eventEndAt = this.event().end_at;
    const eventEnd = eventEndAt ? new Date(eventEndAt).getTime() : null;
    if (eventEnd === null) { this.formError.set('An Event end time is required before an agenda item can be added.'); return; }
    this.busy.set(true); this.formError.set(null);
    const item = this.editing();
    const update: AgendaItemUpdate = { expected_revision: item?.revision ?? 0 };
    if (item && value.title.trim() !== item.title) update.title = value.title.trim();
    if (item && value.description !== item.description) update.description = value.description;
    if (item && start !== item.start_at) update.start_at = start;
    if (item && JSON.stringify(value.event_speaker_ids) !== JSON.stringify(item.speakers.map(speaker => speaker.event_speaker_id))) update.event_speaker_ids = value.event_speaker_ids;
    if (item && Object.keys(update).length === 1) { this.form.markAsPristine(); this.drawerOpen.set(false); return; }
    const request = item
      ? this.events.updateAgendaItem(this.event().id, item.id, update)
      : this.events.createAgendaItem(this.event().id, { title: value.title.trim(), description: value.description, start_at: start, event_speaker_ids: value.event_speaker_ids, expected_agenda_revision: this.agenda()?.revision ?? null });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { this.busy.set(false); if (!this.access.hasCapability('EVENTS_READ')) { this.agenda.set(null); this.assignments.set([]); return; } this.agenda.set(response.agenda); this.drawerOpen.set(false); this.toast.success(item ? 'Agenda item updated' : 'Agenda item added'); }, error: error => {
      this.busy.set(false);
      const parsed = parseApiValidationError(error);
      if (error.status === 409) { this.conflictError.set('The agenda changed elsewhere. The latest programme has been refreshed. Review this draft and reopen the item before saving again.'); this.load(); return; }
      const unmapped = applyApiValidationErrors(this.form, parsed, { start_at: 'start_time' });
      if (parsed.fields['start_at'] && this.agendaBoundaryMessage()) this.form.controls.start_time.setErrors({ ...(this.form.controls.start_time.errors ?? {}), api: this.agendaBoundaryMessage() });
      this.formError.set(unmapped.length ? unmapped.join(' ') : parsed.summary ?? (Object.keys(parsed.fields).length ? null : parsed.message));
    } });
  }
  requestDelete(item: AgendaItem): void { if (this.canManage()) this.deleteItem.set(item); }
  deleteConfirmation(item: AgendaItem): ConfirmationMessageParts {
    const agenda = this.agenda();
    const consequence = ' This removes the item from the programme.' + (agenda?.publication_status === 'PUBLISHED' && agenda.items.length === 1
      ? ' The final published agenda item will also return the agenda to Draft. The Event publication state will remain unchanged.'
      : '');
    return { before: 'Are you sure you want to remove ', emphasis: item.title, after: ' from this agenda?\n\n' + consequence.trim() };
  }
  delete(): void { const item = this.deleteItem(); const agenda = this.agenda(); if (!item || !agenda?.revision || this.deleteBusy()) return; this.deleteBusy.set(true); this.events.removeAgendaItem(this.event().id, item.id, { expected_revision: item.revision, expected_agenda_revision: agenda.revision, expected_agenda_publication_status: agenda.publication_status, expected_agenda_item_count: agenda.items.length, confirm_deletion: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.agenda.set(value); this.deleteItem.set(null); this.deleteBusy.set(false); this.toast.success('Agenda item removed'); }, error: error => { this.deleteBusy.set(false); this.deleteItem.set(null); this.handleConflict(error); } }); }
  publish(): void { const agenda = this.agenda(); if (!this.canManage() || !agenda?.revision || !agenda.items.length || this.publishBusy()) return; this.publishBusy.set(true); const call = agenda.publication_status === 'PUBLISHED' ? this.events.unpublishAgenda(this.event().id, agenda.revision) : this.events.publishAgenda(this.event().id, agenda.revision); call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.agenda.set(value); this.publishBusy.set(false); this.toast.success(value.publication_status === 'PUBLISHED' ? 'Agenda published' : 'Agenda unpublished'); }, error: error => { this.publishBusy.set(false); this.handleConflict(error); } }); }
  private handleConflict(error: HttpErrorResponse): void { const parsed = parseApiValidationError(error); this.toast.error(error.status === 409 ? 'Agenda changed' : 'Agenda action failed', error.status === 409 ? 'The agenda changed elsewhere. Refreshing the latest programme.' : parsed.summary ?? undefined); if (error.status === 409) this.load(); }
  itemTime(item: AgendaItem): string { return new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: this.event().timezone }).format(new Date(item.start_at)); }
  itemDateLabel(item: AgendaItem): string { return new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: this.event().timezone }).format(new Date(item.start_at)); }
  private dateKey(item: AgendaItem): string { return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: this.event().timezone }).format(new Date(item.start_at)); }
  private localInput(value: string): string { return zonedIsoToLocalInput(value, this.event().timezone); }
  private toIso(value: string): string | null { return localInputToZonedIso(value, this.event().timezone); }
}
