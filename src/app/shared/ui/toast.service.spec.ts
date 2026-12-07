import { describe, expect, it, vi } from 'vitest';

import { ToastService } from './toast.service';

describe('ToastService', () => {
  it('deduplicates identical visible notifications and allows them after dismissal', () => {
    vi.useFakeTimers();
    const service = new ToastService();

    service.success('Saved', 'The record was saved.');
    service.success('Saved', 'The record was saved.');
    expect(service.toasts()).toHaveLength(1);

    vi.advanceTimersByTime(5000);
    expect(service.toasts()).toHaveLength(0);
    service.success('Saved', 'The record was saved.');
    expect(service.toasts()).toHaveLength(1);
    vi.useRealTimers();
  });

  it('keeps error notifications available for longer than routine success notifications', () => {
    vi.useFakeTimers();
    const service = new ToastService();
    service.error('Failed');
    vi.advanceTimersByTime(5000);
    expect(service.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(3000);
    expect(service.toasts()).toHaveLength(0);
    vi.useRealTimers();
  });
});
