import { CommonModule } from '@angular/common';
import { Component, ElementRef, forwardRef, HostListener, inject, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

interface CalendarDay { date: string; day: number; currentMonth: boolean; today: boolean; }

@Component({
  selector: 'app-crm-date-picker',
  imports: [CommonModule],
  templateUrl: './crm-date-picker.component.html',
  styleUrl: './crm-date-picker.component.css',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CrmDatePickerComponent), multi: true }],
})
export class CrmDatePickerComponent implements ControlValueAccessor {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly inputId = `crm-date-picker-${Math.random().toString(36).slice(2)}`;
  readonly ariaLabel = input('Date');
  readonly open = signal(false);
  readonly calendarPosition = signal({ top: 0, left: 0 });
  readonly disabled = signal(false);
  readonly value = signal('');
  readonly displayValue = signal('');
  readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly days = signal<CalendarDay[]>([]);
  readonly monthLabel = signal('');
  readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() { this.rebuildCalendar(); }

  writeValue(value: string | null): void {
    const next = this.isValidDate(value ?? '') ? value ?? '' : '';
    this.value.set(next);
    this.displayValue.set(this.toDisplay(next));
    if (next) this.month.set(this.fromIso(next));
    this.rebuildCalendar();
  }

  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled.set(disabled); if (disabled) this.open.set(false); }

  toggle(): void { if (!this.disabled()) { if (this.open()) this.open.set(false); else this.openCalendar(); this.onTouched(); } }
  openCalendar(): void { if (this.disabled()) return; this.open.set(true); queueMicrotask(() => this.reposition()); }
  previousMonth(): void { const date = this.month(); this.month.set(new Date(date.getFullYear(), date.getMonth() - 1, 1)); this.rebuildCalendar(); }
  nextMonth(): void { const date = this.month(); this.month.set(new Date(date.getFullYear(), date.getMonth() + 1, 1)); this.rebuildCalendar(); }
  choose(day: CalendarDay): void { this.value.set(day.date); this.displayValue.set(this.toDisplay(day.date)); this.onChange(day.date); this.onTouched(); this.open.set(false); }
  chooseToday(): void { const today = this.toIso(new Date()); this.month.set(this.fromIso(today)); this.rebuildCalendar(); this.choose({ date: today, day: new Date().getDate(), currentMonth: true, today: true }); }
  clear(): void { this.value.set(''); this.displayValue.set(''); this.onChange(''); this.onTouched(); this.open.set(false); }
  inputChanged(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.displayValue.set(raw);
    const parsed = this.fromDisplay(raw);
    if (parsed) { this.value.set(parsed); this.onChange(parsed); this.month.set(this.fromIso(parsed)); this.rebuildCalendar(); }
    else if (!raw) { this.value.set(''); this.onChange(''); }
  }
  keydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') { this.open.set(false); return; }
    if (event.key === 'Enter' && !this.open()) { event.preventDefault(); this.toggle(); }
  }
  @HostListener('window:resize')
  onResize(): void { this.reposition(); }
  @HostListener('document:scroll')
  onScroll(): void { this.reposition(); }
  @HostListener('document:click', ['$event'])
  outsideClick(event: Event): void { if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false); }

  private reposition(): void {
    if (!this.open()) return;
    const input = this.host.nativeElement.querySelector('input');
    if (!input) return;
    const rect = input.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 16);
    const height = 360;
    const below = window.innerHeight - rect.bottom;
    const top = below >= height || below >= rect.top ? rect.bottom + 6 : Math.max(8, rect.top - height - 6);
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    this.calendarPosition.set({ top, left });
  }

  private rebuildCalendar(): void {
    const current = this.month();
    const first = new Date(current.getFullYear(), current.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(current.getFullYear(), current.getMonth(), 1 - offset);
    const today = this.toIso(new Date());
    const result: CalendarDay[] = [];
    for (let index = 0; index < 42; index += 1) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      const iso = this.toIso(date);
      result.push({ date: iso, day: date.getDate(), currentMonth: date.getMonth() === current.getMonth(), today: iso === today });
    }
    this.days.set(result);
    this.monthLabel.set(current.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }));
  }
  private toIso(date: Date): string { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
  private fromIso(value: string): Date { const [year, month, day] = value.split('-').map(Number); return new Date(year, month - 1, day); }
  private toDisplay(value: string): string { if (!value) return ''; const [year, month, day] = value.split('-'); return `${day}/${month}/${year}`; }
  private fromDisplay(value: string): string | null { const match = /^([0-9]{2})\/([0-9]{2})\/([0-9]{4})$/.exec(value.trim()); if (!match) return null; const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])); const iso = this.toIso(date); return date.getFullYear() === Number(match[3]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[1]) ? iso : null; }
  private isValidDate(value: string): boolean { return /^\d{4}-\d{2}-\d{2}$/.test(value) && this.toIso(this.fromIso(value)) === value; }
}
