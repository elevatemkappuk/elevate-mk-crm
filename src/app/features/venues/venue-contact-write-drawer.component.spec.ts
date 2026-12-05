import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VenueContactWriteDrawerComponent } from './venue-contact-write-drawer.component';

describe('VenueContactWriteDrawerComponent', () => {
  let fixture: ComponentFixture<VenueContactWriteDrawerComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [VenueContactWriteDrawerComponent] });
    fixture = TestBed.createComponent(VenueContactWriteDrawerComponent);
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
  });

  it('requires a contact name and preserves optional contact fields', () => {
    expect(fixture.componentInstance.canSubmit()).toBe(false);
    const submitted: unknown[] = [];
    fixture.componentInstance.submitted.subscribe(value => submitted.push(value));
    fixture.componentInstance.draft = { ...fixture.componentInstance.draft, name: 'Sarah Mitchell', email: 'sarah@example.com', phone: '+44 20 1234 5678', notes: 'Events enquiries', is_primary: true };
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const name = form.querySelector('[name="name"]') as HTMLInputElement;
    name.value = 'Sarah Mitchell'; name.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.componentInstance.submit(form);
    expect(submitted[0]).toEqual(expect.objectContaining({ name: 'Sarah Mitchell', email: 'sarah@example.com', phone: '+44 20 1234 5678', notes: 'Events enquiries', is_primary: true }));
  });

  it('retains the current primary contact as inline replacement context', () => {
    fixture.componentRef.setInput('currentPrimaryName', 'Existing contact');
    fixture.componentInstance.draft = { ...fixture.componentInstance.draft, name: 'New contact', is_primary: true };
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Clear that primary designation before saving this contact as primary');
  });
});
