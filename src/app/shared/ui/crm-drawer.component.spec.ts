import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CrmDrawerComponent } from './crm-drawer.component';

@Component({
  standalone: true,
  imports: [CrmDrawerComponent],
  template: `<app-crm-drawer title="Test drawer"><form (submit)="$event.preventDefault(); submitted = true"><input name="value" /><div drawerFooter class="drawer-test-actions"><button type="submit">Save</button></div></form></app-crm-drawer>`,
})
class DrawerHostComponent {
  submitted = false;
}

describe('CrmDrawerComponent', () => {
  let fixture: ComponentFixture<DrawerHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DrawerHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(DrawerHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('projects nested footer actions into the fixed footer and preserves form submission', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.body .drawer-test-actions')).toBeNull();
    const actions = element.querySelector('.footer-content .drawer-test-actions') as HTMLElement;
    const form = element.querySelector('form') as HTMLFormElement;
    const submit = actions.querySelector('button[type="submit"]') as HTMLButtonElement;

    expect(actions).not.toBeNull();
    expect(form.id).toBeTruthy();
    expect(submit.getAttribute('form')).toBe(form.id);

    submit.click();
    expect(fixture.componentInstance.submitted).toBe(true);
  });
});
