import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TicketHistoryComponent } from './ticket-history.component';

describe('TicketHistoryComponent', () => {
  let fixture: ComponentFixture<TicketHistoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TicketHistoryComponent] }).compileComponents();
    fixture = TestBed.createComponent(TicketHistoryComponent);
  });

  it('renders operational history without credential material', () => {
    fixture.componentRef.setInput('current', { public_id: 'ticket-ref', status: 'ISSUED', is_current: true, effective_valid: false, invalidity_reasons: ['account_deactivated'], created_at: '2026-01-01T00:00:00Z', replaced_at: null, revoked_at: null });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('ticket-ref');
    expect(fixture.nativeElement.textContent).not.toContain('ciphertext');
    expect(fixture.nativeElement.textContent).not.toContain('credential_digest');
  });
});
