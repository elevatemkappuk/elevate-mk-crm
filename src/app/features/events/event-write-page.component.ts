import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { EventsService } from '../../core/events/events.service';

@Component({
  selector: 'app-event-write-page',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './event-write-page.component.html',
  styleUrl: './event-write-page.component.css',
})
export class EventWritePageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly eventId = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    short_description: ['', Validators.maxLength(500)],
    description_html: [''],
    start_at: ['', Validators.required],
    end_at: [''],
    timezone: ['Europe/London', Validators.required],
    format: ['IN_PERSON' as 'IN_PERSON' | 'ONLINE', Validators.required],
    visibility: ['PUBLIC' as 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITATION_ONLY', Validators.required],
  });

  constructor() {
    if (this.eventId) {
      this.service.get(this.eventId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: event => this.form.patchValue({ name: event.name, short_description: event.short_description, description_html: event.description_html, start_at: event.start_at.slice(0, 16), end_at: event.end_at?.slice(0, 16) ?? '', timezone: event.timezone, format: event.format, visibility: event.visibility }),
        error: () => this.error.set('The event could not be loaded.'),
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving()) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set(null);
    const request = this.eventId ? this.service.update(this.eventId, this.form.getRawValue()) : this.service.create(this.form.getRawValue());
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: event => { this.saving.set(false); void this.router.navigate(['/events', event.id]); },
      error: () => { this.saving.set(false); this.error.set('The event could not be saved. Check your permissions and details.'); },
    });
  }
}
