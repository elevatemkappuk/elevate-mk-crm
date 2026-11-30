import '@angular/compiler';

import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { API_CONFIG } from '../http/api-config';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;
  let http: HttpTestingController;
  const apiBaseUrl = 'http://localhost:8000/api/v1';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_CONFIG, useValue: { apiBaseUrl } }],
    });
    service = TestBed.inject(EventsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('opens a directory event using its numeric database id', () => {
    let receivedId: number | undefined;
    service.get(2).subscribe(event => { receivedId = event.id; });
    const request = http.expectOne(`${apiBaseUrl}/events/2/`);
    expect(request.request.method).toBe('GET');
    request.flush({ id: 2, name: 'Imported event' });
    expect(receivedId).toBe(2);
  });
});
