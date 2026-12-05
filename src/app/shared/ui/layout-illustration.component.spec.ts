import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LayoutIllustrationComponent } from './layout-illustration.component';

@Component({ imports: [LayoutIllustrationComponent], template: '<app-layout-illustration [identifier]="identifier()" [compact]="compact()" />' })
class HostComponent { identifier = signal<string | null>('theatre'); compact = signal(false); }

describe('LayoutIllustrationComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  beforeEach(async () => { await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents(); fixture = TestBed.createComponent(HostComponent); fixture.detectChanges(); });

  it('renders a supported arrangement without external assets', () => {
    expect(fixture.nativeElement.querySelector('.stage')).not.toBeNull();
  });

  it('supports a compact fixed-size catalogue thumbnail', () => {
    fixture.componentInstance.compact.set(true); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.illustration--compact')).not.toBeNull();
  });

  it('renders the neutral fallback for unknown identifiers', () => {
    fixture.componentInstance.identifier.set('future_identifier'); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.table')).not.toBeNull();
  });
});
