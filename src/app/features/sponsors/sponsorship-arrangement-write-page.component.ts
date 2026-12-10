import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { applyApiValidationErrors, clearApiValidationErrors, parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { ArrangementScope, Sponsor, SponsorshipArrangement } from '../../core/sponsors/sponsors.types';
import { EventsService } from '../../core/events/events.service';
import { EventRecord, EventSeries } from '../../core/events/events.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { CrmDatePickerComponent } from '../../shared/ui/crm-date-picker.component';
import { CrmCurrencyInputComponent } from '../../shared/ui/crm-currency-input.component';
import { ToastService } from '../../shared/ui/toast.service';
import { arrangementReturnQueryParams, ArrangementReturnContext, readArrangementCreationContext } from './arrangement-navigation-context';

@Component({
  selector: 'app-sponsorship-arrangement-write-page',
  imports: [CommonModule, ReactiveFormsModule, CrmDrawerComponent, CrmDatePickerComponent, CrmCurrencyInputComponent],
  templateUrl: './sponsorship-arrangement-write-page.component.html',
  styleUrl: './sponsorship-arrangement-write-page.component.css',
})
export class SponsorshipArrangementWritePageComponent {
  private readonly service = inject(SponsorsService);
  private readonly access = inject(StaffAccessService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private accessEpoch = 0;
  readonly id = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly returnContext: ArrangementReturnContext | null = readArrangementCreationContext(this.route.snapshot.queryParamMap);
  readonly editing = this.id !== null;
  readonly loading = signal(this.editing);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly item = signal<SponsorshipArrangement | null>(null);
  readonly sponsors = signal<Sponsor[]>([]);
  readonly events = signal<EventRecord[]>([]);
  readonly series = signal<EventSeries[]>([]);
  readonly sponsorSearch = signal('');
  readonly eventSearch = signal('');
  readonly seriesSearch = signal('');
  readonly sponsorOpen = signal(false);
  readonly eventOpen = signal(false);
  readonly seriesOpen = signal(false);
  readonly selectorLoading = signal({ sponsor: false, event: false, series: false });
  readonly selectorError = signal({ sponsor: false, event: false, series: false });
  readonly selectorHasMore = signal({ sponsor: false, event: false, series: false });
  private readonly selectorPages = { sponsor: 0, event: 0, series: 0 };
  private readonly selectorRequests = { sponsor: 0, event: 0, series: 0 };
  private readonly search$ = new Subject<{ kind: 'sponsor' | 'event' | 'series'; value: string }>();
  readonly form = this.fb.nonNullable.group({
    sponsor_id: [0, [Validators.required, Validators.min(1)]], scope: ['ORGANIZATION_WIDE' as ArrangementScope, Validators.required],
    event_id: [''], event_series_id: [''], contribution_type: ['NON_FINANCIAL' as 'FINANCIAL' | 'NON_FINANCIAL' | 'MIXED'],
    agreement_summary: [''], agreement_date: [''], agreed_amount: [''], received_amount: ['0'], payment_due_date: [''], start_date: [''], end_date: [''], open_ended: [false],
  }, { validators: (control: AbstractControl): ValidationErrors | null => {
    const start = control.get('start_date')?.value as string;
    const end = control.get('end_date')?.value as string;
    return start && end && end < start ? { dateOrder: true } : null;
  } });

  constructor(private readonly eventsService: EventsService) {
    effect(() => {
      const status = this.access.status();
      const allowed = status === 'ready' && this.access.hasCapability('EVENTS_READ') && this.canManage();
      if (status !== 'idle' && status !== 'loading' && !allowed) {
        this.accessEpoch += 1;
        this.clearProtectedState();
      }
    });
    this.search$.pipe(debounceTime(250), distinctUntilChanged((a, b) => a.kind === b.kind && a.value === b.value), takeUntilDestroyed(this.destroyRef)).subscribe(({ kind, value }) => {
      if (kind === 'sponsor') this.loadSponsors(value); else if (kind === 'event') this.loadEvents(value); else this.loadSeries(value);
    });
    if (this.id !== null) this.load(); else {
      const params = this.route.snapshot.queryParamMap;
      const sponsorId = Number(params.get('sponsor_id')) || 0;
      const eventId = Number(params.get('event_id')) || 0;
      const seriesId = Number(params.get('event_series_id')) || 0;
      if (sponsorId) this.form.patchValue({ sponsor_id: sponsorId });
      if (eventId) this.form.patchValue({ scope: 'EVENT', event_id: String(eventId) });
      if (seriesId) this.form.patchValue({ scope: 'EVENT_SERIES', event_series_id: String(seriesId) });
      this.loadSponsors('');
      if (eventId) this.loadEvents('');
      if (seriesId) this.loadSeries('');
    }
  }

  loadSponsors(q: string, page = 1, append = false): void {
    const request = ++this.selectorRequests.sponsor;
    const epoch = this.accessEpoch;
    this.selectorPages.sponsor = page;
    this.setSelectorState('sponsor', true, false);
    this.service.list({ q, sponsor_type: '', classification: '', lifecycle: 'active', ordering: 'name', page, page_size: 25 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { if (request !== this.selectorRequests.sponsor || epoch !== this.accessEpoch || !this.canAccess()) return; this.sponsors.update(items => append ? [...items, ...value.results] : value.results); this.selectorHasMore.update(state => ({ ...state, sponsor: !!value.next })); this.setSelectorState('sponsor', false, false); },
      error: () => { if (request !== this.selectorRequests.sponsor) return; this.setSelectorState('sponsor', false, true); },
    });
  }
  loadEvents(q: string, page = 1, append = false): void {
    const request = ++this.selectorRequests.event;
    const epoch = this.accessEpoch;
    this.selectorPages.event = page;
    this.setSelectorState('event', true, false);
    this.eventsService.list({ q, status: '', publication_status: '', format: '', visibility: '', category: null, series: null, from_date: '', to_date: '', ordering: 'start_at', page, page_size: 25 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { if (request !== this.selectorRequests.event || epoch !== this.accessEpoch || !this.canAccess()) return; this.events.update(items => append ? [...items, ...value.results] : value.results); this.selectorHasMore.update(state => ({ ...state, event: !!value.next })); this.setSelectorState('event', false, false); },
      error: () => { if (request !== this.selectorRequests.event) return; this.setSelectorState('event', false, true); },
    });
  }
  loadSeries(_q: string, page = 1, append = false): void {
    const request = ++this.selectorRequests.series;
    const epoch = this.accessEpoch;
    this.selectorPages.series = page;
    this.setSelectorState('series', true, false);
    this.eventsService.listSeries({ page, page_size: 25 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { if (request !== this.selectorRequests.series || epoch !== this.accessEpoch || !this.canAccess()) return; const results = Array.isArray(value) ? value : value.results; this.series.update(items => append ? [...items, ...results] : results); this.selectorHasMore.update(state => ({ ...state, series: !Array.isArray(value) && !!value.next })); this.setSelectorState('series', false, false); },
      error: () => { if (request !== this.selectorRequests.series) return; this.setSelectorState('series', false, true); },
    });
  }
  openSelector(kind: 'sponsor' | 'event' | 'series'): void {
    if (kind === 'sponsor') this.sponsorOpen.set(true);
    if (kind === 'event') this.eventOpen.set(true);
    if (kind === 'series') this.seriesOpen.set(true);
    // Opening a selector always loads the eligible first page, even when the
    // selected label is already displayed in the control.
    this.search$.next({ kind, value: '' });
  }
  closeSelector(kind: 'sponsor' | 'event' | 'series'): void { if (kind === 'sponsor') this.sponsorOpen.set(false); if (kind === 'event') this.eventOpen.set(false); if (kind === 'series') this.seriesOpen.set(false); }
  search(kind: 'sponsor' | 'event' | 'series', value: string): void { if (kind === 'sponsor') { this.sponsorSearch.set(value); this.form.patchValue({ sponsor_id: 0 }); this.sponsorOpen.set(true); } if (kind === 'event') { this.eventSearch.set(value); this.form.patchValue({ event_id: '' }); this.eventOpen.set(true); } if (kind === 'series') { this.seriesSearch.set(value); this.form.patchValue({ event_series_id: '' }); this.seriesOpen.set(true); } this.search$.next({ kind, value }); }
  selectSponsor(value: Sponsor): void { this.form.patchValue({ sponsor_id: value.id }); this.sponsorSearch.set(value.display_name); this.sponsorOpen.set(false); }
  selectEvent(value: EventRecord): void { this.form.patchValue({ event_id: String(value.id) }); this.eventSearch.set(value.name); this.eventOpen.set(false); }
  selectSeries(value: EventSeries): void { this.form.patchValue({ event_series_id: String(value.id) }); this.seriesSearch.set(value.title); this.seriesOpen.set(false); }
  clearSelector(kind: 'sponsor' | 'event' | 'series'): void { if (kind === 'sponsor') { this.form.patchValue({ sponsor_id: 0 }); this.sponsorSearch.set(''); this.openSelector(kind); } if (kind === 'event') { this.form.patchValue({ event_id: '' }); this.eventSearch.set(''); this.openSelector(kind); } if (kind === 'series') { this.form.patchValue({ event_series_id: '' }); this.seriesSearch.set(''); this.openSelector(kind); } }
  setScope(scope: ArrangementScope): void { this.form.patchValue({ scope, event_id: '', event_series_id: '' }); this.eventSearch.set(''); this.seriesSearch.set(''); this.eventOpen.set(false); this.seriesOpen.set(false); }
  toggleOpenEnded(open: boolean): void { this.form.patchValue({ open_ended: open, end_date: open ? '' : this.form.controls.end_date.value }); if (open) this.form.controls.end_date.disable(); else this.form.controls.end_date.enable(); this.form.updateValueAndValidity(); }
  retrySelector(kind: 'sponsor' | 'event' | 'series'): void { this.setSelectorState(kind, false, false); this.search$.next({ kind, value: '' }); }
  selectorIsLoading(kind: 'sponsor' | 'event' | 'series'): boolean { return this.selectorLoading()[kind]; }
  selectorHasError(kind: 'sponsor' | 'event' | 'series'): boolean { return this.selectorError()[kind]; }
  selectorHasNext(kind: 'sponsor' | 'event' | 'series'): boolean { return this.selectorHasMore()[kind]; }
  loadMore(kind: 'sponsor' | 'event' | 'series'): void {
    const page = this.selectorPages[kind] + 1;
    if (kind === 'sponsor') this.loadSponsors(this.sponsorSearch(), page, true);
    if (kind === 'event') this.loadEvents(this.eventSearch(), page, true);
    if (kind === 'series') this.loadSeries(this.seriesSearch(), page, true);
  }
  selectorIsOpen(kind: 'sponsor' | 'event' | 'series'): boolean { return kind === 'sponsor' ? this.sponsorOpen() : kind === 'event' ? this.eventOpen() : this.seriesOpen(); }
  sameId(value: string, id: number): boolean { return value === String(id); }
  private setSelectorState(kind: 'sponsor' | 'event' | 'series', loading: boolean, error: boolean): void {
    this.selectorLoading.update(state => ({ ...state, [kind]: loading }));
    this.selectorError.update(state => ({ ...state, [kind]: error }));
  }
  backLink(): string[] {
    const context = this.returnContext;
    if (context?.kind === 'event-sponsorships') return ['/events', String(context.eventId)];
    if (context?.kind === 'event-series-sponsorships') return ['/event-series', String(context.seriesId)];
    if (context?.kind === 'sponsor') return ['/sponsors', String(context.sponsorId)];
    return ['/sponsorship-arrangements'];
  }
  backQueryParams(): Record<string, unknown> {
    const context = this.returnContext;
    if (context?.kind === 'event-sponsorships') return { tab: 'sponsorships', ...(context.parentSeriesId ? { return_context: 'event-series-occurrences', return_series_id: context.parentSeriesId } : {}) };
    if (context?.kind === 'event-series-sponsorships') return { tab: 'sponsorships' };
    if (context?.kind === 'sponsor') return { tab: 'arrangements' };
    return {};
  }
  returnQueryParams(): Record<string, unknown> { return arrangementReturnQueryParams(this.returnContext); }
  close(): void { void this.router.navigate(this.backLink(), { queryParams: this.backQueryParams() }); }

  load(): void {
    if (!this.id) return;
    const epoch = this.accessEpoch;
    this.service.arrangement(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: item => { if (epoch !== this.accessEpoch || !this.canAccess()) return; this.item.set(item); this.loading.set(false); this.sponsorSearch.set(item.sponsor?.display_name ?? ''); this.eventSearch.set(item.target.type === 'EVENT' ? item.target.name ?? '' : ''); this.seriesSearch.set(item.target.type === 'EVENT_SERIES' ? item.target.name ?? '' : ''); this.form.patchValue({ sponsor_id: item.sponsor_id, scope: item.scope, event_id: item.target.type === 'EVENT' ? String(item.target.id ?? '') : '', event_series_id: item.target.type === 'EVENT_SERIES' ? String(item.target.id ?? '') : '', contribution_type: item.contribution_type, agreement_summary: item.agreement_summary, agreement_date: item.agreement_date ?? '', agreed_amount: item.agreed_amount ?? '', received_amount: item.received_amount ?? '0', payment_due_date: item.payment_due_date ?? '', start_date: item.start_date ?? '', end_date: item.end_date ?? '', open_ended: !item.end_date }); this.toggleOpenEnded(!item.end_date); this.form.markAsPristine(); this.loadSponsors(''); if (item.scope === 'EVENT') this.loadEvents(''); if (item.scope === 'EVENT_SERIES') this.loadSeries(''); },
      error: () => { this.loading.set(false); this.error.set('The agreement could not be loaded.'); },
    });
  }

  submit(): void {
    clearApiValidationErrors(this.form);
    const value = this.form.getRawValue();
    if (!this.access.hasCapability('EVENTS_READ') || !this.canManage() || this.saving()) { this.form.markAllAsTouched(); return; }
    if (this.form.invalid) { this.form.markAllAsTouched(); this.error.set('Please correct the highlighted fields before creating the draft.'); return; }
    if ((value.scope === 'EVENT' && !value.event_id) || (value.scope === 'EVENT_SERIES' && !value.event_series_id)) { this.error.set(value.scope === 'EVENT' ? 'Select an Event.' : 'Select an Event Series.'); return; }
    const payload = this.payload(); const epoch = this.accessEpoch; this.saving.set(true); this.error.set(null);
    const request = this.editing && this.id !== null ? this.service.updateArrangement(this.id, { ...payload, expected_revision: this.item()?.revision }) : this.service.createArrangement(payload);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: item => { if (epoch !== this.accessEpoch || !this.canAccess()) { this.saving.set(false); return; } this.saving.set(false); this.toast.success(this.editing ? 'Agreement updated' : 'Agreement created'); void this.router.navigate(['/sponsorship-arrangements', item.id], { queryParams: this.returnQueryParams() }); },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const parsed = parseApiValidationError(error);
        const unmapped = applyApiValidationErrors(this.form, parsed);
        const message = parsed.summary ?? (Object.keys(parsed.fields).length ? 'Please correct the highlighted fields.' : 'The agreement could not be saved. Try again.');
        this.error.set(unmapped.length ? `${message} ${unmapped.join(' ')}` : message);
        this.toast.error('Agreement not saved', message);
      },
    });
  }

  canManage(): boolean { return !!this.auth.currentUser()?.staff_roles.some(role => role === 'CRM_ADMIN' || role === 'CRM_MANAGER'); }
  private canAccess(): boolean { return this.access.hasCapability('EVENTS_READ') && this.canManage(); }
  private clearProtectedState(): void {
    this.item.set(null); this.sponsors.set([]); this.events.set([]); this.series.set([]);
    this.sponsorSearch.set(''); this.eventSearch.set(''); this.seriesSearch.set('');
    this.sponsorOpen.set(false); this.eventOpen.set(false); this.seriesOpen.set(false);
    this.selectorLoading.set({ sponsor: false, event: false, series: false });
    this.form.reset({ sponsor_id: 0, scope: 'ORGANIZATION_WIDE', event_id: '', event_series_id: '', contribution_type: 'NON_FINANCIAL', agreement_summary: '', agreement_date: '', agreed_amount: '', received_amount: '0', payment_due_date: '', start_date: '', end_date: '', open_ended: false });
    this.form.markAsPristine(); this.loading.set(false); this.saving.set(false);
  }
  fieldError(name: string): string | null { const errors = this.form.get(name)?.errors; return (errors?.['api'] as string | undefined) ?? (errors?.['currency'] as string | undefined) ?? null; }
  isScope(scope: ArrangementScope): boolean { return this.form.controls.scope.value === scope; }
  private payload(): Record<string, unknown> {
    const value = this.form.getRawValue(); const payload: Record<string, unknown> = {
      scope: value.scope, contribution_type: value.contribution_type, agreement_summary: value.agreement_summary,
      agreement_date: value.agreement_date || null, agreed_amount: value.agreed_amount || null, received_amount: value.received_amount || '0',
      payment_due_date: value.payment_due_date || null, start_date: value.start_date || null, end_date: value.open_ended ? null : (value.end_date || null),
    };
    if (!this.editing) payload['sponsor_id'] = value['sponsor_id'];
    if (value.scope === 'EVENT') payload['event_id'] = Number(value['event_id']);
    if (value.scope === 'EVENT_SERIES') payload['event_series_id'] = Number(value['event_series_id']);
    return payload;
  }
}
