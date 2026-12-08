import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { canManagePeople, hasStaffCrmAccess, isCrmAdmin } from '../../core/auth/auth-access';
import { AuthService } from '../../core/auth/auth.service';
import { parseApiValidationError } from '../../core/http/api-validation';
import { SponsorsService } from '../../core/sponsors/sponsors.service';
import { Sponsor, SponsorActivityEvent } from '../../core/sponsors/sponsors.types';
import { ConfirmationDialogComponent } from '../../shared/ui/confirmation-dialog.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { ToastService } from '../../shared/ui/toast.service';
import { SponsorBrandingSectionComponent } from './sponsor-branding-section.component';
import { SponsorWritePageComponent } from './sponsor-write-page.component';

@Component({ selector: 'app-sponsor-detail-page', imports: [CommonModule, RouterLink, StatusBadgeComponent, ConfirmationDialogComponent, SponsorBrandingSectionComponent, SponsorWritePageComponent], templateUrl: './sponsor-detail-page.component.html', styleUrl: './sponsor-detail-page.component.css' })
export class SponsorDetailPageComponent {
  private readonly route = inject(ActivatedRoute); private readonly service = inject(SponsorsService); private readonly auth = inject(AuthService); private readonly toast = inject(ToastService); private readonly destroyRef = inject(DestroyRef);
  readonly id = Number(this.route.snapshot.paramMap.get('id')); readonly sponsor = signal<Sponsor | null>(null); readonly activity = signal<SponsorActivityEvent[]>([]); readonly loading = signal(true); readonly activityLoading = signal(true); readonly errorMessage = signal<string | null>(null); readonly activityError = signal<string | null>(null); readonly lifecycleAction = signal<'archive' | 'restore' | null>(null); readonly lifecycleReason = signal(''); readonly lifecycleSubmitting = signal(false); readonly canManage = computed(() => canManagePeople(this.auth.currentUser())); readonly canArchive = computed(() => isCrmAdmin(this.auth.currentUser()));
  readonly editDrawerOpen = signal(false);
  private requestVersion = 0;
  private accessEpoch = 0;
  private managementEpoch = 0;
  private previouslyManaged = false;
  constructor() {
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
  load(): void { const version = ++this.requestVersion; this.loading.set(true); this.service.get(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: sponsor => { if (version !== this.requestVersion) return; this.sponsor.set(sponsor); this.loading.set(false); this.loadActivity(version); }, error: (error: HttpErrorResponse) => { if (version !== this.requestVersion) return; this.loading.set(false); this.errorMessage.set(error.status === 404 ? 'This Sponsor could not be found.' : 'The Sponsor could not be loaded right now.'); } }); }
  loadActivity(version = this.requestVersion): void { this.activityLoading.set(true); this.activityError.set(null); this.service.activity(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: response => { if (version !== this.requestVersion) return; this.activity.set(response.results); this.activityLoading.set(false); }, error: () => { if (version !== this.requestVersion) return; this.activity.set([]); this.activityLoading.set(false); this.activityError.set('Audit activity could not be loaded.'); } }); }
  openLifecycle(action: 'archive' | 'restore'): void { if (this.canArchive() && this.sponsor()) { this.lifecycleAction.set(action); this.lifecycleReason.set(''); } }
  closeLifecycle(): void { if (!this.lifecycleSubmitting()) { this.lifecycleAction.set(null); this.lifecycleReason.set(''); } }
  lifecycleTitle(): string { return this.lifecycleAction() === 'archive' ? 'Archive Sponsor?' : 'Restore Sponsor?'; }
  lifecycleMessage(): string { return this.lifecycleAction() === 'archive' ? 'Archiving removes this Sponsor from the active directory and prevents profile edits. Historical records are retained.' : 'Restoring returns this Sponsor to the active directory so authorised staff can manage the profile.'; }
  lifecycleConfirmLabel(): string { return this.lifecycleAction() === 'archive' ? 'Archive Sponsor' : 'Restore Sponsor'; }
  confirmLifecycle(): void { const sponsor = this.sponsor(); const action = this.lifecycleAction(); const reason = this.lifecycleReason().trim(); if (!sponsor || !action || !reason || this.lifecycleSubmitting()) return; const epoch = this.accessEpoch; const managementEpoch = this.managementEpoch; this.lifecycleSubmitting.set(true); this.service.changeLifecycle(this.id, { action, expected_revision: sponsor.revision, justification: reason }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: updated => { if (epoch !== this.accessEpoch || managementEpoch !== this.managementEpoch || !hasStaffCrmAccess(this.auth.currentUser()) || !canManagePeople(this.auth.currentUser())) { this.invalidateProtectedState(); return; } this.sponsor.set(updated); this.lifecycleSubmitting.set(false); this.closeLifecycle(); this.toast.success(action === 'archive' ? 'Sponsor archived' : 'Sponsor restored'); this.loadActivity(); }, error: (error: HttpErrorResponse) => { this.lifecycleSubmitting.set(false); const parsed = parseApiValidationError(error); this.toast.error('Sponsor update failed', parsed.summary ?? 'Refresh the Sponsor and try again.'); } }); }
  displayValue(value: string | null | undefined): string { return value?.trim() || 'Not provided'; }
  openEdit(): void { if (this.canManage() && this.sponsor()?.is_archived === false) this.editDrawerOpen.set(true); }
  closeEdit(): void { this.editDrawerOpen.set(false); }
  activityLabel(event: SponsorActivityEvent): string { return event.action.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, value => value.toUpperCase()); }
  activityActor(event: SponsorActivityEvent): string { return event.actor?.email || 'System'; }
  private invalidateProtectedState(): void { this.accessEpoch += 1; this.requestVersion += 1; this.sponsor.set(null); this.activity.set([]); this.activityError.set(null); this.errorMessage.set('Sponsor access is no longer available.'); this.loading.set(false); this.activityLoading.set(false); this.lifecycleAction.set(null); this.lifecycleReason.set(''); }
}

