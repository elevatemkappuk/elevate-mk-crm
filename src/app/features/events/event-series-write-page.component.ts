import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventSeriesWriteRequest } from '../../core/events/events.types';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-event-series-write-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StateMessageComponent],
  templateUrl: './event-series-write-page.component.html',
  styleUrl: './event-series-write-page.component.css',
})
export class EventSeriesWritePageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EventsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly access = inject(StaffAccessService);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    short_description: ['', Validators.maxLength(500)],
    description_html: [''],
    first_start_at: ['', Validators.required],
    default_duration_minutes: [60, [Validators.required, Validators.min(1), Validators.max(1440)]],
    timezone: ['Europe/London', Validators.required],
    frequency: ['WEEKLY' as 'WEEKLY' | 'MONTHLY' | 'ANNUALLY', Validators.required],
    interval: [1, [Validators.required, Validators.min(1), Validators.max(52)]],
    generation_mode: ['FINITE' as 'FINITE' | 'ROLLING', Validators.required],
    generation_until: [''],
    rolling_horizon_days: [180, [Validators.required, Validators.min(1), Validators.max(1095)]],
    format: ['IN_PERSON' as 'IN_PERSON' | 'ONLINE', Validators.required],
    visibility: ['PUBLIC' as 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY', Validators.required],
    online_platform: [''],
    online_join_url: [''],
    online_access_instructions: [''],
  });

  readonly canManage = () => this.access.hasCapability('EVENTS_SERIES_MANAGE');
  readonly canOnlineAccess = () => this.access.hasCapability('EVENTS_ONLINE_ACCESS_READ');

  submit(): void {
    const raw = this.form.getRawValue();
    if (!this.canManage() || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    if (raw.generation_mode === 'FINITE' && !raw.generation_until) {
      this.form.controls.generation_until.markAsTouched();
      this.error.set('Finite series need a generation end date.');
      return;
    }
    if (raw.format === 'ONLINE' && this.canOnlineAccess() && !raw.online_join_url.trim() && !raw.online_access_instructions.trim()) {
      this.error.set('Online series need a join URL or access instructions.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const request: EventSeriesWriteRequest = {
      title: raw.title.trim(),
      short_description: raw.short_description.trim(),
      description_html: raw.description_html,
      category: null,
      tags: [],
      venue: null,
      venue_snapshot: {},
      format: raw.format,
      online_platform: this.canOnlineAccess() && raw.format === 'ONLINE' ? raw.online_platform.trim() : '',
      online_join_url: this.canOnlineAccess() && raw.format === 'ONLINE' ? raw.online_join_url.trim() : '',
      online_access_instructions: this.canOnlineAccess() && raw.format === 'ONLINE' ? raw.online_access_instructions.trim() : '',
      visibility: raw.visibility,
      timezone: raw.timezone.trim(),
      first_start_at: this.toIso(raw.first_start_at),
      default_duration_minutes: raw.default_duration_minutes,
      recurrence_rule: JSON.stringify({ frequency: raw.frequency, interval: raw.interval }),
      generation_mode: raw.generation_mode,
      generation_until: raw.generation_mode === 'FINITE' ? this.toIso(raw.generation_until) : null,
      rolling_horizon_days: raw.rolling_horizon_days,
    };
    this.service.createSeries(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: series => { this.saving.set(false); this.toast.success('Event Series created', 'Preview the schedule before applying occurrences.'); void this.router.navigate(['/event-series', series.id]); },
      error: () => { this.saving.set(false); this.error.set('The Event Series could not be saved. Check the recurrence boundary and your permissions.'); },
    });
  }

  private toIso(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
  }
}
