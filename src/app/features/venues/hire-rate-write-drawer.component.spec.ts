import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HireRateWriteDrawerComponent } from './hire-rate-write-drawer.component';

describe('HireRateWriteDrawerComponent', () => {
  let fixture: ComponentFixture<HireRateWriteDrawerComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HireRateWriteDrawerComponent] });
    fixture = TestBed.createComponent(HireRateWriteDrawerComponent);
    fixture.componentRef.setInput('owner', 'venue');
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
  });

  it('defaults new rates to GBP and a fixed per-session basis', () => {
    expect(fixture.componentInstance.rateDraft.currency_code).toBe('GBP');
    expect(fixture.componentInstance.rateDraft.charging_basis).toBe('FIXED');
    expect(fixture.componentInstance.rateDraft.unit).toBe('SESSION');
  });

  it('serializes free and quotation-required prices without stale amounts', () => {
    const submitted: unknown[] = [];
    fixture.componentInstance.submitted.subscribe(value => submitted.push(value));
    fixture.componentInstance.rateDraft = { ...fixture.componentInstance.rateDraft, name: 'Day hire', amount: '250.00', charging_basis: 'FREE' };
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const name = form.querySelector('[name="name"]') as HTMLInputElement;
    name.value = 'Day hire'; name.dispatchEvent(new Event('input', { bubbles: true }));
    const amount = form.querySelector('[name="amount"]') as HTMLInputElement;
    amount.value = '250.00'; amount.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.componentInstance.submit(form);
    expect((submitted[0] as { amount: string | null }).amount).toBe('0');

    fixture.componentInstance.submittedOnce = false;
    fixture.componentInstance.rateDraft = { ...fixture.componentInstance.rateDraft, charging_basis: 'QUOTE_REQUIRED', amount: '250.00' };
    fixture.componentInstance.submit(form);
    expect((submitted[1] as { amount: string | null }).amount).toBeNull();
  });
});
