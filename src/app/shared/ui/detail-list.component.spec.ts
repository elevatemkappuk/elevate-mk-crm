import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DetailListComponent } from './detail-list.component';

describe('DetailListComponent', () => {
  let fixture: ComponentFixture<DetailListComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DetailListComponent] });
    fixture = TestBed.createComponent(DetailListComponent);
    fixture.componentRef.setInput('items', [
      { label: 'Official website', value: 'https://example.invalid', href: 'https://example.invalid/' },
      { label: 'Description', value: 'A venue description.' },
    ]);
    fixture.detectChanges();
  });

  it('renders valid external values as safe links while preserving ordinary detail values', () => {
    const link = fixture.nativeElement.querySelector('.detail-link') as HTMLAnchorElement;
    expect(link.href).toBe('https://example.invalid/');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    expect(fixture.nativeElement.textContent).toContain('A venue description.');
  });
});
