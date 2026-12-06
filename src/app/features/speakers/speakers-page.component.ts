import { CommonModule } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { PeopleService } from '../../core/people/people.service';
import { Industry, SkillSummary } from '../../core/people/people.types';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { DEFAULT_SPEAKER_DIRECTORY_QUERY, parseSpeakerDirectoryQuery, serializeSpeakerDirectoryQuery } from '../../core/speakers/speaker-directory-query';
import { PaginatedSpeakers, Speaker, SpeakerDirectoryQuery } from '../../core/speakers/speaker.types';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { SpeakerWriteDrawerComponent } from './speaker-write-drawer.component';

@Component({ selector: 'app-speakers-page', standalone: true, imports: [CommonModule, FormsModule, StateMessageComponent, StatusBadgeComponent, SpeakerWriteDrawerComponent], templateUrl: './speakers-page.component.html', styleUrl: './speakers-page.component.css' })
export class SpeakersPageComponent {
  readonly access = inject(StaffAccessService); private readonly service = inject(SpeakerService); private readonly people = inject(PeopleService); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly destroyRef = inject(DestroyRef);
  readonly query = signal<SpeakerDirectoryQuery>(DEFAULT_SPEAKER_DIRECTORY_QUERY); readonly response = signal<PaginatedSpeakers | null>(null); readonly industries = signal<Industry[]>([]); readonly skills = signal<SkillSummary[]>([]); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly addOpen = signal(false); readonly photoFailures = signal<Record<number, number>>({}); private requestVersion = 0; private accessRecoveryPending = false; private readonly searchChanges = new Subject<string>();
  readonly canRead = () => this.access.hasCapability('EVENTS_READ'); readonly canCreate = () => this.access.hasCapability('EVENTS_CREATE');
  constructor() { this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => { const value = parseSpeakerDirectoryQuery(params); this.query.set(value); this.load(value); }); this.searchChanges.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef)).subscribe(q => this.update({ q })); this.people.getIndustries().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.industries.set(values) }); this.people.getSkills().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.skills.set(values) }); effect(() => { const ready = this.access.status() === 'ready'; if (!ready || !this.canRead()) { this.accessRecoveryPending = true; this.requestVersion++; this.response.set(null); this.addOpen.set(false); this.loading.set(false); this.error.set(ready ? 'You do not have permission to view speakers.' : null); return; } if (this.accessRecoveryPending) { this.accessRecoveryPending = false; untracked(() => this.load(this.query())); } }); }
  load(query = this.query()): void { if (!this.canRead()) return; const version = ++this.requestVersion; this.loading.set(true); this.error.set(null); this.service.list(query).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.response.set(value); this.loading.set(false); }, error: () => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.error.set('Speakers could not be loaded right now.'); this.loading.set(false); } }); }
  search(value: string): void { this.searchChanges.next(value.trim()); }
  update(patch: Partial<SpeakerDirectoryQuery>): void { const next = { ...this.query(), ...patch, page: 1 }; void this.router.navigate([], { relativeTo: this.route, queryParams: serializeSpeakerDirectoryQuery(next), replaceUrl: true }); }
  go(page: number): void { if (page < 1 || page > this.pageCount()) return; this.update({ page }); }
  pageCount(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.query().page_size)); }
  countLabel(): string { const count = this.response()?.count ?? 0; return `${count} speaker${count === 1 ? '' : 's'}`; }
  statusLabel(speaker: Speaker): string { return speaker.is_archived ? 'Archived' : 'Active'; }
  statusTone(speaker: Speaker): StatusBadgeTone { return speaker.is_archived ? 'neutral' : 'success'; }
  initials(speaker: Speaker): string { return `${speaker.first_name[0] ?? ''}${speaker.last_name[0] ?? ''}`.toUpperCase(); }
  expertiseLabel(speaker: Speaker): string { return speaker.areas_of_expertise.length ? speaker.areas_of_expertise.slice(0, 3).map(item => item.name).join(', ') : 'No expertise listed'; }
  pageSize(value: string): void { this.update({ page_size: Number(value) as 25 | 50 | 100 }); }
  photoUrl(speaker: Speaker): string { const retry = this.photoFailures()[speaker.id] ?? 0; return speaker.photograph ? this.service.photoPreviewUrl(speaker.id, retry) : ''; }
  markPhotoFailed(speaker: Speaker): void { this.photoFailures.update(values => ({ ...values, [speaker.id]: (values[speaker.id] ?? 0) + 1 })); }
  retryPhoto(speaker: Speaker): void { this.photoFailures.update(values => ({ ...values, [speaker.id]: (values[speaker.id] ?? 0) + 1 })); }
  speakerCreated(speaker: Speaker): void { this.addOpen.set(false); this.load(this.query()); this.openSpeaker(speaker.id); }
  openSpeaker(id: number): void { void this.router.navigate(['/speakers', id], { queryParams: serializeSpeakerDirectoryQuery(this.query()) }); }
  openSpeakerFromEvent(event: Event): void { const row = (event.target as HTMLElement).closest('tr'); const index = row ? Array.from(row.parentElement?.children ?? []).indexOf(row) : -1; const item = index >= 0 ? this.response()?.results[index] : null; if (item) this.openSpeaker(item.id); }
}
