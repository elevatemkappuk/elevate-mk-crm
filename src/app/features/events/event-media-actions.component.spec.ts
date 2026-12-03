import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventMediaActionsComponent } from './event-media-actions.component';

describe('EventMediaActionsComponent', () => {
  let fixture: ComponentFixture<EventMediaActionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventMediaActionsComponent] }).compileComponents();
    fixture = TestBed.createComponent(EventMediaActionsComponent);
    fixture.componentRef.setInput('label', 'Cover image');
    fixture.detectChanges();
  });

  it('provides an accessible preview icon and hides management actions without permission', () => {
    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(1);
    expect(buttons[0].getAttribute('aria-label')).toBe('Preview Cover image');
    expect(buttons[0].title).toBe('Preview Cover image');
  });

  it('shows the same edit and destructive remove icon actions when management is allowed', () => {
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(3);
    expect(buttons[1].getAttribute('aria-label')).toBe('Edit details for Cover image');
    expect(buttons[2].classList.contains('crm-button--destructive-outline')).toBe(true);
    expect(buttons[2].getAttribute('aria-label')).toBe('Remove Cover image');
  });

  it('forwards preview, edit and remove actions', () => {
    const actions: string[] = [];
    fixture.componentInstance.previewRequested.subscribe(() => actions.push('preview'));
    fixture.componentInstance.editRequested.subscribe(() => actions.push('edit'));
    fixture.componentInstance.removeRequested.subscribe(() => actions.push('remove'));
    fixture.componentRef.setInput('canManage', true);
    fixture.detectChanges();
    (fixture.nativeElement.querySelectorAll('button')[0] as HTMLButtonElement).click();
    (fixture.nativeElement.querySelectorAll('button')[1] as HTMLButtonElement).click();
    (fixture.nativeElement.querySelectorAll('button')[2] as HTMLButtonElement).click();
    expect(actions).toEqual(['preview', 'edit', 'remove']);
  });
});
