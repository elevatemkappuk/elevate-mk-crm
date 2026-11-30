import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { EventDetailPageComponent } from './event-detail-page.component';

describe('EventDetailPageComponent', () => { let fixture: ComponentFixture<EventDetailPageComponent>; beforeEach(async () => { await TestBed.configureTestingModule({ imports: [EventDetailPageComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents(); fixture = TestBed.createComponent(EventDetailPageComponent); }); it('creates', () => expect(fixture.componentInstance).toBeTruthy()); });
