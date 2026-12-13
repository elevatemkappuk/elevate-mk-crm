import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CrmDatePickerComponent } from './crm-date-picker.component';

describe('CrmDatePickerComponent', () => {
  let fixture: ComponentFixture<CrmDatePickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CrmDatePickerComponent] }).compileComponents();
    fixture = TestBed.createComponent(CrmDatePickerComponent);
    fixture.detectChanges();
  });

  it('preserves date-only values without timezone conversion', () => {
    fixture.componentInstance.writeValue('2026-12-13');
    fixture.detectChanges();

    expect(CrmDatePickerComponent).toBeTruthy();
    expect((fixture.nativeElement.querySelector('input') as HTMLInputElement).value).toBe('13/12/2026');
    expect(fixture.componentInstance.value()).toBe('2026-12-13');
  });

  it('emits canonical ISO values when a localized date is entered', () => {
    let emitted = '';
    fixture.componentInstance.registerOnChange((value: string) => emitted = value);
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = '04/01/2027';
    input.dispatchEvent(new Event('input'));

    expect(emitted).toBe('2027-01-04');
    expect(fixture.componentInstance.value()).toBe('2027-01-04');
  });
});
