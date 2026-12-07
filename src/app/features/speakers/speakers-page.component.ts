import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventRecord, EventSeries } from '../../core/events/events.types';
import { PeopleService } from '../../core/people/people.service';
import { Industry, SkillSummary } from '../../core/people/people.types';
import { SpeakerService } from '../../core/speakers/speaker.service';
import { DEFAULT_SPEAKER_DIRECTORY_QUERY, parseSpeakerDirectoryQuery, serializeSpeakerDirectoryQuery } from '../../core/speakers/speaker-directory-query';
import { PaginatedSpeakers, Speaker, SpeakerDirectoryQuery } from '../../core/speakers/speaker.types';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { CrmClickableRowDirective } from '../../shared/ui/crm-clickable-row.directive';
import { SpeakerWriteDrawerComponent } from './speaker-write-drawer.component';

@Component({ selector: 'app-speakers-page', standalone: true, imports: [CommonModule, FormsModule, StateMessageComponent, StatusBadgeComponent, SpeakerWriteDrawerComponent, CrmDrawerComponent, CrmClickableRowDirective], templateUrl: './speakers-page.component.html', styleUrl: './speakers-page.component.css' })
export class SpeakersPageComponent {
  readonly access = inject(StaffAccessService); private readonly service = inject(SpeakerService); private readonly people = inject(PeopleService); private readonly events = inject(EventsService); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly destroyRef = inject(DestroyRef);
  readonly query = signal<SpeakerDirectoryQuery>(DEFAULT_SPEAKER_DIRECTORY_QUERY); readonly response = signal<PaginatedSpeakers | null>(null); readonly industries = signal<Industry[]>([]); readonly skills = signal<SkillSummary[]>([]); readonly eventsOptions = signal<EventRecord[]>([]); readonly seriesOptions = signal<EventSeries[]>([]); readonly advancedFiltersOpen = signal(false); readonly selectorLoading = signal(false); readonly eventSearch = signal(''); readonly seriesSearch = signal(''); readonly loading = signal(true); readonly error = signal<string | null>(null); readonly addOpen = signal(false); readonly photoFailures = signal<Record<number, number>>({}); private requestVersion = 0; private selectorRequestVersion = 0; private accessRecoveryPending = false; private selectorsLoaded = false; private readonly searchChanges = new Subject<string>();
  readonly filteredEvents = computed(() => { const term = this.eventSearch().trim().toLowerCase(); return this.eventsOptions().filter(item => !term || item.name.toLowerCase().includes(term)); });
  readonly filteredSeries = computed(() => { const term = this.seriesSearch().trim().toLowerCase(); return this.seriesOptions().filter(item => !term || item.title.toLowerCase().includes(term)); });
  readonly canRead = () => this.access.hasCapability('EVENTS_READ'); readonly canCreate = () => this.canRead() && this.access.hasCapability('EVENTS_CREATE');
  readonly serializeSpeakerDirectoryQuery = serializeSpeakerDirectoryQuery;
  constructor() { this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => { const value = parseSpeakerDirectoryQuery(params); this.query.set(value); this.load(value); this.restoreSelectedLabels(value); }); this.searchChanges.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef)).subscribe(q => this.update({ q })); this.people.getIndustries().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.industries.set(values) }); this.people.getSkills().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: values => this.skills.set(values) }); effect(() => { const ready = this.access.status() === 'ready'; if (!ready || !this.canRead()) { this.accessRecoveryPending = true; this.requestVersion++; this.selectorRequestVersion++; this.response.set(null); this.eventsOptions.set([]); this.seriesOptions.set([]); this.selectorsLoaded = false; this.addOpen.set(false); this.advancedFiltersOpen.set(false); this.loading.set(false); this.error.set(ready ? 'You do not have permission to view speakers.' : null); return; } if (this.accessRecoveryPending) { this.accessRecoveryPending = false; untracked(() => this.load(this.query())); } }); }
  load(query = this.query()): void { if (!this.canRead()) return; const version = ++this.requestVersion; this.loading.set(true); this.error.set(null); this.service.list(query).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.response.set(value); this.loading.set(false); }, error: () => { if (version !== this.requestVersion || !this.canRead() || this.access.status() !== 'ready') return; this.error.set('Speakers could not be loaded right now.'); this.loading.set(false); } }); }
  search(value: string): void { this.searchChanges.next(value.trim()); }
  update(patch: Partial<SpeakerDirectoryQuery>): void { const next = { ...this.query(), ...patch, page: 1 }; void this.router.navigate([], { relativeTo: this.route, queryParams: serializeSpeakerDirectoryQuery(next), replaceUrl: true }); }
  clearFilters(): void { this.eventSearch.set(''); this.seriesSearch.set(''); this.advancedFiltersOpen.set(false); void this.router.navigate([], { relativeTo: this.route, queryParams: serializeSpeakerDirectoryQuery(DEFAULT_SPEAKER_DIRECTORY_QUERY), replaceUrl: true }); }
  hasActiveFilters(): boolean { const current = this.query(); return current.q !== '' || current.lifecycle !== 'active' || current.privacy !== 'all' || current.industry !== '' || current.skill !== '' || current.event !== '' || current.event_series !== '' || current.ordering !== 'name' || current.page !== 1 || current.page_size !== 25; }
  activeAdvancedFilterCount(): number { const current = this.query(); return [current.ordering !== 'name', current.privacy !== 'all', current.skill !== '', current.event !== '', current.event_series !== ''].filter(Boolean).length; }
  openAdvancedFilters(): void { this.loadSelectors(); this.advancedFiltersOpen.set(true); }
  private loadSelectors(): void { if (this.selectorsLoaded || !this.canRead()) return; this.selectorsLoaded = true; const version = ++this.selectorRequestVersion; this.selectorLoading.set(true); this.events.list({ q: '', status: '', publication_status: '', format: '', visibility: '', category: null, series: null, from_date: '', to_date: '', ordering: 'name', page: 1, page_size: 100 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version === this.selectorRequestVersion && this.canRead()) this.eventsOptions.set(Array.isArray(value) ? value : value.results); }, error: () => { if (version === this.selectorRequestVersion) this.eventsOptions.set([]); } }); this.events.listSeries({ page: 1, page_size: 100 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: value => { if (version === this.selectorRequestVersion && this.canRead()) this.seriesOptions.set(Array.isArray(value) ? value : value.results); this.selectorLoading.set(false); }, error: () => { if (version === this.selectorRequestVersion) { this.seriesOptions.set([]); this.selectorLoading.set(false); } } }); }
  private restoreSelectedLabels(value: SpeakerDirectoryQuery): void { if (!this.canRead()) return; if (value.event !== '' && !this.eventsOptions().some(item => item.id === value.event)) this.events.get(value.event).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: item => { if (this.canRead()) this.eventsOptions.update(values => values.some(existing => existing.id === item.id) ? values : [item, ...values]); } }); if (value.event_series !== '' && !this.seriesOptions().some(item => item.id === value.event_series)) this.events.getSeries(value.event_series).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: item => { if (this.canRead()) this.seriesOptions.update(values => values.some(existing => existing.id === item.id) ? values : [item, ...values]); } }); }
  eventLabel(): string { return this.eventsOptions().find(item => item.id === this.query().event)?.name ?? (this.query().event === '' ? 'All events' : 'Selected Event'); }
  seriesLabel(): string { return this.seriesOptions().find(item => item.id === this.query().event_series)?.title ?? (this.query().event_series === '' ? 'All Event Series' : 'Selected Event Series'); }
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
  directoryQueryParams(): ReturnType<typeof serializeSpeakerDirectoryQuery> { return serializeSpeakerDirectoryQuery(this.query()); }
  openSpeakerFromEvent(event: Event): void { const row = (event.target as HTMLElement).closest('tr'); const index = row ? Array.from(row.parentElement?.children ?? []).indexOf(row) : -1; const item = index >= 0 ? this.response()?.results[index] : null; if (item) this.openSpeaker(item.id); }
}
