import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AuditTimelineComponent, AuditTimelineEvent } from './audit-timeline.component';

@Component({
  imports: [AuditTimelineComponent],
  template: '<app-audit-timeline [events]="events" [loaded]="true" />',
})
class HostComponent {
  events: AuditTimelineEvent[] = [
    { id: 1, event_type: 'PERSON_CREATED', title: 'Person created', occurred_at: '2026-08-31T10:00:00Z', actor: 'System', tone: 'success' },
    { id: 2, event_type: 'PERSON_UPDATED', title: 'Person updated', occurred_at: '2026-08-31T11:00:00Z', actor: 'Admin', target: 'Target Person', target_url: '/people/2', reason: 'Updated profile', changes: [{ label: 'Status', from: 'Unknown', to: 'Active' }] },
  ];
}

describe('AuditTimelineComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('groups events by date and renders actors, reasons, changes and semantic markers', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.audit-day').length).toBe(1);
    expect(element.querySelectorAll('.audit-marker').length).toBe(2);
    expect(element.textContent).toContain('Person created');
    expect(element.textContent).toContain('System');
    expect(element.textContent).toContain('User: Admin');
    expect(Array.from(element.querySelectorAll('.audit-event__meta-label')).map(node => node.textContent?.trim())).toContain('Target:');
    expect(element.textContent).toContain('Target Person');
    expect(element.textContent).toContain('Updated profile');
    expect(element.textContent).toContain('Unknown');
    expect(element.textContent).toContain('Active');
    const targetLink = element.querySelector('a.crm-link') as HTMLAnchorElement;
    expect(targetLink).not.toBeNull();
    expect(targetLink.getAttribute('href')).toBe('/people/2');
  });

  it('presents groups and events newest first even when the input is not ordered', () => {
    const host = TestBed.createComponent(HostComponent);
    host.componentInstance.events = [
      { id: 1, event_type: 'OLDER', title: 'Older', occurred_at: '2026-08-30T10:00:00Z', actor: 'System' },
      { id: 2, event_type: 'NEWER', title: 'Newer', occurred_at: '2026-08-31T10:00:00Z', actor: 'System' },
    ];
    host.detectChanges();
    const days = Array.from(host.nativeElement.querySelectorAll('.audit-day h3')) as HTMLElement[];
    const newestLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      .format(new Date('2026-08-31T10:00:00Z'));
    expect(days[0].textContent).toContain(newestLabel);
    expect(host.nativeElement.textContent.indexOf('Newer')).toBeLessThan(host.nativeElement.textContent.indexOf('Older'));
  });

  it('uses shared lifecycle badge tones for recognised statuses', () => {
    const component = fixture.debugElement.query(By.directive(AuditTimelineComponent)).componentInstance as AuditTimelineComponent;
    expect(component.statusTone('CONFIRMED')).toBe('success');
    expect(component.statusTone('SCHEDULED')).toBe('info');
    expect(component.statusTone('TERMINATED')).toBe('archived');
    expect(component.statusTone('ARCHIVED')).toBe('archived');
  });
});
