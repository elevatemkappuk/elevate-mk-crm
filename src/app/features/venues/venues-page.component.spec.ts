import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { API_CONFIG } from '../../core/http/api-config';
import { VenuesPageComponent } from './venues-page.component';

describe('VenuesPageComponent', () => {
  let fixture: ComponentFixture<VenuesPageComponent>;
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [VenuesPageComponent], providers: [provideRouter([]), provideHttpClient(), { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } }] }).compileComponents(); fixture = TestBed.createComponent(VenuesPageComponent); });
  it('renders the venue directory heading', () => { expect(fixture.nativeElement.textContent).toContain('Venues'); });
});
