import { Component, input, output, signal } from '@angular/core';

interface CountryOption { code: string; name: string; }

@Component({
  selector: 'app-country-selector', standalone: true,
  templateUrl: './country-selector.component.html',
  styleUrl: './country-selector.component.css',
})
export class CountrySelectorComponent {
  readonly id = input.required<string>();
  readonly value = input('GB');
  readonly readonly = input(false);
  readonly valueChange = output<string>();
  readonly query = signal('');
  readonly countries: CountryOption[] = [
    { code: 'GB', name: 'United Kingdom' }, { code: 'IE', name: 'Ireland' }, { code: 'US', name: 'United States' },
    { code: 'CA', name: 'Canada' }, { code: 'AU', name: 'Australia' }, { code: 'NZ', name: 'New Zealand' },
    { code: 'ZA', name: 'South Africa' }, { code: 'MW', name: 'Malawi' }, { code: 'DE', name: 'Germany' },
    { code: 'FR', name: 'France' }, { code: 'ES', name: 'Spain' }, { code: 'IT', name: 'Italy' },
    { code: 'NL', name: 'Netherlands' }, { code: 'AE', name: 'United Arab Emirates' },
  ];

  selectedName(): string { return this.countries.find(country => country.code === this.value())?.name ?? this.value(); }
  onInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value.trim();
    this.query.set(text);
    const match = this.countries.find(country => country.code === text.toUpperCase() || country.name.toLowerCase() === text.toLowerCase());
    if (match) this.valueChange.emit(match.code);
  }
}
