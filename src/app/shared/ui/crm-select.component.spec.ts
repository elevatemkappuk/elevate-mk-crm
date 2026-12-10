import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CrmSelectComponent } from './crm-select.component';

describe('CrmSelectComponent', () => {
  let fixture: ComponentFixture<CrmSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CrmSelectComponent] }).compileComponents();
    fixture = TestBed.createComponent(CrmSelectComponent);
    fixture.componentRef.setInput('id', 'status');
    fixture.componentRef.setInput('options', [{ value: 'PRIVATE', label: 'Private' }]);
    fixture.detectChanges();
  });

  it('renders the CRM select and emits the selected value', () => {
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    let selected = '';
    fixture.componentInstance.valueChanged.subscribe(value => selected = value);
    select.value = 'PRIVATE';
    select.dispatchEvent(new Event('change'));

    expect(select.classList.contains('crm-control')).toBe(true);
    expect(select.classList.contains('crm-select__control')).toBe(true);
    expect(fixture.nativeElement.querySelector('.crm-select__chevron')).not.toBeNull();
    expect(selected).toBe('PRIVATE');
  });

  it('applies an initial value after options are rendered', () => {
    fixture.componentRef.setInput('value', 'PRIVATE');
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('select') as HTMLSelectElement).value).toBe('PRIVATE');
  });
});
