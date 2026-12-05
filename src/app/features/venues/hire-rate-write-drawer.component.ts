import { Component, effect, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { VenueHireRate, VenueSpaceHireRate } from '../../core/venues/venue.types';
import { CrmDrawerComponent } from '../../shared/ui/crm-drawer.component';

export type HireRate = VenueHireRate | VenueSpaceHireRate;
export type HireRateOwner = 'venue' | 'space';

export interface HireRateDraft {
  name: string;
  amount: string | null;
  currency_code: string;
  unit: string;
  charging_basis: string;
  conditions: string;
  vat_notes: string;
}

@Component({
  selector: 'app-hire-rate-write-drawer',
  imports: [FormsModule, CrmDrawerComponent],
  templateUrl: './hire-rate-write-drawer.component.html',
  styleUrl: './hire-rate-write-drawer.component.css',
})
export class HireRateWriteDrawerComponent {
  readonly rate = input<HireRate | null>(null);
  readonly owner = input.required<HireRateOwner>();
  readonly busy = input(false);
  readonly canManage = input(false);
  readonly closed = output<void>();
  readonly submitted = output<HireRateDraft>();
  readonly formId = `hire-rate-form-${Math.random().toString(36).slice(2)}`;
  readonly currencyCodes = [
    'AED', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN', 'BAM', 'BBD', 'BDT', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BOV', 'BRL', 'BSD', 'BTN', 'BWP', 'BYN', 'BZD',
    'CAD', 'CDF', 'CHE', 'CHF', 'CHW', 'CLF', 'CLP', 'CNY', 'COP', 'COU', 'CRC', 'CUC', 'CUP', 'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP', 'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD',
    'HKD', 'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR', 'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD',
    'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN', 'MXV', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'OMR', 'PAB', 'PEN', 'PGK',
    'PHP', 'PKR', 'PLN', 'PYG', 'QAR', 'RON', 'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE', 'SLL', 'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL',
    'THB', 'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'USN', 'UYI', 'UYW', 'UYU', 'UZS', 'VED', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XAG', 'XAU', 'XBA', 'XBB', 'XBC', 'XBD', 'XCD', 'XDR', 'XOF', 'XPD', 'XPF', 'XPT', 'XSU', 'XTS', 'XUA', 'YER', 'ZAR', 'ZMW', 'ZWL',
  ];
  submittedOnce = false;
  rateDraft: HireRateDraft = this.emptyDraft();

  constructor() {
    effect(() => {
      const rate = this.rate();
      this.rateDraft = {
        name: rate?.name || '',
        amount: rate?.amount === null || rate?.amount === undefined ? null : String(rate.amount),
        currency_code: rate?.currency_code || 'GBP',
        unit: rate?.unit || 'SESSION',
        charging_basis: rate?.charging_basis || 'FIXED',
        conditions: rate?.conditions || '',
        vat_notes: rate?.vat_notes || '',
      };
      this.submittedOnce = false;
    });
  }

  private emptyDraft(): HireRateDraft { return { name: '', amount: null, currency_code: 'GBP', unit: 'SESSION', charging_basis: 'FIXED', conditions: '', vat_notes: '' }; }

  title(): string { return this.rate() ? 'Edit hire rate' : 'Add hire rate'; }
  description(): string { return `Record an indicative hire price for this ${this.owner()}.`; }
  basisNeedsAmount(basis: string): boolean { return basis === 'FIXED' || basis === 'STARTING_FROM'; }
  amountValue(): string { return this.rateDraft.amount || ''; }
  canSubmit(): boolean {
    const amount = this.rateDraft.amount;
    return Boolean(this.canManage() && this.rateDraft.name.trim() && this.rateDraft.currency_code && (!this.basisNeedsAmount(this.rateDraft.charging_basis) || (amount !== null && amount.trim() !== '' && Number.isFinite(Number(amount)) && Number(amount) >= 0)));
  }
  currencyLabel(code: string): string {
    const labels: Record<string, string> = { GBP: 'GBP - British pound', EUR: 'EUR - Euro', USD: 'USD - US dollar', CAD: 'CAD - Canadian dollar', AUD: 'AUD - Australian dollar', JPY: 'JPY - Japanese yen', CHF: 'CHF - Swiss franc' };
    return labels[code] || code;
  }
  submit(form: HTMLFormElement): void {
    if (this.busy() || !this.canManage() || this.submittedOnce || !form.reportValidity()) return;
    const value = this.rateDraft;
    const basis = value.charging_basis;
    if (!value.name.trim() || (this.basisNeedsAmount(basis) && (!value.amount || Number(value.amount) < 0))) return;
    this.submittedOnce = true;
    this.submitted.emit({
      ...value,
      name: value.name.trim(),
      amount: this.basisNeedsAmount(basis) ? value.amount : basis === 'FREE' ? '0' : null,
      currency_code: value.currency_code.toUpperCase(),
      conditions: value.conditions.trim(),
      vat_notes: value.vat_notes.trim(),
    });
  }
}
