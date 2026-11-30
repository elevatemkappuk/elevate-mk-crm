import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventRecord, EventWriteRequest } from '../../core/events/events.types';
import { StateMessageComponent } from '../../shared/ui/state-message.component';
import { ToastService } from '../../shared/ui/toast.service';

@Component({
  selector: 'app-event-write-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StateMessageComponent],
  templateUrl: './event-write-page.component.html',
  styleUrl: './event-write-page.component.css',
})
export class EventWritePageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly access = inject(StaffAccessService);
  private readonly destroyRef = inject(DestroyRef);
  readonly eventId = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly event = signal<EventRecord | null>(null);
  readonly loading = signal(!!this.eventId);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    short_description: ['', Validators.maxLength(500)],
    description_html: [''],
    start_at: ['', Validators.required],
    end_at: [''],
    timezone: ['Europe/London', Validators.required],
    location_name: [''],
    format: ['IN_PERSON' as 'IN_PERSON' | 'ONLINE', Validators.required],
    online_platform: [''],
    online_join_url: [''],
    online_access_instructions: [''],
    visibility: ['PUBLIC' as 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY', Validators.required],
  });

  readonly canCreate = () => this.access.hasCapability('EVENTS_CREATE');
  readonly canEdit = () => this.access.hasCapability('EVENTS_EDIT');
  readonly canOnlineAccess = () => this.access.hasCapability('EVENTS_ONLINE_ACCESS_READ');
  readonly canWrite = () => this.eventId ? this.canEdit() : this.canCreate();

  constructor() {
    if (this.eventId) {
      this.service.get(this.eventId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: event => {
          this.event.set(event);
          this.form.patchValue({
            name: event.name,
            short_description: event.short_description,
            description_html: event.description_html,
            start_at: this.toLocalInput(event.start_at),
            end_at: event.end_at ? this.toLocalInput(event.end_at) : '',
            timezone: event.timezone,
            location_name: event.location_name || '',
            format: event.format,
            online_platform: event.online_platform || '',
            online_join_url: event.online_join_url || '',
            online_access_instructions: event.online_access_instructions || '',
            visibility: event.visibility,
          });
          this.loading.set(false);
        },
        error: () => { this.error.set('The event could not be loaded.'); this.loading.set(false); },
      });
    }
  }

  submit(): void {
    if (!this.canWrite() || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const raw = this.form.getRawValue();
    const request = this.toRequest(raw);
    const operation = this.eventId ? this.service.update(this.eventId, request) : this.service.create(request);
    operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: event => {
        this.saving.set(false);
        this.toast.success(this.eventId ? 'Event updated' : 'Event created', 'The draft is ready for review.');
        void this.router.navigate(['/events', event.id]);
      },
      error: () => { this.saving.set(false); this.error.set('The event could not be saved. Check the details and your permissions.'); },
    });
  }

  private toRequest(raw: ReturnType<typeof this.form.getRawValue>): EventWriteRequest {
    const request: EventWriteRequest = {
      name: raw.name.trim(),
      short_description: raw.short_description.trim(),
      description_html: raw.description_html,
      start_at: raw.start_at,
      end_at: raw.end_at || null,
      timezone: raw.timezone.trim(),
      location_name: raw.location_name.trim(),
      format: raw.format,
      visibility: raw.visibility,
    };
    if (this.canOnlineAccess() && (raw.format === 'ONLINE' || this.event()?.format === 'ONLINE')) {
      request.online_platform = raw.online_platform.trim();
      request.online_join_url = raw.online_join_url.trim();
      request.online_access_instructions = raw.online_access_instructions.trim();
    }
    if (this.eventId && !this.canOnlineAccess() && this.event()?.format === 'ONLINE') {
      request.format = 'ONLINE';
    }
    return request;
  }

  private toLocalInput(value: string): string {
    const date = new Date(value);
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}
