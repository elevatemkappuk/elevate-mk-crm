import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { canManagePeople, hasStaffCrmAccess, isCrmAdmin } from '../../core/auth/auth-access';
import { AuthService } from '../../core/auth/auth.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { Sponsor, SponsorActivityEvent, SponsorBranding, SponsorshipArrangement } from '../../core/sponsors/sponsors.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { ConfirmationCompactContext } from '../../shared/ui/confirmation-dialog.component';
import { AuditTimelineComponent, AuditTimelineEvent } from '../../shared/ui/audit-timeline.component';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { StatusBadgeComponent, StatusBadgeTone } from '../../shared/ui/status-badge.component';
import { formatGbp } from '../../shared/ui/crm-currency-format';
import { ToastService } from '../../shared/ui/toast.service';
import { SponsorBrandingSectionComponent } from './sponsor-branding-section.component';
import { SponsorWritePageComponent } from './sponsor-write-page.component';
import { sponsorActivityTimeline } from './sponsor-activity-presentation';
import { CrmActionMenuDirective } from '../../shared/ui/crm-action-menu.directive';

@Component({ selector: 'app-sponsor-detail-page', imports: [CommonModule, RouterLink, StatusBadgeComponent, ConfirmationDialogComponent, StateMessageComponent, AuditTimelineComponent, SponsorBrandingSectionComponent, SponsorWritePageComponent, CrmActionMenuDirective], templateUrl: './sponsor-detail-page.component.html', styleUrl: './sponsor-detail-page.component.css' })
export class SponsorDetailPageComponent {
  @ViewChild('actionsMenu') private actionsMenu?: ElementRef<HTMLDetailsElement>;
  private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly service = inject(SponsorsService); private readonly auth = inject(AuthService); private readonly toast = inject(ToastService); private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id')); readonly sponsor = signal<Sponsor | null>(null); readonly branding = signal<SponsorBranding | null>(null); readonly brandingFailed = signal(false); readonly arrangements = signal<SponsorshipArrangement[]>([]); readonly arrangementsLoading = signal(false); readonly arrangementsError = signal<string | null>(null); readonly activity = signal<SponsorActivityEvent[]>([]); readonly loading = signal(true); readonly activityLoading = signal(false); readonly errorMessage = signal<string | null>(null); readonly activityError = signal<string | null>(null); readonly lifecycleAction = signal<'archive' | 'restore' | null>(null); readonly lifecycleReason = signal(''); readonly lifecycleSubmitting = signal(false); readonly canManage = computed(() => canManagePeople(this.auth.currentUser())); readonly canArchive = computed(() => isCrmAdmin(this.auth.currentUser()));
  readonly editDrawerOpen = signal(false);
  private requestVersion = 0;
  private accessEpoch = 0;
  private managementEpoch = 0;
  private previouslyManaged = false;
  private arrangementsVersion = 0;
  private activityVersion = 0;
  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => { const value = params.get('tab'); if (value === 'arrangements' || value === 'branding' || value === 'activity' || value === 'profile') this.scrollToSection(value); });
    effect(() => {
      const user = this.auth.currentUser();
      const hasAccess = hasStaffCrmAccess(user);
      const managed = canManagePeople(user);
      if (this.sponsor() && !hasAccess) this.invalidateProtectedState();
      else if (this.sponsor() && this.previouslyManaged && !managed) { this.managementEpoch += 1; this.load(); }
      this.previouslyManaged = managed;
    });
    this.load();
  }
  load(): void { const version = ++this.requestVersion; this.loading.set(true); this.service.get(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: sponsor => { if (version !== this.requestVersion) return; this.sponsor.set(sponsor); this.loading.set(false); this.loadBranding(version); this.loadArrangements(); this.loadActivity(); }, error: (error: HttpErrorResponse) => { if (version !== this.requestVersion) return; this.loading.set(false); this.errorMessage.set(error.status === 404 ? 'This Sponsor could not be found.' : 'The Sponsor could not be loaded right now.'); } }); }
  private scrollToSection(tab: DetailTab): void { const id = tab === 'profile' ? 'sponsor-profile-information' : `sponsor-${tab}`; setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
  loadBranding(version = this.requestVersion): void { this.service.branding(this.id, 'active').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: items => { if (version === this.requestVersion) { this.branding.set(items.find(item => item.is_active) ?? null); this.brandingFailed.set(false); } }, error: () => { if (version === this.requestVersion) this.branding.set(null); } }); }
  loadArrangements(): void { const version = ++this.arrangementsVersion; this.arrangementsLoading.set(true); this.arrangementsError.set(null); this.service.arrangements({ sponsor_id: this.id, page: 1, page_size: 100, ordering: '-start' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { if (version !== this.arrangementsVersion) return; this.arrangements.set(response.results); this.arrangementsLoading.set(false); }, error: () => { if (version !== this.arrangementsVersion) return; this.arrangements.set([]); this.arrangementsLoading.set(false); this.arrangementsError.set('Sponsorship arrangements could not be loaded.'); } }); }
  loadActivity(version = this.requestVersion): void { const activityVersion = ++this.activityVersion; this.activityLoading.set(true); this.activityError.set(null); this.service.activity(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { if (version !== this.requestVersion || activityVersion !== this.activityVersion) return; this.activity.set(response.results); this.activityLoading.set(false); }, error: () => { if (version !== this.requestVersion || activityVersion !== this.activityVersion) return; this.activity.set([]); this.activityLoading.set(false); this.activityError.set('Audit activity could not be loaded.'); } }); }
  timeline(): AuditTimelineEvent[] { return this.activity().map(sponsorActivityTimeline); }
  openLifecycle(action: 'archive' | 'restore'): void { if (this.canArchive() && this.sponsor()) { this.lifecycleAction.set(action); this.lifecycleReason.set(''); } }
  closeLifecycle(): void { if (!this.lifecycleSubmitting()) { this.lifecycleAction.set(null); this.lifecycleReason.set(''); } }
  lifecycleTitle(): string { return this.lifecycleAction() === 'archive' ? 'Archive Sponsor?' : 'Restore Sponsor?'; }
  lifecycleMessage(): string { return this.lifecycleAction() === 'archive' ? 'Archiving removes this Sponsor from the active directory and prevents profile edits and new arrangements.\n\nExisting arrangements, financial obligations, documents and historical records are retained. The Sponsor can be restored later.' : 'Restoration returns this Sponsor to the active directory and permits normal profile management.\n\nIt does not reactivate terminated or cancelled sponsorship arrangements.'; }
  lifecycleConfirmLabel(): string { return this.lifecycleAction() === 'archive' ? 'Archive Sponsor' : 'Restore Sponsor'; }
  lifecycleReasonLabel(): string { return this.lifecycleAction() === 'archive' ? 'Reason for archival' : 'Reason for restoration'; }
  lifecycleReasonPlaceholder(): string { return this.lifecycleAction() === 'archive' ? 'Explain why this Sponsor is being archived.' : 'Explain why this Sponsor is being restored.'; }
  lifecycleActionIconPath(): string { return this.lifecycleAction() === 'archive' ? 'M3 7h18v13H3zM3 7l2-4h14l2 4M9 12h6' : 'M12 3v8m0 0-3-3m3 3 3-3M5 12v8h14v-8'; }
  lifecycleCompactContext(): ConfirmationCompactContext | null {
    const sponsor = this.sponsor();
    if (!sponsor || !this.lifecycleAction()) return null;
    return {
      primary: sponsor.display_name,
      secondary: `${sponsor.sponsor_type === 'ORGANIZATION' ? 'Organisation' : 'Individual'} · ${sponsor.location || 'Location not provided'}`,
      detail: '',
      status: sponsor.is_archived ? 'Archived' : 'Active',
      statusTone: sponsor.is_archived ? 'muted' : 'success',
      avatarUrl: this.branding() && !this.brandingFailed() ? this.branding()!.preview_url : null,
      avatarInitials: this.initials(),
    };
  }
  confirmLifecycle(): void { const sponsor = this.sponsor(); const action = this.lifecycleAction(); const reason = this.lifecycleReason().trim(); if (!sponsor || !action || !reason || this.lifecycleSubmitting()) return; const epoch = this.accessEpoch; const managementEpoch = this.managementEpoch; this.lifecycleSubmitting.set(true); this.service.changeLifecycle(this.id, { action, expected_revision: sponsor.revision, justification: reason }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: updated => { if (epoch !== this.accessEpoch || managementEpoch !== this.managementEpoch || !hasStaffCrmAccess(this.auth.currentUser()) || !canManagePeople(this.auth.currentUser())) { this.invalidateProtectedState(); return; } this.sponsor.set(updated); this.lifecycleSubmitting.set(false); this.closeLifecycle(); this.toast.success(action === 'archive' ? 'Sponsor archived' : 'Sponsor restored'); this.loadActivity(); }, error: (error: HttpErrorResponse) => { this.lifecycleSubmitting.set(false); const parsed = parseApiValidationError(error); this.toast.error(action === 'archive' ? 'Could not archive Sponsor' : 'Could not restore Sponsor', parsed.summary ?? 'Refresh the Sponsor and try again.'); } }); }
  displayValue(value: string | null | undefined): string { return value?.trim() || 'Not provided'; }
  displayName(value: Sponsor): string { return value.display_name || value.organization_name || `${value.first_name} ${value.last_name}`.trim(); }
  headerMeta(value: Sponsor): string { return [value.sponsor_type === 'ORGANIZATION' ? 'Organisation' : 'Individual', value.industry, value.location].filter(Boolean).join(' · '); }
  initials(): string { const value = this.sponsor(); return value ? this.displayName(value).split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]).join('').toUpperCase() : ''; }
  classificationTone(value: Sponsor['classification']): 'success' | 'info' | 'warning' | 'neutral' { return value === 'CURRENT' ? 'success' : value === 'UPCOMING' ? 'info' : value === 'FORMER' ? 'warning' : 'neutral'; }
  openEdit(): void { if (this.canManage() && this.sponsor()?.is_archived === false) this.editDrawerOpen.set(true); }
  closeEdit(): void { this.editDrawerOpen.set(false); }
  hasAvailableActions(): boolean { return this.canArchive(); }
  canCreateArrangement(): boolean { return this.canManage() && this.sponsor()?.is_archived === false; }
  @HostListener('document:click', ['$event']) closeActionsOnOutsideClick(event: MouseEvent): void { if (this.actionsMenu && !this.actionsMenu.nativeElement.contains(event.target as Node)) this.actionsMenu.nativeElement.open = false; }
  @HostListener('document:keydown.escape') closeActionsOnEscape(): void { if (this.actionsMenu) this.actionsMenu.nativeElement.open = false; }
  closeActionsMenu(): void { if (this.actionsMenu) this.actionsMenu.nativeElement.open = false; }
  arrangementScopeLabel(value: string): string { return value === 'EVENT_SERIES' ? 'Event Series' : value === 'ORGANIZATION_WIDE' ? 'Organisation-wide' : 'Event'; }
  arrangementTargetLabel(arrangement: SponsorshipArrangement): string { return arrangement.scope === 'ORGANIZATION_WIDE' ? 'Organisation-wide' : arrangement.target?.name || 'Not provided'; }
  arrangementContributionLabel(value: string): string { return value === 'NON_FINANCIAL' ? 'Non-financial' : value === 'MIXED' ? 'Mixed' : 'Financial'; }
  arrangementAmount(arrangement: SponsorshipArrangement): string { return arrangement.contribution_type === 'NON_FINANCIAL' ? 'Not applicable' : arrangement.is_private_projection && arrangement.agreed_amount !== null ? formatGbp(arrangement.agreed_amount) : 'Restricted'; }
  arrangementReturnQueryParams(): Record<string, unknown> { return { sponsor_id: this.id, return_context: 'sponsor', return_sponsor_id: this.id }; }
  arrangementStatusLabel(value: string): string { return value === 'ACTIVE' ? 'Active' : value === 'DRAFT' ? 'Draft' : value === 'CONFIRMED' ? 'Confirmed' : value === 'CANCELLED' ? 'Cancelled' : value === 'TERMINATED' ? 'Terminated' : value === 'ENDED' ? 'Ended' : value.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, letter => letter.toUpperCase()); }
  arrangementStatusTone(value: string): StatusBadgeTone { return value === 'ACTIVE' || value === 'CONFIRMED' ? 'success' : value === 'DRAFT' ? 'info' : value === 'CANCELLED' || value === 'TERMINATED' ? 'archived' : 'warning'; }
  activityLabel(event: SponsorActivityEvent): string { const labels: Record<string, string> = { EVENT_CREATED: 'Sponsor created', SPONSOR_CREATED: 'Sponsor created', SPONSOR_UPDATED: 'Sponsor updated', SPONSOR_ARCHIVED: 'Sponsor archived', SPONSOR_RESTORED: 'Sponsor restored' }; return labels[event.action] ?? event.action.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, value => value.toUpperCase()); }
  activityActor(event: SponsorActivityEvent): string { return event.actor?.email || 'System'; }
  private invalidateProtectedState(): void { this.accessEpoch += 1; this.requestVersion += 1; this.arrangementsVersion += 1; this.activityVersion += 1; this.sponsor.set(null); this.branding.set(null); this.arrangements.set([]); this.activity.set([]); this.activityError.set(null); this.errorMessage.set('Sponsor access is no longer available.'); this.loading.set(false); this.arrangementsLoading.set(false); this.activityLoading.set(false); this.lifecycleAction.set(null); this.lifecycleReason.set(''); this.closeActionsMenu(); }
}

type DetailTab = 'profile' | 'arrangements' | 'branding' | 'activity';

