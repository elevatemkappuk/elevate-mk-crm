import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConfirmationDialogComponent } from './confirmation-dialog.component';

describe('ConfirmationDialogComponent keyboard interaction', () => {
  let fixture: ComponentFixture<ConfirmationDialogComponent>;
  let opener: HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmationDialogComponent] }).compileComponents();
    opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    fixture = TestBed.createComponent(ConfirmationDialogComponent);
    fixture.componentRef.setInput('title', 'Confirm change');
    fixture.componentRef.setInput('message', 'Apply this change?');
    await render();
  });

  afterEach(() => {
    fixture.destroy();
    opener.remove();
  });

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function open(busy = false): Promise<void> {
    fixture.componentRef.setInput('busy', busy);
    fixture.componentRef.setInput('open', true);
    await render();
  }

  function button(kind: 'primary' | 'secondary'): HTMLButtonElement {
    return fixture.nativeElement.querySelector(`.button-${kind}`);
  }

  function key(target: HTMLElement, value: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: value, shiftKey, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  }

  it('focuses confirmation, wraps Tab in both directions, and contains outside focus', async () => {
    await open();
    expect(document.activeElement).toBe(button('primary'));
    expect(key(button('primary'), 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(button('secondary'));
    key(button('secondary'), 'Tab', true);
    expect(document.activeElement).toBe(button('primary'));
    opener.focus();
    expect(document.activeElement).toBe(button('primary'));
  });

  it('emits the existing confirmation and Escape cancellation events without closing itself', async () => {
    let confirmed = 0;
    let cancelled = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    await open();
    button('primary').click();
    key(button('primary'), 'Escape');
    expect(confirmed).toBe(1);
    expect(cancelled).toBe(1);
    expect(fixture.componentInstance.open()).toBe(true);
  });

  it('supports an explicit action icon without changing shared destructive styling', async () => {
    const trashPath = 'M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3';
    fixture.componentRef.setInput('actionVariant', 'destructive');
    fixture.componentRef.setInput('actionIconPath', trashPath);
    await open();
    expect(button('primary').classList.contains('crm-button--destructive')).toBe(true);
    expect(button('primary').querySelector('svg path')?.getAttribute('d')).toBe(trashPath);
  });

  it('uses a trash icon and focuses Cancel for destructive confirmations', async () => {
    fixture.componentRef.setInput('actionVariant', 'destructive');
    await open();
    expect(document.activeElement).toBe(button('secondary'));
    expect(button('primary').querySelector('svg path')?.getAttribute('d')).toContain('M4 7h16');
  });

  it('renders emphasized confirmation message parts as text', async () => {
    fixture.componentRef.setInput('messageParts', { before: 'Remove ', emphasis: '<Agenda item>', after: ' from this agenda?' });
    await open();
    const emphasis = fixture.nativeElement.querySelector('p strong') as HTMLElement;
    expect(emphasis.textContent).toBe('<Agenda item>');
    expect(emphasis.querySelector('script')).toBeNull();
  });

  it('renders the recognised four-item context as a compact summary with a status badge', async () => {
    fixture.componentRef.setInput('contextItems', [
      { label: 'Sponsor', value: 'Historical Sponsor' },
      { label: 'Event', value: 'Completed Event' },
      { label: 'Event date', value: '8 Dec 2026, 21:00 GMT', accessibleValue: 'Full Event timezone: Europe/London.' },
      { label: 'Recognition status', value: 'Authorised' },
    ]);
    fixture.componentRef.setInput('requireReason', true);
    await open();
    expect(fixture.nativeElement.querySelector('.context-summary--compact')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-status-badge')?.textContent).toContain('Authorised');
    expect(fixture.nativeElement.querySelector('.visually-hidden')?.textContent).toContain('Europe/London');
    expect(fixture.nativeElement.querySelector('textarea')?.getAttribute('rows')).toBe('3');
  });

  it('renders the unsaved-changes preset with neutral discard, primary continue, warning icon and safe focus', async () => {
    fixture.componentRef.setInput('preset', 'unsaved-changes');
    fixture.componentRef.setInput('actionVariant', 'destructive');
    await open();
    const dialog: HTMLElement = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog.querySelector('h2')?.textContent?.trim()).toBe('Discard unsaved changes?');
    expect(dialog.querySelector('p')?.textContent?.trim()).toBe('You have unsaved changes. If you leave now, your changes will be lost.');
    expect(button('secondary').textContent?.trim()).toBe('Discard changes');
    expect(button('secondary').classList.contains('crm-button--neutral')).toBe(true);
    expect(button('primary').textContent?.trim()).toBe('Continue editing');
    expect(button('primary').classList.contains('crm-button--primary')).toBe(true);
    expect(button('primary').querySelector('svg')).toBeNull();
    expect(dialog.querySelector('.dialog-heading-icon')).not.toBeNull();
    expect(document.activeElement).toBe(button('primary'));

    let discarded = 0;
    let continued = 0;
    fixture.componentInstance.discardRequested.subscribe(() => discarded++);
    fixture.componentInstance.continueEditing.subscribe(() => continued++);
    button('secondary').click();
    button('primary').click();
    expect(discarded).toBe(1);
    expect(continued).toBe(1);
  });

  it('treats Escape and backdrop dismissal as Continue editing in the unsaved-changes preset', async () => {
    fixture.componentRef.setInput('preset', 'unsaved-changes');
    let discarded = 0;
    let continued = 0;
    fixture.componentInstance.discardRequested.subscribe(() => discarded++);
    fixture.componentInstance.continueEditing.subscribe(() => continued++);
    await open();
    key(button('primary'), 'Escape');
    fixture.nativeElement.querySelector('.backdrop').click();
    expect(discarded).toBe(0);
    expect(continued).toBe(2);
  });

  it('keeps focus in a busy dialog and blocks confirmation and all cancellation paths', async () => {
    let confirmed = 0;
    let cancelled = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    await open();
    fixture.componentRef.setInput('busy', true);
    await render();
    const dialog: HTMLElement = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(document.activeElement).toBe(dialog);
    expect(key(dialog, 'Tab').defaultPrevented).toBe(true);
    key(dialog, 'Escape');
    button('secondary').click();
    button('primary').click();
    fixture.nativeElement.querySelector('.backdrop').click();
    expect(confirmed).toBe(0);
    expect(cancelled).toBe(0);
    fixture.componentRef.setInput('busy', false);
    await render();
    expect(document.activeElement).toBe(button('primary'));
  });

  it('holds initial focus on the container when opened busy', async () => {
    await open(true);
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('[role="dialog"]'));
  });

  it('restores focus after close and after removal while open', async () => {
    await open();
    fixture.componentRef.setInput('open', false);
    await render();
    expect(document.activeElement).toBe(opener);
    await open();
    fixture.destroy();
    expect(document.activeElement).toBe(opener);
  });

  it('can close safely when the opener has been removed', async () => {
    await open();
    opener.remove();
    fixture.componentRef.setInput('open', false);
    await render();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });
});
