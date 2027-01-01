import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, HostListener, input, output, signal } from '@angular/core';
import { Movie } from '../../../../core/models/movie.model';

@Component({
  selector: 'app-movie-details-dialog',
  imports: [DecimalPipe],
  templateUrl: './movie-details-dialog.component.html',
  styleUrl: './movie-details-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovieDetailsDialogComponent {
  readonly movie = input.required<Movie>();
  readonly closed = output<void>();
  protected readonly imageFailed = signal(false);

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closed.emit();
  }

  protected close(): void {
    this.closed.emit();
  }

  protected onImageError(): void {
    this.imageFailed.set(true);
  }

  protected formatRuntime(seconds: number | null): string {
    if (seconds === null) return 'Runtime unavailable';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  }

  protected formatReleaseDate(value: string | null): string {
    if (!value) return 'Release date unavailable';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Release date unavailable'
      : new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date);
  }
}
