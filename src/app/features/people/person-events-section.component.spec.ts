import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PersonEventsSectionComponent } from './person-events-section.component';

describe('PersonEventsSectionComponent', () => { let fixture: ComponentFixture<PersonEventsSectionComponent>; beforeEach(async () => { await TestBed.configureTestingModule({ imports: [PersonEventsSectionComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents(); fixture = TestBed.createComponent(PersonEventsSectionComponent); fixture.componentRef.setInput('personId', 4); fixture.detectChanges(); }); it('creates without exposing credential material', () => { expect(fixture.componentInstance).toBeTruthy(); expect(fixture.nativeElement.textContent).not.toContain('ciphertext'); }); it('does not read the required Person input during construction', () => { const created = TestBed.createComponent(PersonEventsSectionComponent); expect(created.componentInstance).toBeTruthy(); }); });
