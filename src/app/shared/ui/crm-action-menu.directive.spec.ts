import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CrmActionMenuDirective } from './crm-action-menu.directive';

@Component({
  standalone: true,
  imports: [CrmActionMenuDirective],
  template: `<details class="actions-menu"><summary>Actions</summary><div><button type="button">Archive</button></div></details><details class="actions-menu"><summary>Other actions</summary><div></div></details>`,
})
class HostComponent {}

describe('CrmActionMenuDirective', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('keeps trigger aria-expanded in sync and closes on outside click', () => {
    const menus = fixture.nativeElement.querySelectorAll('details') as NodeListOf<HTMLDetailsElement>;
    const trigger = menus[0].querySelector('summary') as HTMLElement;
    menus[0].open = true;
    menus[0].dispatchEvent(new Event('toggle'));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    document.body.click();
    expect(menus[0].open).toBe(false);
  });

  it('closes the previous menu and restores focus on Escape', () => {
    const menus = fixture.nativeElement.querySelectorAll('details') as NodeListOf<HTMLDetailsElement>;
    const firstTrigger = menus[0].querySelector('summary') as HTMLElement;
    menus[0].open = true;
    menus[0].dispatchEvent(new Event('toggle'));
    menus[1].open = true;
    menus[1].dispatchEvent(new Event('toggle'));
    expect(menus[0].open).toBe(false);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menus[1].open).toBe(false);
    expect(document.activeElement).toBe(menus[1].querySelector('summary'));
    expect(firstTrigger.getAttribute('aria-expanded')).toBe('false');
  });
});
