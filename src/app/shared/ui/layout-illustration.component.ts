import { Component, input } from '@angular/core';

@Component({
  selector: 'app-layout-illustration',
  templateUrl: './layout-illustration.component.html',
  styleUrl: './layout-illustration.component.css',
})
export class LayoutIllustrationComponent {
  readonly identifier = input<string | null | undefined>(null);
  readonly label = input('Seating arrangement');
  readonly compact = input(false);
}
