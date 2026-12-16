import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { parseApiValidationError } from '../../core/http/api-validation';
import { EventAttendeeDiscoveryConfig, EventParticipantsResponse, EventParticipationRecord, EventRecord, EventRegistrationConfig, RegistrationEligibilityImpactPreview } from '../../core/events/events.types';
import { EventsService } from '../../core/events/events.service';
import { PeopleService } from '../../core/people/people.service';
import { PersonDirectoryItem, PersonListItem } from '../../core/people/people.types';
import { StaffAccessService } from '../../core/auth/staff-access.service';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { eventParticipationSourceLabel } from '../../shared/ui/event-participation-presentation';
import { ToastService } from '../../shared/ui/toast.service';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AddPersonDrawerComponent } from '../people/add-person-drawer.component';
import { TicketHistoryComponent } from '../../shared/ui/ticket-history.component';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { CrmDatePickerComponent } from '../../shared/ui/crm-date-picker.component';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';
import { ConfirmationContextItem, ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { EligibilityImpactReviewDialogComponent } from './eligibility-impact-review-dialog.component';
import { AttendanceRestrictionsPanelComponent } from '../people/attendance-restrictions-panel.component';

type ParticipationDialogAction = 'cancel' | 'override-cancel' | 'reconfirm' | 'replace-ticket' | 'rejoin';
type OverrideDialogField = 'registration_open_at' | 'registration_close_at' | 'cancellation_deadline' | 'is_paused';
const DEFAULT_PARTICIPANT_PAGE_SIZE = 25;

@Component({
  selector: 'app-event-participants-section',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StateMessageComponent, StatusBadgeComponent, TicketHistoryComponent, CrmDrawerComponent, CrmDatePickerComponent, FieldErrorComponent, AddPersonDrawerComponent, ConfirmationDialogComponent, EligibilityImpactReviewDialogComponent, AttendanceRestrictionsPanelComponent],
  templateUrl: './event-participants-section.component.html',
  styleUrl: './event-participants-section.component.css',
})
export class EventParticipantsSectionComponent {
  readonly activityChanged = output<void>();
  readonly eventId = input<number | null>(null);
  readonly event = input<EventRecord | null>(null);
  private readonly route = inject(ActivatedRoute);
  readonly resolvedEventId = computed(() => this.eventId() ?? Number(this.route.snapshot.paramMap.get('id')));
  readonly active = signal(this.route.snapshot.queryParamMap.get('tab') === 'participants');
  private readonly service = inject(EventsService);
  private readonly people = inject(PeopleService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  readonly access = inject(StaffAccessService);
  readonly participantSearchPlaceholder = computed(() => this.access.hasCapability('PERSON_CONTACT_READ') ? 'Participant name or email' : 'Participant name');
  readonly participantSearchGuidance = computed(() => this.access.hasCapability('PERSON_CONTACT_READ') ? 'Search People by name or email to select a participant.' : 'Search People by name to select a participant.');
  readonly participantSearchEmptyMessage = computed(() => this.access.hasCapability('PERSON_CONTACT_READ') ? 'Try another name or email address, or create a new Contact.' : 'Try another name, or create a new Contact.');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly response = signal<EventParticipantsResponse | null>(null);
  readonly query = signal('');
  readonly lifecycleFilter = signal('');
  readonly sourceFilter = signal('');
  readonly ticketFilter = signal('');
  readonly page = signal(1);
  readonly pageSize = signal(DEFAULT_PARTICIPANT_PAGE_SIZE);
  readonly pageSizes = [10, 25, 50];
  readonly busyId = signal<number | null>(null);
  readonly config = signal<EventRegistrationConfig | null>(null);
  readonly configLoading = signal(true);
  readonly registrationConfigStale = signal(false);
  readonly configSaving = signal(false);
  readonly configError = signal<string | null>(null);
  readonly attendeeDiscoveryConfig = signal<EventAttendeeDiscoveryConfig | null>(null);
  readonly attendeeDiscoveryLoading = signal(false);
  readonly attendeeDiscoverySaving = signal(false);
  readonly attendeeDiscoveryError = signal<string | null>(null);
  readonly attendeeDiscoveryStale = signal(false);
  readonly attendeeDiscoveryDraft = signal<boolean | null>(null);
  readonly attendeeDiscoveryDirty = computed(() => {
    const current = this.attendeeDiscoveryConfig();
    const draft = this.attendeeDiscoveryDraft();
    return current !== null && draft !== null && current.is_enabled !== draft;
  });
  readonly participationSettingsDirty = computed(() => this.settingsDraftDirty() || this.attendeeDiscoveryDirty());
  readonly personQuery = signal('');
  readonly personResults = signal<PersonDirectoryItem[]>([]);
  readonly personSearchLoading = signal(false);
  readonly personSearchError = signal<string | null>(null);
  private readonly personSearchCompletedState = signal(false);
  readonly personSearchCompleted = computed(() => this.personSearchCompletedState() && this.personQuery().trim().length >= 2 && !this.selectedPerson());
  readonly selectedPerson = signal<PersonDirectoryItem | null>(null);
  readonly addJustification = signal('');
  readonly addJustificationControl = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(4000)] });
  readonly addError = signal<string | null>(null);
  readonly addBusy = signal(false);
  readonly overrideSaving = signal(false);
  readonly overrideError = signal<string | null>(null);
  readonly addDrawerOpen = signal(false);
  readonly contactDrawerOpen = signal(false);
  readonly settingsDrawerOpen = signal(false);
  readonly ticketHistoryItem = signal<EventParticipationRecord | null>(null);
  readonly openingDate = new FormControl('', { nonNullable: true });
  readonly closingDate = new FormControl('', { nonNullable: true });
  readonly cancellationDate = new FormControl('', { nonNullable: true });
  readonly openingTimeControl = new FormControl('', { nonNullable: true });
  readonly closingTimeControl = new FormControl('', { nonNullable: true });
  readonly cancellationTimeControl = new FormControl('', { nonNullable: true });
  readonly capacityControl = new FormControl<number | null>(null);
  readonly openingTime = signal('');
  readonly closingTime = signal('');
  readonly cancellationTime = signal('');
  readonly capacityMode = signal<'UNLIMITED' | 'LIMITED'>('UNLIMITED');
  readonly capacityValue = signal<number | null>(null);
  readonly occupiedCapacity = computed(() => this.response()?.summary.occupied_capacity ?? null);
  readonly minimumPermittedCapacity = computed(() => Math.max(1, this.occupiedCapacity() ?? 0));
  readonly capacityValidationMessage = computed(() => {
    const capacity = this.capacityValue();
    const occupied = this.occupiedCapacity();
    if (this.capacityMode() !== 'LIMITED' || capacity === null || occupied === null || capacity >= occupied) return null;
    const placeLabel = occupied === 1 ? 'place' : 'places';
    return `Capacity cannot be lower than the ${occupied} currently occupied ${placeLabel}.`;
  });
  readonly eligibilityDraft = signal<Record<string, boolean>>({});
  readonly pausedDraft = signal(false);
  readonly settingsDraftDirty = signal(false);
  readonly settingsDraftError = signal<string | null>(null);
  readonly eligibilityImpactPreview = signal<RegistrationEligibilityImpactPreview | null>(null);
  readonly eligibilityImpactLoading = signal(false);
  readonly eligibilityImpactStale = signal(false);
  readonly eligibilityImpactConfirming = signal(false);
  readonly eligibilityImpactError = signal<string | null>(null);
  readonly visibleSettingsDraftError = computed(() => {
    const message = this.settingsDraftError();
    if (this.registrationConfigStale()) return null;
    return message?.startsWith('Capacity cannot be lower than') ? null : message;
  });
  readonly visibleConfigError = computed(() => this.registrationConfigStale() ? null : this.configError());
  readonly visibleAttendeeDiscoveryError = computed(() => this.attendeeDiscoveryStale() ? null : this.attendeeDiscoveryError());
  readonly settingsConflictMessage = computed(() => {
    if (this.registrationConfigStale()) return 'Registration settings have changed. Reload the latest settings before continuing.';
    if (this.attendeeDiscoveryStale()) return 'Attendee discovery settings have changed. Reload the latest setting before continuing.';
    return null;
  });
  readonly advancedOverridesOpen = signal(false);
  readonly participationDialog = signal<{ item: EventParticipationRecord; action: ParticipationDialogAction } | null>(null);
  readonly overrideDialog = signal<{ field: OverrideDialogField; currentValue: string | boolean | null } | null>(null);
  readonly dialogReason = signal('');
  readonly dialogDate = signal('');
  readonly dialogTime = signal('');
  readonly dialogBusy = signal(false);
  readonly dialogError = signal<string | null>(null);
  private settingsDraftInitialising = false;
  private lastEventRefreshKey: string | null = null;
  private personSearchRequestId = 0;
  private eligibilityImpactRequestId = 0;
  private pendingEligibilityPolicy: Record<string, boolean> | null = null;
  private pendingEligibilityRevision: number | null = null;
  private pendingEligibilityBasePolicy: Record<string, boolean> | null = null;
  private saveAttendeeDiscoveryAfterRegistration = false;

  constructor() {
    effect(() => {
      const currentEvent = this.event();
      const refreshKey = currentEvent ? this.eventRefreshKey() : null;
      if (currentEvent && this.active() && this.lastEventRefreshKey !== null && refreshKey !== this.lastEventRefreshKey) {
        this.lastEventRefreshKey = refreshKey;
        this.load();
        this.loadConfig();
      }
    });
    effect(() => {
      this.syncCapacityValidationError();
      if (this.capacityValidationMessage()) this.settingsDraftDirty.set(false);
    });
    this.openingDate.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.refreshDateTimePair('opening'); this.markSettingsDraftDirty(); });
    this.closingDate.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.refreshDateTimePair('closing'); this.markSettingsDraftDirty(); });
    this.cancellationDate.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.refreshDateTimePair('cancellation'); this.markSettingsDraftDirty(); });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => { const active = params.get('tab') === 'participants'; this.active.set(active); const returnedPersonId = Number(params.get('person_id')); if (active && returnedPersonId > 0) { this.people.getPerson(returnedPersonId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: person => this.selectedPerson.set(person as unknown as PersonDirectoryItem) }); } if (active && !this.response()) { this.load(); this.loadConfig(); } });
  }
  loadConfig(): void {
    this.configLoading.set(true);
    this.service.getRegistration(this.resolvedEventId()).subscribe({ next: value => { this.config.set(value.config); this.registrationConfigStale.set(false); this.configLoading.set(false); }, error: () => { this.configError.set('Registration settings could not be loaded.'); this.configLoading.set(false); } });
    this.loadAttendeeDiscovery();
  }
  loadAttendeeDiscovery(): void {
    this.attendeeDiscoveryLoading.set(true);
    this.attendeeDiscoveryError.set(null);
    this.service.getAttendeeDiscovery(this.resolvedEventId()).subscribe({
      next: value => { this.attendeeDiscoveryConfig.set(value); this.attendeeDiscoveryDraft.set(value.is_enabled); this.attendeeDiscoveryStale.set(false); this.attendeeDiscoveryLoading.set(false); },
      error: error => { this.attendeeDiscoveryLoading.set(false); this.attendeeDiscoveryError.set(this.attendeeDiscoveryMessage(error)); },
    });
  }
  updateAttendeeDiscovery(closeDrawerOnSuccess = false, afterRegistrationSave = false): void {
    const current = this.attendeeDiscoveryConfig();
    const draft = this.attendeeDiscoveryDraft();
    if (!current || draft === null || !this.attendeeDiscoveryDirty() || this.attendeeDiscoverySaving() || this.attendeeDiscoveryStale() || !this.access.hasCapability('EVENTS_EDIT')) return;
    this.attendeeDiscoverySaving.set(true);
    this.attendeeDiscoveryError.set(null);
    this.service.updateAttendeeDiscovery(this.resolvedEventId(), { is_enabled: draft, revision: current.revision }).subscribe({
      next: value => {
        this.attendeeDiscoveryConfig.set(value);
        this.attendeeDiscoveryDraft.set(value.is_enabled);
        this.attendeeDiscoverySaving.set(false);
        if (closeDrawerOnSuccess) {
          this.settingsDrawerOpen.set(false);
          this.load();
          this.loadConfig();
          this.toast.success(afterRegistrationSave ? 'Participation settings updated successfully.' : 'Attendee discovery settings saved.');
        } else {
          this.toast.success('Attendee discovery settings saved.');
        }
      },
      error: error => {
        this.attendeeDiscoverySaving.set(false);
        if (afterRegistrationSave) this.toast.warning('Registration settings saved', 'Attendee visibility could not be saved. Review the remaining change.');
        if (error instanceof HttpErrorResponse && error.status === 409) { this.attendeeDiscoveryStale.set(true); this.attendeeDiscoveryError.set('Attendee discovery settings changed. Reload the latest setting before saving.'); } else this.attendeeDiscoveryError.set(this.attendeeDiscoveryMessage(error));
      },
    });
  }
  private attendeeDiscoveryMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 403) return 'You do not have permission to manage attendee discovery.';
    if (error instanceof HttpErrorResponse && error.status === 404) return 'Attendee discovery settings are unavailable for this Event.';
    const parsed = parseApiValidationError(error);
    return parsed.summary ?? parsed.message ?? 'Attendee discovery settings could not be loaded.';
  }
  saveConfig(values: Partial<EventRegistrationConfig>, closeDrawerOnSuccess = false): void {
    if (this.registrationConfigStale()) return;
    const current = this.config();
    this.configSaving.set(true); this.configError.set(null);
    this.service.updateRegistration(this.resolvedEventId(), { ...values, expected_revision: current?.revision }).subscribe({ next: value => { const saveDiscovery = this.saveAttendeeDiscoveryAfterRegistration; this.saveAttendeeDiscoveryAfterRegistration = false; this.config.set(value.config); this.configSaving.set(false); this.settingsDraftDirty.set(false); this.settingsDraftError.set(null); this.loadSettingsDraft(value.config); this.activityChanged.emit(); if (saveDiscovery) { this.updateAttendeeDiscovery(true, true); return; } this.toast.success(closeDrawerOnSuccess ? 'Registration settings updated successfully.' : 'Registration settings saved'); if (closeDrawerOnSuccess) { this.settingsDrawerOpen.set(false); this.load(); this.loadConfig(); } }, error: error => { this.configSaving.set(false); if (this.isEligibilityImpactRequired(error) && current?.revision !== undefined && values.eligibility_policy) { this.requestEligibilityImpactPreview(values.eligibility_policy, current.revision); return; } const parsed = parseApiValidationError(error); if (this.isRegistrationRevisionConflict(error)) { const message = 'Registration settings have changed. Reload the latest settings before continuing.'; this.registrationConfigStale.set(true); this.configError.set(message); this.settingsDraftError.set(message); return; } this.configError.set(null); this.settingsDraftError.set(parsed.summary ?? parsed.message); this.applySettingsApiErrors(parsed.fields); } });
  }
  private isEligibilityImpactRequired(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse) || error.status !== 409 || !error.error || typeof error.error !== 'object') return false;
    const value = (error.error as Record<string, unknown>)['eligibility_impact'];
    return value === 'eligibility_impact_confirmation_required'
      || (Array.isArray(value) && value.includes('eligibility_impact_confirmation_required'));
  }
  private isRegistrationRevisionConflict(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse) || error.status !== 409 || !error.error || typeof error.error !== 'object') return false;
    const body = error.error as Record<string, unknown>;
    if ('eligibility_impact' in body) return false;
    return 'revision' in body || Object.values(body).some(value => (Array.isArray(value) ? value : [value]).some(item => typeof item === 'string' && item.toLowerCase().includes('registration configuration changed')));
  }
  private requestEligibilityImpactPreview(policy: Record<string, boolean>, revision: number, preserveStaleDrawer = false): void {
    if (!this.access.hasCapability('EVENTS_EDIT') || !this.access.hasCapability('EVENTS_PARTICIPATION_READ')) { this.settingsDraftError.set('You do not have permission to review registration eligibility impact.'); return; }
    const eventId = this.resolvedEventId(); const requestId = ++this.eligibilityImpactRequestId; this.pendingEligibilityPolicy = { ...policy }; this.pendingEligibilityRevision = revision; if (!this.pendingEligibilityBasePolicy) this.pendingEligibilityBasePolicy = { ...(this.config()?.eligibility_policy ?? {}) }; if (!preserveStaleDrawer) this.eligibilityImpactPreview.set(null); this.eligibilityImpactError.set(null); this.eligibilityImpactLoading.set(true);
    this.service.previewRegistrationEligibilityImpact(eventId, { expected_revision: revision, eligibility_policy: policy }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: preview => { if (requestId !== this.eligibilityImpactRequestId || eventId !== this.resolvedEventId() || preview.event_id !== eventId) return; this.eligibilityImpactPreview.set(preview); this.eligibilityImpactStale.set(false); this.eligibilityImpactLoading.set(false); }, error: error => { if (requestId !== this.eligibilityImpactRequestId || eventId !== this.resolvedEventId()) return; const parsed = parseApiValidationError(error); this.eligibilityImpactLoading.set(false); this.eligibilityImpactError.set(parsed.summary ?? parsed.message); this.settingsDraftError.set(parsed.summary ?? parsed.message); } });
  }
  confirmEligibilityImpact(): void {
    const preview = this.eligibilityImpactPreview(); const policy = this.pendingEligibilityPolicy; const revision = this.pendingEligibilityRevision; if (!preview || !policy || revision === null || this.eligibilityImpactConfirming() || !this.access.hasCapability('EVENTS_EDIT') || !this.access.hasCapability('EVENTS_PARTICIPATION_READ')) return;
    const eventId = this.resolvedEventId(); const requestId = this.eligibilityImpactRequestId; this.eligibilityImpactConfirming.set(true); this.eligibilityImpactError.set(null);
    this.service.confirmRegistrationEligibilityImpact(eventId, { expected_revision: revision, eligibility_policy: policy, impact_token: preview.impact_token, confirm: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: result => { if (requestId !== this.eligibilityImpactRequestId || eventId !== this.resolvedEventId() || result.event_id !== eventId) return; const saveDiscovery = this.attendeeDiscoveryDirty(); this.clearEligibilityImpact(); this.eligibilityImpactConfirming.set(false); this.settingsDraftDirty.set(false); this.activityChanged.emit(); if (saveDiscovery) { this.updateAttendeeDiscovery(true, true); return; } this.settingsDrawerOpen.set(false); this.load(); this.loadConfig(); this.toast.success('Registration eligibility updated', `${result.cancelled_count} registration${result.cancelled_count === 1 ? '' : 's'} cancelled and affected ticket notifications queued.`); }, error: error => { if (requestId !== this.eligibilityImpactRequestId || eventId !== this.resolvedEventId()) return; this.eligibilityImpactConfirming.set(false); if (error instanceof HttpErrorResponse && error.status === 409) { const message = this.eligibilityImpactConflictMessage(error); if (this.isRegistrationConfigConflict(error)) this.registrationConfigStale.set(true); this.invalidateEligibilityImpact(message); this.toast.warning(message); } else { const parsed = parseApiValidationError(error); this.eligibilityImpactError.set(parsed.summary ?? parsed.message); } } });
  }
  private eligibilityImpactConflictMessage(error: HttpErrorResponse): string {
    const body = error.error && typeof error.error === 'object' ? error.error as Record<string, unknown> : {};
    const details = Object.values(body).flatMap(value => Array.isArray(value) ? value : [value]).filter((value): value is string => typeof value === 'string').join(' ');
    if ('revision' in body || details.includes('registration configuration changed')) return 'Registration settings have changed. Review the latest settings and try again.';
    if (details.includes('expired')) return 'This impact preview has expired. Review a fresh preview before confirming.';
    if (details.includes('affected registrations changed')) return 'The affected registrations changed. Review a fresh impact preview before confirming.';
    return 'The impact preview is no longer current. Review a fresh impact preview before confirming.';
  }
  private isRegistrationConfigConflict(error: HttpErrorResponse): boolean {
    const body = error.error && typeof error.error === 'object' ? error.error as Record<string, unknown> : {};
    return 'revision' in body || Object.values(body).some(value => (Array.isArray(value) ? value : [value]).some(item => typeof item === 'string' && item.includes('registration configuration changed')));
  }
  refreshEligibilityImpact(): void {
    const policy = this.pendingEligibilityPolicy;
    if (!policy || !this.eligibilityImpactStale() || this.eligibilityImpactLoading() || this.eligibilityImpactConfirming()) return;
    this.refreshEligibilityImpactPreview(policy);
  }
  private refreshEligibilityImpactPreview(policy: Record<string, boolean>): void {
    const eventId = this.resolvedEventId();
    const requestId = ++this.eligibilityImpactRequestId;
    this.eligibilityImpactLoading.set(true);
    this.configLoading.set(true);
    this.service.getRegistration(eventId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        if (requestId !== this.eligibilityImpactRequestId || eventId !== this.resolvedEventId()) return;
        if (!response.config) {
          this.configLoading.set(false);
          this.eligibilityImpactLoading.set(false);
          this.settingsDraftError.set('The latest registration settings are unavailable. Refresh the Event and try again.');
          return;
        }
        this.config.set(response.config);
        this.registrationConfigStale.set(false);
        this.configLoading.set(false);
        if (!this.policiesEqual(response.config.eligibility_policy, this.pendingEligibilityBasePolicy)) {
          this.loadSettingsDraft(response.config);
          this.eligibilityImpactLoading.set(false);
          this.settingsDraftError.set('Registration settings changed while you were reviewing them. The latest settings are loaded; review them before making this edit again.');
          this.eligibilityImpactError.set('The proposed edit conflicts with the latest registration settings. Close this review to continue.');
          return;
        }
        this.requestEligibilityImpactPreview(policy, response.config.revision, true);
      },
      error: error => {
        if (requestId !== this.eligibilityImpactRequestId || eventId !== this.resolvedEventId()) return;
        this.configLoading.set(false);
        const parsed = parseApiValidationError(error);
        this.eligibilityImpactLoading.set(false);
        this.settingsDraftError.set('The latest registration settings could not be loaded. Try Refresh review again.');
        this.eligibilityImpactError.set(parsed.summary ?? parsed.message);
      },
    });
  }
  private invalidateEligibilityImpact(message: string): void {
    const preview = this.eligibilityImpactPreview();
    if (preview) this.eligibilityImpactPreview.set({ ...preview, affected_count: 0, affected: [], impact_token: '' });
    this.eligibilityImpactRequestId++;
    this.pendingEligibilityRevision = null;
    this.eligibilityImpactStale.set(true);
    this.eligibilityImpactError.set(message);
    this.eligibilityImpactLoading.set(false);
  }
  reloadRegistrationSettings(): void {
    if (this.configLoading() || this.configSaving() || this.overrideSaving()) return;
    this.configLoading.set(true);
    this.configError.set(null);
    this.service.getRegistration(this.resolvedEventId()).subscribe({
      next: response => {
        if (!response.config) {
          this.configLoading.set(false);
          this.configError.set('Registration settings are not available for this Event.');
          return;
        }
        this.config.set(response.config);
        this.loadSettingsDraft(response.config);
        this.settingsDraftError.set(null);
        this.registrationConfigStale.set(false);
        this.configLoading.set(false);
      },
      error: () => {
        this.configLoading.set(false);
        this.configError.set('Registration settings could not be reloaded. Try again.');
      },
    });
  }
  reloadParticipationSettings(): void {
    if (this.configLoading() || this.configSaving() || this.attendeeDiscoverySaving() || this.overrideSaving()) return;
    if (this.registrationConfigStale()) this.reloadRegistrationSettings();
    if (this.attendeeDiscoveryStale()) this.loadAttendeeDiscovery();
  }
  private policiesEqual(left: Record<string, boolean> | null | undefined, right: Record<string, boolean> | null | undefined): boolean {
    const keys = [...new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})])];
    return keys.every(key => (left?.[key] ?? false) === (right?.[key] ?? false));
  }
  closeEligibilityImpact(): void { if (!this.eligibilityImpactConfirming()) this.clearEligibilityImpact(); }
  private clearEligibilityImpact(): void { this.eligibilityImpactRequestId++; this.eligibilityImpactPreview.set(null); this.eligibilityImpactLoading.set(false); this.eligibilityImpactConfirming.set(false); this.eligibilityImpactStale.set(false); this.eligibilityImpactError.set(null); this.pendingEligibilityPolicy = null; this.pendingEligibilityRevision = null; this.pendingEligibilityBasePolicy = null; }
  initializeNativeRegistration(): void { if (this.canInitializeNativeRegistration()) this.saveConfig({}); }
  overrideRestriction(field: 'registration_open_at' | 'registration_close_at' | 'cancellation_deadline' | 'is_paused', value: string | boolean | null): void {
    if (!this.canOverride() || this.overrideSaving() || this.dialogBusy()) return;
    this.overrideDialog.set({ field, currentValue: value });
    this.dialogReason.set(''); this.dialogError.set(null);
    if (field === 'is_paused') { this.dialogDate.set(''); this.dialogTime.set(''); }
    else { const current = typeof value === 'string' ? value : ''; const parts = this.settingParts(current || null); this.dialogDate.set(parts.date); this.dialogTime.set(parts.time); }
  }
  searchPeople(value: string): void {
    const requestId = ++this.personSearchRequestId;
    this.personQuery.set(value);
    this.selectedPerson.set(null);
    this.addError.set(null);
    this.personSearchError.set(null);
    this.personSearchCompletedState.set(false);
    if (value.trim().length < 2) {
      this.personResults.set([]);
      this.personSearchLoading.set(false);
      return;
    }
    this.personSearchLoading.set(true);
    this.service.searchRegistrationPeople(this.resolvedEventId(), value).subscribe({
      next: response => {
        if (requestId !== this.personSearchRequestId) return;
        this.personResults.set(response.results);
        this.personSearchCompletedState.set(true);
        this.personSearchLoading.set(false);
      },
      error: () => {
        if (requestId !== this.personSearchRequestId) return;
        this.personResults.set([]);
        this.personSearchCompletedState.set(true);
        this.personSearchLoading.set(false);
        this.personSearchError.set('People could not be searched right now. Please try again.');
      },
    });
  }

  selectPerson(person: PersonDirectoryItem): void { this.selectedPerson.set(person); this.personResults.set([]); this.personSearchCompletedState.set(false); this.personSearchError.set(null); this.addError.set(null); }
  clearSelectedPerson(): void { this.selectedPerson.set(null); this.addJustification.set(''); this.addJustificationControl.reset(''); this.addError.set(null); const query = this.personQuery().trim(); if (query.length >= 2) this.searchPeople(query); else { this.personResults.set([]); this.personSearchCompletedState.set(false); } }
  openAddDrawer(): void {
    this.personSearchRequestId++;
    this.addError.set(null);
    this.personQuery.set('');
    this.personResults.set([]);
    this.personSearchLoading.set(false);
    this.personSearchError.set(null);
    this.personSearchCompletedState.set(false);
    this.selectedPerson.set(null);
    this.addJustification.set('');
    this.addJustificationControl.reset('');
    this.addDrawerOpen.set(true);
  }
  openContactDrawer(): void { if (this.addBusy()) return; this.addError.set(null); this.contactDrawerOpen.set(true); }
  contactCreated(person: PersonListItem): void {
    this.selectPersonForRegistration(person);
    this.toast.success('Contact created', 'Review the eligibility requirements before registering this person.');
  }
  existingPersonSelected(personId: number): void {
    this.people.getPerson(personId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: person => this.selectPersonForRegistration(person),
      error: () => this.addError.set('The existing Person could not be selected right now. Please try again.'),
    });
  }
  private selectPersonForRegistration(person: PersonListItem): void {
    const selected: PersonDirectoryItem = {
      ...person,
      job_title: null,
      relationship: 'CONTACT',
      community_account_status: 'NOT_SET_UP',
    };
    this.selectedPerson.set(selected);
    this.personResults.set([]);
    this.personQuery.set(`${person.first_name} ${person.last_name}`.trim());
    this.contactDrawerOpen.set(false);
    const lookup = person.primary_email || `${person.first_name} ${person.last_name}`.trim();
    this.service.searchRegistrationPeople(this.resolvedEventId(), lookup).subscribe({
      next: response => {
        const refreshed = response.results.find(candidate => candidate.id === person.id);
        if (refreshed) this.selectedPerson.set(refreshed);
      },
    });
  }
  closeAddDrawer(): void { if (!this.addBusy()) this.addDrawerOpen.set(false); }
  openSettingsDrawer(): void { this.configError.set(null); this.settingsDraftError.set(null); this.loadAttendeeDiscovery(); if (this.config()) this.loadSettingsDraft(this.config()!); this.settingsDrawerOpen.set(true); }
  closeSettingsDrawer(): void { this.discardSettingsDraftAndClose(); }
  cancelSettingsDrawer(): void {
    if (this.configSaving() || this.attendeeDiscoverySaving() || this.overrideSaving()) return;
    this.resetSettingsDrafts();
    this.settingsDrawerOpen.set(false);
  }
  private resetSettingsDrafts(): void {
    this.saveAttendeeDiscoveryAfterRegistration = false;
    if (this.config()) this.loadSettingsDraft(this.config()!);
    this.attendeeDiscoveryDraft.set(this.attendeeDiscoveryConfig()?.is_enabled ?? null);
    this.settingsDraftError.set(null);
    this.attendeeDiscoveryError.set(null);
    this.clearEligibilityImpact();
  }
  private discardSettingsDraftAndClose(): void {
    if (this.configSaving() || this.attendeeDiscoverySaving() || this.overrideSaving()) return;
    this.resetSettingsDrafts();
    this.settingsDrawerOpen.set(false);
  }
  setSettingTime(field: 'opening' | 'closing' | 'cancellation', value: string): void { if (this.eventCancelled()) return; this[field + 'Time' as 'openingTime' | 'closingTime' | 'cancellationTime'].set(value); const control = field === 'opening' ? this.openingTimeControl : field === 'closing' ? this.closingTimeControl : this.cancellationTimeControl; control.setValue(value, { emitEvent: false }); this.refreshDateTimePair(field); this.markSettingsDraftDirty(); }
  setCapacityMode(value: 'UNLIMITED' | 'LIMITED'): void { if (this.eventCancelled()) return; this.capacityMode.set(value); this.settingsDraftError.set(null); this.syncCapacityValidationError(); this.markSettingsDraftDirty(); }
  setCapacityValue(value: string): void { if (this.eventCancelled()) return; const next = value.trim() ? Number(value) : null; this.capacityValue.set(next); this.capacityControl.setValue(next, { emitEvent: false }); this.settingsDraftError.set(null); this.clearSettingsFieldError(this.capacityControl); this.syncCapacityValidationError(); this.markSettingsDraftDirty(); }
  hasValidFiniteCapacity(): boolean { const capacity = this.capacityValue(); return capacity !== null && Number.isInteger(capacity) && capacity >= 1 && !this.capacityValidationMessage(); }
  minimumPermittedCapacityLabel(): string { const value = this.minimumPermittedCapacity(); return `${value} ${value === 1 ? 'place' : 'places'}`; }
  capacityPlacesLabel(value: number): string { return `${value} ${value === 1 ? 'place' : 'places'}`; }
  setEligibility(key: string, value: boolean): void { if (this.eventCancelled()) return; this.eligibilityDraft.update(policy => ({ ...policy, [key]: value })); this.markSettingsDraftDirty(); }
  setPaused(value: boolean): void { if (this.eventCancelled()) return; this.pausedDraft.set(value); this.markSettingsDraftDirty(); }
  saveSettings(): void {
    if (this.configSaving() || this.attendeeDiscoverySaving() || this.overrideSaving() || !this.access.hasCapability('EVENTS_EDIT')) return;
    if (!this.settingsDraftDirty() && !this.attendeeDiscoveryDirty()) return;
    if (!this.config() && this.attendeeDiscoveryDirty()) { this.updateAttendeeDiscovery(true); return; }
    if (!this.config() || this.registrationConfigStale() || this.eventCancelled()) return;
    const opening = this.combineSettingDateTime(this.openingDate.value, this.openingTime());
    const closing = this.combineSettingDateTime(this.closingDate.value, this.closingTime());
    const cancellation = this.combineSettingDateTime(this.cancellationDate.value, this.cancellationTime());
    const validation = this.validateSettingsDraft(opening, closing, cancellation);
    if (validation) { this.settingsDraftError.set(validation); return; }
    const current = this.config();
    const registrationChanges: Partial<EventRegistrationConfig> = {};
    const nextCapacity = this.capacityMode() === 'LIMITED' ? this.capacityValue() : null;
    if (nextCapacity !== current?.capacity) registrationChanges.capacity = nextCapacity;
    if (opening !== current?.registration_open_at) registrationChanges.registration_open_at = opening;
    if (closing !== current?.registration_close_at) registrationChanges.registration_close_at = closing;
    if (cancellation !== current?.cancellation_deadline) registrationChanges.cancellation_deadline = cancellation;
    if (this.pausedDraft() !== current?.is_paused) registrationChanges.is_paused = this.pausedDraft();
    if (!this.policiesEqual(this.eligibilityDraft(), current?.eligibility_policy)) registrationChanges.eligibility_policy = this.eligibilityDraft();
    const registrationChanged = Object.keys(registrationChanges).length > 0;
    this.settingsDraftDirty.set(registrationChanged);
    this.saveAttendeeDiscoveryAfterRegistration = this.attendeeDiscoveryDirty();
    if (registrationChanged) this.saveConfig(registrationChanges, true);
    else if (this.attendeeDiscoveryDirty()) this.updateAttendeeDiscovery(true);
    else this.settingsDrawerOpen.set(false);
  }
  validateSettingsDraft(opening: string | null, closing: string | null, cancellation: string | null): string | null {
    this.clearSettingsValidationErrors();
    const combinations: Array<[string, string, string]> = [['opening', this.openingDate.value, this.openingTime()], ['closing', this.closingDate.value, this.closingTime()], ['cancellation', this.cancellationDate.value, this.cancellationTime()]];
    const incomplete = combinations.find(([, date, time]) => (!!date && !time) || (!date && !!time));
    if (incomplete) { const controls = incomplete[0] === 'opening' ? [this.openingDate, this.openingTimeControl] : incomplete[0] === 'closing' ? [this.closingDate, this.closingTimeControl] : [this.cancellationDate, this.cancellationTimeControl]; const message = `Choose both a date and time for the ${incomplete[0]} setting, or clear both fields.`; controls.forEach(control => this.setSettingsFieldError(control, message)); return message; }
    if (this.capacityMode() === 'LIMITED' && (!Number.isInteger(this.capacityValue()) || (this.capacityValue() ?? 0) < 1)) { const message = 'Enter a capacity of at least 1, or choose Unlimited.'; this.setSettingsFieldError(this.capacityControl, message); return message; }
    if (this.capacityValidationMessage()) { this.setSettingsFieldError(this.capacityControl, this.capacityValidationMessage()!); return this.capacityValidationMessage(); }
    if (opening && closing && new Date(closing).getTime() < new Date(opening).getTime()) { const message = 'The closing date and time must be after the opening date and time.'; this.setSettingsFieldError(this.openingDate, message); this.setSettingsFieldError(this.closingDate, message); return message; }
    return null;
  }
  private clearSettingsValidationErrors(): void { [this.openingDate, this.closingDate, this.cancellationDate, this.openingTimeControl, this.closingTimeControl, this.cancellationTimeControl, this.capacityControl].forEach(control => this.clearSettingsFieldError(control)); }
  private syncCapacityValidationError(): void {
    const message = this.capacityValidationMessage();
    if (message) this.setSettingsFieldError(this.capacityControl, message);
    else this.clearSettingsFieldError(this.capacityControl);
  }
  private setSettingsFieldError(control: FormControl, message: string): void { control.setErrors({ settings: message }); control.markAsTouched(); }
  private clearSettingsFieldError(control: FormControl): void { if (control.errors?.['settings'] || control.errors?.['api']) control.setErrors(null); }
  private refreshDateTimePair(field: 'opening' | 'closing' | 'cancellation'): void {
    const dateControl = field === 'opening' ? this.openingDate : field === 'closing' ? this.closingDate : this.cancellationDate;
    const timeControl = field === 'opening' ? this.openingTimeControl : field === 'closing' ? this.closingTimeControl : this.cancellationTimeControl;
    const date = dateControl.value;
    const time = field === 'opening' ? this.openingTime() : field === 'closing' ? this.closingTime() : this.cancellationTime();
    this.clearSettingsFieldError(dateControl);
    this.clearSettingsFieldError(timeControl);
    if ((date && !time) || (!date && time)) {
      const label = field === 'opening' ? 'opening' : field === 'closing' ? 'closing' : 'cancellation';
      const message = `Choose both a date and time for the ${label} setting, or clear both fields.`;
      this.setSettingsFieldError(dateControl, message);
      this.setSettingsFieldError(timeControl, message);
    }
  }
  private applySettingsApiErrors(fields: Record<string, string>): void {
    const mappings: Record<string, FormControl[]> = {
      registration_open_at: [this.openingDate, this.openingTimeControl],
      registration_close_at: [this.closingDate, this.closingTimeControl],
      cancellation_deadline: [this.cancellationDate, this.cancellationTimeControl],
      capacity: [this.capacityControl],
    };
    Object.entries(fields).forEach(([field, message]) => (mappings[field] ?? []).forEach(control => this.setSettingsFieldError(control, message)));
  }
  private markSettingsDraftDirty(): void { if (!this.settingsDraftInitialising) this.settingsDraftDirty.set(!this.capacityValidationMessage()); }
  private loadSettingsDraft(settings: EventRegistrationConfig): void {
    this.settingsDraftInitialising = true;
    this.openingDate.setValue(this.settingDatePart(settings.registration_open_at), { emitEvent: false });
    this.closingDate.setValue(this.settingDatePart(settings.registration_close_at), { emitEvent: false });
    this.cancellationDate.setValue(this.settingDatePart(settings.cancellation_deadline), { emitEvent: false });
    this.openingTime.set(this.settingTimePart(settings.registration_open_at));
    this.closingTime.set(this.settingTimePart(settings.registration_close_at));
    this.cancellationTime.set(this.settingTimePart(settings.cancellation_deadline));
    this.openingTimeControl.setValue(this.openingTime(), { emitEvent: false });
    this.closingTimeControl.setValue(this.closingTime(), { emitEvent: false });
    this.cancellationTimeControl.setValue(this.cancellationTime(), { emitEvent: false });
    this.capacityMode.set(settings.capacity === null ? 'UNLIMITED' : 'LIMITED');
    this.capacityValue.set(settings.capacity);
    this.capacityControl.setValue(settings.capacity, { emitEvent: false });
    this.eligibilityDraft.set({ ...settings.eligibility_policy });
    this.pausedDraft.set(settings.is_paused);
    if (this.access.hasCapability('EVENTS_EDIT') && !this.eventCancelled()) { this.openingDate.enable({ emitEvent: false }); this.closingDate.enable({ emitEvent: false }); this.cancellationDate.enable({ emitEvent: false }); this.openingTimeControl.enable({ emitEvent: false }); this.closingTimeControl.enable({ emitEvent: false }); this.cancellationTimeControl.enable({ emitEvent: false }); this.capacityControl.enable({ emitEvent: false }); }
    else { this.openingDate.disable({ emitEvent: false }); this.closingDate.disable({ emitEvent: false }); this.cancellationDate.disable({ emitEvent: false }); this.openingTimeControl.disable({ emitEvent: false }); this.closingTimeControl.disable({ emitEvent: false }); this.cancellationTimeControl.disable({ emitEvent: false }); this.capacityControl.disable({ emitEvent: false }); }
    this.settingsDraftDirty.set(false);
    this.settingsDraftInitialising = false;
  }
  private settingDatePart(value: string | null): string { return this.settingParts(value).date; }
  private settingTimePart(value: string | null): string { return this.settingParts(value).time; }
  private settingParts(value: string | null): { date: string; time: string } {
    if (!value) return { date: '', time: '' };
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: this.event()?.timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(value));
      const get = (type: string) => parts.find(part => part.type === type)?.value || '';
      return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
    } catch { return { date: '', time: '' }; }
  }
  private combineSettingDateTime(date: string, time: string): string | null {
    if (!date && !time) return null;
    if (!date || !time) return null;
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    let candidate = new Date(Date.UTC(year, month - 1, day, hour, minute));
    const timeZone = this.event()?.timezone || 'UTC';
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const parts = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(candidate);
        const get = (type: string) => Number(parts.find(part => part.type === type)?.value || 0);
        const represented = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
        candidate = new Date(candidate.getTime() + Date.UTC(year, month - 1, day, hour, minute) - represented);
      }
      return candidate.toISOString();
    } catch { return null; }
  }
  addParticipant(): void {
    const person = this.selectedPerson(); const justification = this.addJustification().trim();
    const eligibilityReason = person ? this.personEligibilityReason(person) : null;
    this.addJustificationControl.setValue(justification, { emitEvent: false });
    this.addJustificationControl.markAsTouched();
    if (!person || eligibilityReason || this.addJustificationControl.invalid || this.addBusy()) return;
    this.addBusy.set(true); this.addError.set(null);
    this.service.addStaffParticipant(this.resolvedEventId(), { person_id: person.id, justification }).subscribe({ next: () => { this.activityChanged.emit(); this.toast.success('Participant registered'); this.addBusy.set(false); this.selectedPerson.set(null); this.personQuery.set(''); this.addJustification.set(''); this.addJustificationControl.reset(''); this.addDrawerOpen.set(false); this.load(); }, error: error => { const parsed = parseApiValidationError(error, 'We couldn\'t register this participant. Please try again. If the problem continues, contact support.'); const message = parsed.summary ?? parsed.message; this.addError.set(message); this.toast.error('Registration unsuccessful', message); this.addBusy.set(false); } });
  }
  setAddJustification(value: string): void { this.addJustification.set(value); this.addJustificationControl.setValue(value, { emitEvent: false }); if (this.addJustificationControl.touched) this.addJustificationControl.updateValueAndValidity({ emitEvent: false }); }
  personInitials(person: Pick<PersonDirectoryItem, 'first_name' | 'last_name'>): string { return `${person.first_name?.[0] ?? ''}${person.last_name?.[0] ?? ''}`.toUpperCase() || '?'; }
  personEmailLabel(person: PersonDirectoryItem): string { return person.privacy?.contact_restricted ? 'Email details restricted' : person.primary_email || 'No email address'; }
  personClassificationLabel(person: PersonDirectoryItem): string { return person.relationship === 'ACTIVE_MEMBER' ? 'Active Member' : person.relationship === 'FORMER_MEMBER' ? 'Former Member' : 'Contact'; }
  personMembershipLabel(person: PersonDirectoryItem): string { return person.relationship === 'ACTIVE_MEMBER' ? 'Active membership' : person.relationship === 'FORMER_MEMBER' ? 'Membership ended' : 'No active membership'; }
  personAccountLabel(person: PersonDirectoryItem): string {
    return person.community_account_status === 'ACTIVE' ? 'Community access' : person.community_account_status === 'SETUP_PENDING' ? 'Community setup pending' : person.community_account_status === 'ACCESS_UNAVAILABLE' ? 'Community access restricted' : 'No Community access';
  }
  personRegistrationRestrictionLines(person: PersonDirectoryItem): string[] {
    if (person.registration_eligibility?.lifecycle === 'CONFIRMED') return ['Already registered for this Event.'];
    if (person.registration_eligibility?.lifecycle === 'PENDING_RECONFIRMATION') return ['Pending reconfirmation.', 'Manage the existing registration from the Participants list.'];
    const reason = this.personEligibilityReason(person);
    return reason ? [reason] : [];
  }
  personEligibilityReasons(person: PersonDirectoryItem): string[] {
    const policy = this.config()?.eligibility_policy ?? {};
    const reasons: string[] = [];
    if (policy['require_active_membership'] && person.relationship !== 'ACTIVE_MEMBER') reasons.push('Active membership required.');
    if (policy['require_community_access'] && person.community_account_status !== 'ACTIVE') reasons.push('Community access required.');
    if ((policy['require_usable_email'] || (person.relationship === 'CONTACT' && person.community_account_status !== 'ACTIVE')) && !person.primary_email && !person.privacy?.contact_restricted) reasons.push('A usable email address is required.');
    return reasons;
  }
  personEligibilityReason(person: PersonDirectoryItem): string | null {
    if (person.registration_eligibility?.allowed === false) {
      return person.registration_eligibility.message;
    }
    const reasons = this.personEligibilityReasons(person);
    return reasons.length ? `Cannot register: ${reasons.map(reason => reason.charAt(0).toLowerCase() + reason.slice(1, -1)).join(' and ')}.` : null;
  }
  personEligibilityHeading(person: PersonDirectoryItem): string {
    if (person.registration_eligibility?.lifecycle === 'CONFIRMED') return 'Already registered';
    if (person.registration_eligibility?.lifecycle === 'PENDING_RECONFIRMATION') return 'Reconfirmation required';
    return 'Not eligible for registration';
  }
  canSelectPerson(person: PersonDirectoryItem): boolean { return !this.personEligibilityReason(person); }
  rejoin(item: EventParticipationRecord): void { if (this.canRejoin(item)) this.beginParticipationAction(item, 'rejoin'); }
  justifiedAction(item: EventParticipationRecord, action: string): void { if (['cancel', 'override-cancel', 'reconfirm', 'replace-ticket', 'rejoin'].includes(action)) this.beginParticipationAction(item, action as ParticipationDialogAction); }
  beginParticipationAction(item: EventParticipationRecord, action: ParticipationDialogAction): void { if (this.dialogBusy() || this.eventCancelled() || (action === 'cancel' && !this.canCancel(item)) || (action === 'override-cancel' && !this.canCancelOverride(item)) || (action === 'rejoin' && !this.canRejoin(item)) || (action === 'replace-ticket' && (!this.access.hasCapability('EVENTS_TICKET_REPLACE') || !item.ticket?.effective_valid)) || (action === 'reconfirm' && (!this.canManage() || item.registration_lifecycle !== 'PENDING_RECONFIRMATION'))) return; this.participationDialog.set({ item, action }); this.dialogReason.set(''); this.dialogError.set(null); }
  participationDialogContext(): readonly ConfirmationContextItem[] { const dialog = this.participationDialog(); if (!dialog) return []; return [{ label: 'Participant', value: `${dialog.item.person.first_name} ${dialog.item.person.last_name}` }, { label: 'Event', value: this.event()?.name || `Event ${dialog.item.event_id}` }, { label: 'Current status', value: this.lifecycleLabel(dialog.item.registration_lifecycle) }]; }
  participationDialogTitle(): string { const action = this.participationDialog()?.action; return action === 'cancel' ? 'Cancel registration?' : action === 'override-cancel' ? 'Override cancellation deadline?' : action === 'replace-ticket' ? 'Replace ticket?' : action === 'reconfirm' ? 'Reconfirm participation?' : 'Rejoin Event?'; }
  participationDialogMessage(): string { const action = this.participationDialog()?.action; return action === 'cancel' ? "The participant's ticket will no longer be valid, and their reserved place will be released. Their registration history will be retained." : action === 'override-cancel' ? "The cancellation deadline has passed. This explicit administrative override will invalidate the participant's ticket, release their reserved place and be recorded in audit history." : action === 'replace-ticket' ? "The current ticket will no longer be valid, and a new ticket will be issued. The participant's registration and reserved place will remain unchanged." : action === 'reconfirm' ? 'Confirm the participant’s registration for the current Event schedule. Their existing ticket, registration timestamp and reserved place will remain unchanged.' : 'This creates a new native registration and secure ticket for the cancelled participation.'; }
  participationDialogReasonLabel(): string { const action = this.participationDialog()?.action; return action === 'cancel' ? 'Reason for cancellation' : action === 'override-cancel' ? 'Reason for cancellation override' : action === 'replace-ticket' ? 'Reason for replacement' : action === 'reconfirm' ? 'Reason for reconfirmation' : 'Justification'; }
  participationDialogReasonPlaceholder(): string { const action = this.participationDialog()?.action; return action === 'cancel' ? 'Enter the reason for cancelling this registration.' : action === 'override-cancel' ? 'Explain the approved reason for overriding the cancellation deadline.' : action === 'replace-ticket' ? 'Enter the reason for replacing this ticket.' : action === 'reconfirm' ? 'Enter the reason for reconfirming this participation.' : 'Explain why this participation action is required.'; }
  participationDialogCancelLabel(): string { const action = this.participationDialog()?.action; return action === 'cancel' || action === 'override-cancel' ? 'Keep registration' : 'Cancel'; }
  participationDialogConfirmLabel(): string { const action = this.participationDialog()?.action; return action === 'override-cancel' ? 'Override and cancel registration' : action === 'cancel' ? 'Cancel registration' : action === 'replace-ticket' ? 'Replace ticket' : action === 'reconfirm' ? 'Reconfirm participation' : 'Rejoin Event'; }
  participationDialogVariant(): 'primary' | 'destructive-outline' { return ['cancel', 'override-cancel'].includes(this.participationDialog()?.action || '') ? 'destructive-outline' : 'primary'; }
  confirmParticipationDialog(): void {
    const dialog = this.participationDialog(); const reason = this.dialogReason().trim();
    if (!dialog || this.dialogBusy() || !reason) return;
    if (reason.length > 4000) { this.dialogError.set('Keep the justification to 4,000 characters or fewer.'); return; }
    this.dialogBusy.set(true); this.dialogError.set(null);
    const request = dialog.action === 'rejoin' ? this.service.addStaffParticipant(this.resolvedEventId(), { person_id: dialog.item.person.id, justification: reason }) : dialog.action === 'override-cancel' ? this.service.participationAction(dialog.item.id, 'override', { target_lifecycle: 'CANCELLED', justification: reason }) : this.service.participationAction(dialog.item.id, dialog.action, { justification: reason });
    request.subscribe({ next: () => { this.activityChanged.emit(); this.dialogBusy.set(false); this.participationDialog.set(null); this.dialogReason.set(''); this.toast.success(dialog.action === 'cancel' || dialog.action === 'override-cancel' ? 'Participation cancelled' : dialog.action === 'replace-ticket' ? 'Ticket replaced' : dialog.action === 'rejoin' ? 'Participant rejoined' : 'Participation reconfirmed'); this.load(); }, error: error => { const parsed = parseApiValidationError(error); const detail = parsed.summary ?? parsed.message; this.dialogError.set(dialog.action === 'reconfirm' ? `Reconfirmation unsuccessful\n${detail}` : detail); this.dialogBusy.set(false); } });
  }
  cancelParticipationDialog(): void { if (!this.dialogBusy()) { this.participationDialog.set(null); this.dialogReason.set(''); this.dialogError.set(null); } }
  confirmOverrideDialog(): void {
    const dialog = this.overrideDialog(); const reason = this.dialogReason().trim();
    if (!dialog || this.dialogBusy() || !reason) return;
    if (!this.overrideJustificationIsValid()) { this.dialogError.set('A reason must include at least one letter or number.'); return; }
    if (this.overrideValueUnchanged()) { this.dialogError.set('Choose a different value before applying the override.'); return; }
    if (reason.length > 4000) { this.dialogError.set('Keep the justification to 4,000 characters or fewer.'); return; }
    let nextValue: string | boolean | null = dialog.currentValue;
    if (dialog.field !== 'is_paused') { if (!this.dialogDate() || !this.dialogTime()) { this.dialogError.set('Enter both a date and time for the override.'); return; } nextValue = `${this.dialogDate()}T${this.dialogTime()}:00`; }
    this.dialogBusy.set(true); this.overrideSaving.set(true); this.dialogError.set(null);
    this.service.overrideRegistration(this.resolvedEventId(), { [dialog.field]: nextValue, expected_revision: this.config()?.revision, justification: reason }).subscribe({ next: response => { this.config.set(response.config); this.loadSettingsDraft(response.config); this.activityChanged.emit(); this.dialogBusy.set(false); this.overrideSaving.set(false); this.overrideDialog.set(null); this.dialogReason.set(''); this.toast.success('Registration restriction override saved'); }, error: error => { const parsed = parseApiValidationError(error); this.dialogError.set(parsed.summary ?? parsed.message); this.dialogBusy.set(false); this.overrideSaving.set(false); } });
  }
  cancelOverrideDialog(): void { if (!this.dialogBusy()) { this.overrideDialog.set(null); this.dialogReason.set(''); this.dialogError.set(null); } }
  overrideDialogTitle(): string {
    const titles: Record<OverrideDialogField, string> = {
      registration_open_at: 'Override registration opening date?',
      registration_close_at: 'Override registration closing date?',
      cancellation_deadline: 'Override cancellation deadline?',
      is_paused: 'Override registration pause?',
    };
    return titles[this.overrideDialog()?.field ?? 'is_paused'];
  }
  overrideDialogMessage(): string {
    const messages: Record<OverrideDialogField, string> = {
      registration_open_at: 'This changes when registration opens for the Event. The new date and time use the Event timezone and will be recorded in audit history.',
      registration_close_at: 'This changes when registration closes for the Event. The new date and time use the Event timezone and will be recorded in audit history.',
      cancellation_deadline: 'This changes when participants may cancel their registration. The new date and time use the Event timezone and will be recorded in audit history.',
      is_paused: 'This changes whether new registration is paused for the Event and will be recorded in audit history.',
    };
    return messages[this.overrideDialog()?.field ?? 'is_paused'];
  }
  overrideDialogContext(): readonly ConfirmationContextItem[] {
    const dialog = this.overrideDialog();
    return [
      { label: 'Event', value: this.event()?.name || `Event ${this.resolvedEventId()}` },
      { label: 'Current value', value: this.overrideCurrentValue(dialog?.field ?? 'is_paused', dialog?.currentValue ?? null) },
      { label: 'Event timezone', value: this.event()?.timezone || 'UTC' },
    ];
  }
  overrideDialogNeedsDate(): boolean { return !!this.overrideDialog() && this.overrideDialog()!.field !== 'is_paused'; }
  overrideJustificationIsValid(): boolean { return Array.from(this.dialogReason().trim()).some(character => /[\p{L}\p{N}]/u.test(character)); }
  setOverrideReason(value: string): void {
    this.dialogReason.set(value);
    const message = 'A reason must include at least one letter or number.';
    if (value.trim() && !this.overrideJustificationIsValid()) this.dialogError.set(message);
    else if (this.dialogError() === message) this.dialogError.set(null);
  }
  overrideValueUnchanged(): boolean {
    const dialog = this.overrideDialog();
    if (!dialog) return false;
    if (dialog.field === 'is_paused') return dialog.currentValue === (this.config()?.is_paused ?? this.pausedDraft());
    if (typeof dialog.currentValue !== 'string' || !dialog.currentValue || !this.dialogDate() || !this.dialogTime()) return false;
    const current = this.settingParts(dialog.currentValue);
    return current.date === this.dialogDate() && current.time === this.dialogTime();
  }
  private overrideCurrentValue(field: OverrideDialogField, value: string | boolean | null): string {
    if (field === 'is_paused') {
      const current = this.config()?.is_paused ?? value;
      return current === true ? 'Registration paused' : 'Registration open';
    }
    if (typeof value === 'string' && value) return this.formatOverrideDateTime(value);
    return field === 'registration_open_at'
      ? 'Effective default: when the Event is published and otherwise eligible'
      : 'Effective default: when the Event starts';
  }
  private formatOverrideDateTime(value: string): string {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return 'Value unavailable';
    return new Intl.DateTimeFormat('en-GB', { timeZone: this.event()?.timezone || 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(parsed);
  }
  resend(item: EventParticipationRecord): void { this.busyId.set(item.id); this.service.participationAction(item.id, 'resend-ticket').subscribe({ next: () => { this.activityChanged.emit(); this.toast.success('Ticket resend queued'); this.busyId.set(null); }, error: error => { const parsed = parseApiValidationError(error); const message = parsed.fields['notification'] ?? parsed.summary ?? parsed.message; this.toast.error('Ticket resend could not be queued.', message); this.busyId.set(null); } }); }
  load(): void {
    this.lastEventRefreshKey = this.eventRefreshKey();
    this.loading.set(true); this.error.set(null);
    this.service.participants(this.resolvedEventId(), { q: this.query(), page: this.page(), page_size: this.pageSize(), lifecycle: this.lifecycleFilter(), registration_method: this.sourceFilter(), ticket_status: this.ticketFilter() }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => { this.response.set(value); this.loading.set(false); },
      error: () => { this.error.set('Participants could not be loaded.'); this.loading.set(false); },
    });
  }
  private eventRefreshKey(): string { const currentEvent = this.event(); return `${currentEvent?.id ?? this.resolvedEventId()}|${currentEvent?.status ?? ''}|${currentEvent?.publication_status ?? ''}|${currentEvent?.is_archived ?? ''}|${currentEvent?.start_at ?? ''}`; }
  search(value: string): void { this.query.set(value); this.page.set(1); this.load(); }
  updateParticipantFilter(field: 'lifecycleFilter' | 'sourceFilter' | 'ticketFilter', value: string): void { this[field].set(value); this.page.set(1); this.load(); }
  resetParticipantFilters(): void { this.query.set(''); this.lifecycleFilter.set(''); this.sourceFilter.set(''); this.ticketFilter.set(''); this.page.set(1); this.load(); }
  updatePageSize(value: string): void {
    const size = Number(value);
    if (!this.pageSizes.includes(size)) return;
    this.pageSize.set(size);
    this.page.set(1);
    this.load();
  }
  totalPages(): number { return Math.max(1, Math.ceil((this.response()?.count ?? 0) / this.pageSize())); }
  hasHistoricalParticipation(data: EventParticipantsResponse): boolean { return data.results.some(item => !this.isNativeParticipation(item)); }
  participantFilterCount(): number { return [this.query(), this.lifecycleFilter(), this.sourceFilter(), this.ticketFilter()].filter(Boolean).length; }
  hasParticipantFilters(): boolean { return this.participantFilterCount() > 0; }
  previousPage(): void { if (this.page() > 1) { this.page.update(value => value - 1); this.load(); } }
  nextPage(): void { const data = this.response(); if (data?.next) { this.page.update(value => value + 1); this.load(); } }
  canManage(): boolean { return this.access.hasCapability('EVENTS_PARTICIPATION_MANAGE') && !this.eventCancelled(); }
  eventCancelled(): boolean { return this.event()?.status === 'CANCELLED'; }
  settingsReadOnly(): boolean { return this.eventCancelled() || !this.access.hasCapability('EVENTS_EDIT'); }
  registrationSettingsDescription(): string { return this.settingsReadOnly() ? 'View participation settings.' : 'Configure registration and attendee discovery.'; }
  canOverride(): boolean { return this.access.hasCapability('EVENTS_PARTICIPATION_OVERRIDE') && !this.eventCancelled(); }
  nativeRegistrationConfigured(): boolean { return this.config()?.registration_method === 'NATIVE'; }
  nativeRegistrationUnavailableReason(): string {
    if (this.configLoading()) return 'Registration availability is still loading.';
    const settings = this.config();
    const current = this.event();
    if (!current) return 'Event lifecycle is still loading.';
    if (current.is_archived) return 'Native registration is unavailable because this Event is archived.';
    if (current.status !== 'SCHEDULED') return 'Native registration is unavailable because this Event is no longer scheduled.';
    if (new Date(current.start_at).getTime() <= Date.now()) return 'Native registration is unavailable because this Event has already started.';
    if (!settings) return 'Native registration has not been initialized for this Event.';
    if (settings.registration_method !== 'NATIVE') return 'Native registration is unavailable for this Event.';
    if (this.eventFullyBooked()) return 'This event is fully booked.';
    if (settings.is_paused) return 'Native registration is currently paused.';
    if (settings.registration_open_at) {
      if (new Date(settings.registration_open_at).getTime() > Date.now()) return 'Native registration has not opened.';
    } else if (current.publication_status !== 'PUBLISHED') {
      return 'Native registration has not opened.';
    }
    if (settings.registration_close_at && new Date(settings.registration_close_at).getTime() <= Date.now()) return 'Native registration has closed.';
    return '';
  }
  nativeRegistrationAvailable(): boolean { return !this.configLoading() && this.nativeRegistrationUnavailableReason() === ''; }
  registrationStatusLabel(): string {
    if (this.configLoading()) return 'Checking';
    const reason = this.nativeRegistrationUnavailableReason();
    if (reason) {
      if (reason.includes('not opened')) return 'Not open';
      if (reason.includes('closed')) return 'Closed';
      if (reason.includes('paused')) return 'Paused';
      if (reason.includes('fully booked')) return 'Fully booked';
      if (reason.includes('initialized')) return 'Not initialized';
      return 'Unavailable';
    }
    if (this.nativeRegistrationAvailable()) {
      const summary = this.response()?.summary;
      if (this.nativeRegistrationConfigured() && summary?.capacity !== null && summary?.remaining_capacity === 0) return 'Fully booked';
      return 'Open';
    }
    return 'Unavailable';
  }
  registrationStatusTone(): StatusBadgeTone {
    const label = this.registrationStatusLabel();
    if (label === 'Open') return 'success';
    if (label === 'Paused' || label === 'Fully booked') return 'warning';
    return 'neutral';
  }
  registrationStatusHelp(): string {
    if (this.registrationStatusLabel() === 'Fully booked') return 'Registration is full. No remaining places are available.';
    return this.nativeRegistrationUnavailableReason() || 'Native registration is open for new participants.';
  }
  registrationStatusHelpId(): string { return `event-${this.resolvedEventId()}-registration-status-help`; }
  canInitializeNativeRegistration(): boolean {
    const current = this.event();
    return this.access.hasCapability('EVENTS_EDIT') && !this.configLoading() && !this.config()
      && !!current && !current.is_archived && current.status === 'SCHEDULED' && new Date(current.start_at).getTime() > Date.now();
  }
  eventFullyBooked(): boolean {
    const summary = this.response()?.summary;
    return !!summary && summary.capacity !== null && (summary.remaining_capacity ?? 0) <= 0;
  }
  canAddParticipant(): boolean { return this.canManage() && this.nativeRegistrationAvailable() && !this.eventFullyBooked(); }
  remainingPlaces(summary: EventParticipantsResponse['summary']): number | string { if (this.eventCancelled()) return '—'; return summary.capacity === null ? (this.nativeRegistrationConfigured() ? 'Unlimited' : 'Unavailable') : (summary.remaining_capacity ?? 0); }
  cancel(item: EventParticipationRecord): void {
    if (item.action_eligibility?.cancellation?.ordinary_allowed) this.beginParticipationAction(item, 'cancel');
    else return;
  }
  lifecycleLabel(value: string | null): string { return value ? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : 'Historical'; }
  registrationSourceLabel(value: string | null): string { return eventParticipationSourceLabel(value); }
  canViewPersonLink(): boolean { return this.access.hasCapability('PERSON_CONTACT_READ') || this.access.hasCapability('PERSON_DEMOGRAPHIC_READ'); }
  participantRegistrationStatusTone(item: EventParticipationRecord): StatusBadgeTone { return item.registration_lifecycle === 'CONFIRMED' ? 'success' : item.registration_lifecycle === 'PENDING_RECONFIRMATION' ? 'warning' : this.isNativeParticipation(item) ? 'default' : 'muted'; }
  reconfirmationLabel(value: string | null): string { return value ? value : '—'; }
  ticketReferenceLabel(value: string): string { return value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value; }
  ticketLabel(item: EventParticipationRecord): string { return item.ticket?.effective_valid ? 'Valid' : item.ticket?.effective_status === 'REVOKED' || item.ticket?.status === 'REVOKED' || item.ticket?.revoked_at || item.ticket?.invalidity_reasons?.includes('RECONFIRMATION_EXPIRED') ? 'Invalidated' : item.ticket ? 'Suspended' : item.ticket_history?.length ? 'Invalidated' : 'No ticket'; }
  ticketTone(item: EventParticipationRecord): StatusBadgeTone { return item.ticket?.effective_valid ? 'success' : item.ticket?.effective_status === 'REVOKED' || item.ticket?.status === 'REVOKED' || item.ticket?.revoked_at || item.ticket?.invalidity_reasons?.includes('RECONFIRMATION_EXPIRED') || (!item.ticket && !!item.ticket_history?.length) ? 'error' : item.ticket ? 'warning' : 'muted'; }
  isNativeParticipation(item: EventParticipationRecord): boolean { return item.registration_lifecycle !== null && item.registration_method !== null; }
  canCancel(item: EventParticipationRecord): boolean { return !this.eventCancelled() && this.isNativeParticipation(item) && this.canManage() && item.action_eligibility?.cancellation?.ordinary_allowed === true; }
  canCancelOverride(item: EventParticipationRecord): boolean { return !this.eventCancelled() && this.canOverride() && this.isNativeParticipation(item) && item.action_eligibility?.cancellation?.override_available === true; }
  canReconfirm(item: EventParticipationRecord): boolean { return !this.eventCancelled() && this.canManage() && this.isNativeParticipation(item) && item.registration_lifecycle === 'PENDING_RECONFIRMATION' && item.action_eligibility?.staff_reconfirmation?.allowed === true; }
  participationAvailabilityMessages(item: EventParticipationRecord): string[] { const messages: string[] = []; if (item.registration_lifecycle === 'PENDING_RECONFIRMATION' && !this.canReconfirm(item)) { const message = item.action_eligibility?.staff_reconfirmation?.message; if (message) messages.push(message); } if (item.action_eligibility?.cancellation?.ordinary_allowed === false) { const message = item.action_eligibility.cancellation.message; if (message && !messages.includes(message)) messages.push(message); } return messages; }
  reconfirmationAvailabilityMessage(item: EventParticipationRecord): string | null { const messages = this.participationAvailabilityMessages(item); return messages.length ? messages.join(' ') : null; }
  canRejoin(item: EventParticipationRecord): boolean { return !this.eventCancelled() && this.canManage() && this.isNativeParticipation(item) && item.registration_lifecycle === 'CANCELLED' && item.action_eligibility?.rejoin?.allowed === true; }
}
