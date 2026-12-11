import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EventParticipantsSectionComponent } from './event-participants-section.component';

describe('EventParticipantsSectionComponent', () => {
  let fixture: ComponentFixture<EventParticipantsSectionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventParticipantsSectionComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
    fixture = TestBed.createComponent(EventParticipantsSectionComponent);
    fixture.componentRef.setInput('eventId', 7);
    fixture.detectChanges();
  });

  it('creates a participant workspace without exposing credential fields', () => {
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent).not.toContain('ciphertext');
    expect(fixture.nativeElement.textContent).not.toContain('credential');
  });
});
