import { Component, input, output } from '@angular/core';

export interface CrmSelectOption {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'app-crm-select',
  templateUrl: './crm-select.component.html',
  styleUrl: './crm-select.component.css',
})
export class CrmSelectComponent {
  readonly id = input.required<string>();
  readonly value = input('');
  readonly options = input<readonly CrmSelectOption[]>([]);
  readonly placeholder = input('Choose an option');
  readonly disabled = input(false);
  readonly valueChanged = output<string>();

  select(event: Event): void {
    this.valueChanged.emit((event.target as HTMLSelectElement).value);
  }
}
