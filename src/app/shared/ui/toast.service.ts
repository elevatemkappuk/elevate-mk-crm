import { Injectable, signal } from '@angular/core';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface Toast {
  readonly id: number;
  readonly tone: ToastTone;
  readonly title: string;
  readonly description?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<readonly Toast[]>([]);
  private nextId = 1;
  private readonly visibleKeys = new Set<string>();

  show(tone: ToastTone, title: string, description?: string, durationMs = 5000): void {
    const key = `${tone}|${title}|${description ?? ''}`;
    if (this.visibleKeys.has(key)) return;
    const toast = { id: this.nextId++, tone, title, description } satisfies Toast;
    this.visibleKeys.add(key);
    this.toasts.update(items => [...items, toast]);
    globalThis.setTimeout(() => this.dismiss(toast.id), durationMs);
  }

  success(title: string, description?: string): void { this.show('success', title, description); }
  info(title: string, description?: string): void { this.show('info', title, description); }
  warning(title: string, description?: string): void { this.show('warning', title, description); }
  error(title: string, description?: string): void { this.show('error', title, description, 8000); }

  dismiss(id: number): void {
    const toast = this.toasts().find(item => item.id === id);
    if (toast) this.visibleKeys.delete(`${toast.tone}|${toast.title}|${toast.description ?? ''}`);
    this.toasts.update(items => items.filter(item => item.id !== id));
  }
}
