import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Movie } from '../../../../core/models/movie.model';

const ACCENTS = ['#fe797b', '#ffb750', '#90e969', '#36cedc', '#a687cb'];

@Component({
  selector: 'app-movie-card',
  imports: [DecimalPipe],
  templateUrl: './movie-card.component.html',
  styleUrl: './movie-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovieCardComponent {
  readonly movie = input.required<Movie>();
  readonly accentIndex = input(0);
  readonly selected = output<Movie>();
  protected readonly imageFailed = signal(false);
  protected readonly accent = computed(() => ACCENTS[this.accentIndex() % ACCENTS.length]);

  protected onImageError(): void {
    this.imageFailed.set(true);
  }

  protected openMovie(): void {
    this.selected.emit(this.movie());
  }
}
