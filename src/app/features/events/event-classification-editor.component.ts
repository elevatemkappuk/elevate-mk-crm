import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { EventsService } from '../../core/events/events.service';
import { EventCategory, EventTag } from '../../core/events/events.types';
import { applyApiValidationErrors, clearApiValidationError, clearApiValidationErrors, parseApiValidationError } from '../../core/http/api-validation';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { FieldErrorComponent } from '../../shared/ui/field-error.component';
import { eventTaxonomySlug } from './event-taxonomy';

type CreationKind = 'category' | 'tag';

@Component({
  selector: 'app-event-classification-editor',
  imports: [CommonModule, ReactiveFormsModule, CrmDrawerComponent, FieldErrorComponent],
  templateUrl: './event-classification-editor.component.html',
  styleUrl: './event-classification-editor.component.css',
})
export class EventClassificationEditorComponent {
  private readonly service = inject(EventsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = input<readonly EventCategory[]>([]);
  readonly tags = input<readonly EventTag[]>([]);
  readonly selectedCategory = input<number | null>(null);
  readonly selectedTagIds = input<readonly number[]>([]);
  readonly disabled = input(false);
  readonly canCreateCategory = input(false);
  readonly canCreateTag = input(false);

  readonly categoryChange = output<number | null>();
  readonly tagsChange = output<readonly number[]>();
  readonly categoryCreated = output<EventCategory>();
  readonly tagCreated = output<EventTag>();

  readonly creationKind = signal<CreationKind | null>(null);
  readonly creationName = signal('');
  readonly creationDescription = signal('');
  readonly creationError = signal<string | null>(null);
  readonly creationBusy = signal(false);
  readonly submitted = signal(false);
  readonly creationForm = inject(FormBuilder).nonNullable.group({ name: ['', Validators.required], description: [''] });
  readonly tagSearch = signal('');
  readonly filteredTags = computed(() => {
    const query = this.tagSearch().trim().toLocaleLowerCase();
    return this.tags().filter(tag => this.tagSelected(tag.id) || !query || tag.name.toLocaleLowerCase().includes(query));
  });
  readonly selectedTagNames = computed(() => this.tags().filter(tag => this.tagSelected(tag.id)));

  constructor() {
    Object.values(this.creationForm.controls).forEach(control => control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => clearApiValidationError(control)));
  }

  selectCategory(value: string): void {
    if (this.disabled()) return;
    this.categoryChange.emit(value ? Number(value) : null);
  }

  toggleTag(tagId: number): void {
    if (this.disabled()) return;
    const selected = this.selectedTagIds();
    this.tagsChange.emit(selected.includes(tagId) ? selected.filter(id => id !== tagId) : [...selected, tagId]);
  }

  removeTag(tagId: number): void {
    if (this.disabled()) return;
    this.tagsChange.emit(this.selectedTagIds().filter(id => id !== tagId));
  }

  tagSelected(tagId: number): boolean { return this.selectedTagIds().includes(tagId); }
  setCreationName(value: string): void { this.creationName.set(value); this.creationForm.controls.name.setValue(value); }
  setCreationDescription(value: string): void { this.creationDescription.set(value); this.creationForm.controls.description.setValue(value); }

  beginCreation(kind: CreationKind): void {
    if (this.disabled() || (kind === 'category' ? !this.canCreateCategory() : !this.canCreateTag())) return;
    this.creationKind.set(kind);
    this.creationName.set('');
    this.creationDescription.set('');
    this.creationForm.reset({ name: '', description: '' });
    clearApiValidationErrors(this.creationForm);
    this.creationError.set(null);
    this.submitted.set(false);
  }

  cancelCreation(): void {
    if (this.creationBusy()) return;
    this.creationKind.set(null);
    this.creationError.set(null);
  }

  submitCreation(): void {
    const kind = this.creationKind();
    const name = this.creationName().trim();
    if (!kind || this.creationBusy()) return;
    this.submitted.set(true);
    this.creationForm.markAllAsTouched();
    this.creationError.set(null);
    if (!name) {
      this.creationError.set(`Enter a ${kind} name.`);
      return;
    }
    const slug = eventTaxonomySlug(name, kind === 'tag' ? 100 : 140);
    if (!slug) {
      this.creationError.set(`Enter a ${kind} name containing letters or numbers.`);
      return;
    }

    this.creationBusy.set(true);
    const request = kind === 'category'
      ? this.service.createCategory({ name, slug, description: this.creationDescription().trim() })
      : this.service.createTag({ name, slug, ...(this.creationDescription().trim() ? { description: this.creationDescription().trim() } : {}) });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: value => {
        this.creationBusy.set(false);
        this.creationKind.set(null);
        this.submitted.set(false);
        if (kind === 'category') this.categoryCreated.emit(value as EventCategory);
        else this.tagCreated.emit(value as EventTag);
      },
      error: error => {
        this.creationBusy.set(false);
        const parsed = parseApiValidationError(error);
        const unmapped = applyApiValidationErrors(this.creationForm, parsed, { title: 'name' });
        this.creationError.set(unmapped.length ? `${parsed.summary ?? parsed.message} ${unmapped.join(' ')}` : parsed.summary ?? (Object.keys(parsed.fields).length ? 'Review the highlighted fields and try again.' : parsed.message));
      },
    });
  }
}
