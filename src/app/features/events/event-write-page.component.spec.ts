import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EventWritePageComponent } from './event-write-page.component';

describe('EventWritePageComponent', () => {
  let fixture: ComponentFixture<EventWritePageComponent>;
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [EventWritePageComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents(); fixture = TestBed.createComponent(EventWritePageComponent); });
  it('creates', () => expect(fixture.componentInstance).toBeTruthy());
  it('keeps the discard confirmation when cancelling a dirty editor', () => {
    const page = fixture.componentInstance;
    page.form.markAsDirty();
    page.cancel();
    expect(page.discardOpen()).toBe(true);
  });
});
