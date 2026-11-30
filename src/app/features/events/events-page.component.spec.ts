import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EventsPageComponent } from './events-page.component';

describe('EventsPageComponent', () => {
  let fixture: ComponentFixture<EventsPageComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EventsPageComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
    fixture = TestBed.createComponent(EventsPageComponent);
  });
  it('creates', () => expect(fixture.componentInstance).toBeTruthy());
});
