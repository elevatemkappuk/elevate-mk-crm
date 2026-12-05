import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { CrmClickableRowDirective } from './crm-clickable-row.directive';

@Component({
  standalone: true,
  imports: [CrmClickableRowDirective],
  template: `<table><tbody><tr [crmClickableRow]="['/events', 7]" aria-label="Open event"><td class="target">Event</td><td><button type="button">Action</button></td></tr><tr [crmClickableRow]="['/events', 8]" [crmClickableRowEnabled]="false"><td>Restricted</td></tr></tbody></table>`,
})
class HostComponent {}

describe('CrmClickableRowDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    navigate = vi.fn(() => Promise.resolve(true));
    await TestBed.configureTestingModule({ imports: [HostComponent], providers: [{ provide: Router, useValue: { navigate } }] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('navigates when the row body is clicked or activated from the keyboard', () => {
    const row = fixture.nativeElement.querySelector('tr') as HTMLTableRowElement;
    row.querySelector('.target')?.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    row.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    expect(navigate).toHaveBeenCalledWith(['/events', 7], { queryParams: undefined });
    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it('does not steal events from embedded controls or disabled rows', () => {
    const rows = fixture.nativeElement.querySelectorAll('tr') as NodeListOf<HTMLTableRowElement>;
    rows[0].querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    rows[1].querySelector('td')?.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    expect(navigate).not.toHaveBeenCalled();
    expect(rows[1].getAttribute('tabindex')).toBeNull();
  });
});
