import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { signal, WritableSignal } from '@angular/core';
import { vi } from 'vitest';

import { StaffAccessService } from '../../core/auth/staff-access.service';
import { EventsService } from '../../core/events/events.service';
import { EventSeriesPageComponent } from './event-series-page.component';

describe('EventSeriesPageComponent', () => {
  let fixture: ComponentFixture<EventSeriesPageComponent>;
  let service: { listSeries: ReturnType<typeof vi.fn>; listCategories: ReturnType<typeof vi.fn>; listTags: ReturnType<typeof vi.fn> };
  let accessStatus: WritableSignal<'ready' | 'forbidden'>;
  let pendingSeries: Subject<unknown>;

  beforeEach(async () => {
    accessStatus = signal<'ready' | 'forbidden'>('ready');
    pendingSeries = new Subject<unknown>();
    service = {
      listSeries: vi.fn(() => pendingSeries.asObservable()),
      listCategories: vi.fn(() => of([])),
      listTags: vi.fn(() => of([])),
    };
    await TestBed.configureTestingModule({
      imports: [EventSeriesPageComponent],
      providers: [
        provideRouter([]),
        { provide: EventsService, useValue: service },
        { provide: StaffAccessService, useValue: { status: () => accessStatus(), hasCapability: (code: string) => code === 'EVENTS_READ' && accessStatus() === 'ready' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EventSeriesPageComponent);
    fixture.detectChanges();
  });

  it('retains server pagination metadata and sends page and classification filters', () => {
    const page = fixture.componentInstance;
    pendingSeries.next({ count: 51, next: '/event-series/?page=2', previous: null, results: [] });
    expect(page.response()).toMatchObject({ count: 51, next: '/event-series/?page=2' });
    expect(page.totalPages()).toBe(3);
    page.categoryIds.set([7]);
    page.tagIds.set([9]);
    page.goToPage(2);
    expect(service.listSeries).toHaveBeenLastCalledWith({ categories: [7], tags: [9], page: 2, page_size: 25 });
  });

  it('does not repopulate protected series state from a late response after revocation', () => {
    const page = fixture.componentInstance;
    accessStatus.set('forbidden');
    fixture.detectChanges();
    pendingSeries.next({ count: 1, next: null, previous: null, results: [{ id: 8, title: 'Restricted series' }] });
    expect(page.series()).toEqual([]);
    expect(page.response()).toBeNull();
  });

  it('reloads the paged series and catalogues after read access recovers', async () => {
    const page = fixture.componentInstance;
    accessStatus.set('forbidden');
    fixture.detectChanges();
    await fixture.whenStable();
    accessStatus.set('ready');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(service.listSeries).toHaveBeenCalledTimes(2);
    pendingSeries.next({ count: 1, next: null, previous: null, results: [{ id: 8, title: 'Recovered series', tags: [] }] });
    expect(page.series()[0]?.title).toBe('Recovered series');
  });
});
