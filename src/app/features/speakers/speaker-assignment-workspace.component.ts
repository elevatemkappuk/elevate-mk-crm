import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, Subject, switchMap, of } from 'rxjs';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { ParentSpeakerAssignment, Speaker, SpeakerRole } from '../../core/speakers/speaker.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { SpeakerWriteDrawerComponent } from './speaker-write-drawer.component';

@Component({ selector: 'app-speaker-assignment-workspace', standalone: true, imports: [CommonModule, FormsModule, RouterLink, ConfirmationDialogComponent, StateMessageComponent, SpeakerWriteDrawerComponent], templateUrl: './speaker-assignment-workspace.component.html', styleUrl: './speaker-assignment-workspace.component.css' })
export class SpeakerAssignmentWorkspaceComponent implements OnChanges {
  @Input({ required: true }) parentType!: 'event' | 'event-series';
  @Input({ required: true }) parentId!: number;
  @Input() parentActive = true;
  private readonly service = inject(SpeakerService); private readonly access = inject(StaffAccessService); private readonly destroyRef = inject(DestroyRef);
  readonly roles: Array<{ value: SpeakerRole; label: string }> = [{ value: 'KEYNOTE', label: 'Keynote' }, { value: 'HOST', label: 'Host' }, { value: 'MC', label: 'MC' }, { value: 'GUEST', label: 'Guest' }, { value: 'SPEAKER', label: 'Speaker' }, { value: 'MODERATOR', label: 'Moderator' }, { value: 'PANELLIST', label: 'Panellist' }, { value: 'WORKSHOP_LEADER', label: 'Workshop leader' }, { value: 'FACILITATOR', label: 'Facilitator' }, { value: 'INTERVIEWER', label: 'Interviewer' }, { value: 'INTERVIEWEE', label: 'Interviewee' }];
  readonly assignments = signal<ParentSpeakerAssignment[]>([]); readonly candidates = signal<Speaker[]>([]); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly search = signal(''); readonly selectedId = signal<number | null>(null); readonly role = signal<SpeakerRole>('SPEAKER'); readonly busy = signal(false); readonly drawerOpen = signal(false); readonly confirm = signal<ParentSpeakerAssignment | null>(null); readonly reinstate = signal<ParentSpeakerAssignment | null>(null); readonly photoRetries = signal<Record<number, number>>({});
  private readonly search$ = new Subject<string>();
  constructor() { this.search$.pipe(debounceTime(250), distinctUntilChanged(), switchMap(q => q.trim() ? this.service.list({ q: q.trim(), lifecycle: 'active', privacy: 'unrestricted', industry: '', skill: '', event: '', event_series: '', ordering: 'name', page: 1, page_size: 25 }) : of({ results: [] } as any)), takeUntilDestroyed(this.destroyRef)).subscribe(value => this.candidates.set(value.results)); }
  ngOnChanges(changes: SimpleChanges): void { if (changes['parentId'] || changes['parentType']) this.load(); }
  canManage(): boolean { return this.parentActive && this.access.hasCapability(this.parentType === 'event' ? 'EVENTS_EDIT' : 'EVENTS_SERIES_MANAGE'); }
  canCreate(): boolean { return this.canManage() && this.access.hasCapability('EVENTS_CREATE'); }
  active(): ParentSpeakerAssignment[] { return this.assignments().filter(item => item.active); }
  removed(): ParentSpeakerAssignment[] { return this.assignments().filter(item => !item.active); }
  setSearch(value: string): void { this.search.set(value); this.selectedId.set(null); this.search$.next(value); }
  select(speaker: Speaker): void { this.selectedId.set(speaker.id); }
  alreadyAssigned(id: number): boolean { return this.active().some(item => item.speaker.id === id); }
  removedAssignment(id: number): ParentSpeakerAssignment | undefined { return this.removed().find(item => item.speaker.id === id); }
  assign(): void { const id = this.selectedId(); if (!id || this.busy() || !this.canManage() || this.removedAssignment(id)) return; this.busy.set(true); this.service.assign(this.parentType, this.parentId, { speaker_id: id, primary_role: this.role() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.search.set(''); this.candidates.set([]); this.selectedId.set(null); this.load(); }, error: error => { this.busy.set(false); this.error.set(error?.status === 409 ? 'This Speaker is already assigned or has a stale assignment. Refresh and try again.' : 'Speaker could not be assigned.'); } }); }
  openInline(): void { if (this.canCreate()) this.drawerOpen.set(true); }
  closeInline(): void { this.drawerOpen.set(false); }
  changeRole(item: ParentSpeakerAssignment, value: string): void { const role = value as SpeakerRole; if (role === item.primary_role || this.busy() || !this.canManage()) return; this.busy.set(true); this.service.updateAssignment(this.parentType, this.parentId, item.id, role, item.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.load(); }, error: () => { this.busy.set(false); this.error.set('The assignment changed elsewhere. Refreshing the latest assignments.'); this.load(); } }); }
  requestRemove(item: ParentSpeakerAssignment): void { if (this.canManage()) this.confirm.set(item); }
  remove(): void { const item = this.confirm(); if (!item) return; this.busy.set(true); this.service.removeAssignment(this.parentType, this.parentId, item.id, item.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.confirm.set(null); this.load(); }, error: () => { this.busy.set(false); this.confirm.set(null); this.error.set('The assignment changed elsewhere. Refreshing the latest assignments.'); this.load(); } }); }
  reinstateAssignment(item: ParentSpeakerAssignment): void { if (this.canManage()) this.reinstate.set(item); }
  restore(): void { const item = this.reinstate(); if (!item) return; this.busy.set(true); this.service.reinstateAssignment(this.parentType, this.parentId, item.id, item.revision).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: () => { this.busy.set(false); this.reinstate.set(null); this.load(); }, error: () => { this.busy.set(false); this.reinstate.set(null); this.error.set('The assignment could not be reinstated. Refresh and try again.'); this.load(); } }); }
  retryPhoto(speaker: Speaker): void { this.photoRetries.update(value => ({ ...value, [speaker.id]: (value[speaker.id] ?? 0) + 1 })); }
  photoUrl(speaker: Speaker): string { return this.service.photoPreviewUrl(speaker.id, this.photoRetries()[speaker.id] ?? 0); }
  label(role: string): string { return this.roles.find(item => item.value === role)?.label ?? role; }
  load(): void { if (!this.parentId || !this.access.hasCapability('EVENTS_READ')) { this.assignments.set([]); this.loading.set(false); return; } this.loading.set(true); this.service.listAssignments(this.parentType, this.parentId, true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { this.assignments.set(value); this.loading.set(false); this.error.set(null); }, error: () => { this.loading.set(false); this.error.set('Speaker assignments could not be loaded.'); } }); }
}
