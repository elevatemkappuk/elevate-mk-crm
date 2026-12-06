import { Component, input, output, viewChild } from '@angular/core';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';
import { ParentSpeakerAssignment, Speaker } from '../../core/speakers/speaker.types';
import { SpeakerWritePageComponent } from './speaker-write-page.component';

@Component({ selector: 'app-speaker-write-drawer', standalone: true, imports: [CrmDrawerComponent, SpeakerWritePageComponent], templateUrl: './speaker-write-drawer.component.html' })
export class SpeakerWriteDrawerComponent { readonly writer = viewChild(SpeakerWritePageComponent); readonly sheet = viewChild(CrmDrawerComponent); readonly closed = output<void>(); readonly saved = output<Speaker>(); readonly assignmentSaved = output<ParentSpeakerAssignment>(); readonly speaker = input<Speaker | null>(null); readonly presentation = input<'quick-create' | 'full-profile'>('quick-create'); readonly assignmentContext = input<{ parentType: 'event' | 'event-series'; parentId: number; primary_role: any } | null>(null); requestClose(): void { this.sheet()?.requestClose(); } }
