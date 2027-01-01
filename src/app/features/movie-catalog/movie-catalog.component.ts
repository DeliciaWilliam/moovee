import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { Movie } from '../../core/models/movie.model';
import { MovieDataService } from '../../core/services/movie-data.service';
import { AutoLoadMoreDirective } from '../../shared/directives/auto-load-more.directive';
import { MovieCardComponent } from './components/movie-card/movie-card.component';
import { MovieDetailsDialogComponent } from './components/movie-details-dialog/movie-details-dialog.component';
import { searchMoviesByTitle } from './movie-query';

type ViewState = 'loading' | 'ready' | 'error';
const PAGE_SIZE = 24;

@Component({
  selector: 'app-movie-catalog',
  imports: [AutoLoadMoreDirective, MovieCardComponent, MovieDetailsDialogComponent],
  templateUrl: './movie-catalog.component.html',
  styleUrl: './movie-catalog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovieCatalogComponent {
  private readonly movieData = inject(MovieDataService);
  private readonly destroyRef = inject(DestroyRef);
  private activeRequest: Subscription | null = null;
  private searchStartTop = 0;
  private searchTargetTop = 6;

  @ViewChild('searchPlaceholder')
  private searchPlaceholder?: ElementRef<HTMLElement>;

  protected readonly state = signal<ViewState>('loading');
  protected readonly movies = signal<readonly Movie[]>([]);
  protected readonly totalMovies = signal(0);
  protected readonly selectedMovie = signal<Movie | null>(null);
  protected readonly query = signal('');
  protected readonly floatingSearchTop = signal<number | null>(null);
  protected readonly visibleCount = signal(PAGE_SIZE);
  protected readonly isLoadingMore = signal(false);
  protected readonly loadError = signal('');
  protected readonly loadMoreError = signal('');

  protected readonly filteredMovies = computed(() => {
    return searchMoviesByTitle(this.movies(), this.query());
  });

  protected readonly visibleMovies = computed(() =>
    this.filteredMovies().slice(0, this.visibleCount()),
  );
  protected readonly hasMoreMovies = computed(
    () => this.visibleCount() < this.totalMovies(),
  );

  constructor() {
    this.loadMovies();
    afterNextRender(() => this.measureSearchPosition());
    this.destroyRef.onDestroy(() => this.activeRequest?.unsubscribe());
  }

  protected onSearchInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    this.query.set(target.value);
    this.loadMovies(0, target.value);
  }

  protected onCatalogScroll(event: Event): void {
    const scrollRoot = event.target;
    if (!(scrollRoot instanceof HTMLElement)) return;
    this.floatingSearchTop.set(
      Math.max(this.searchTargetTop, this.searchStartTop - scrollRoot.scrollTop),
    );
  }

  @HostListener('window:resize')
  protected onViewportResize(): void {
    this.measureSearchPosition();
  }

  protected loadMore(): void {
    if (!this.hasMoreMovies() || this.isLoadingMore()) return;
    this.isLoadingMore.set(true);
    this.loadMovies(this.visibleCount(), this.query());
  }

  protected selectMovie(movie: Movie): void {
    this.selectedMovie.set(movie);
  }

  protected closeDetails(): void {
    this.selectedMovie.set(null);
  }

  protected retry(): void {
    this.loadMovies();
  }

  private loadMovies(offset = 0, query = this.query()): void {
    this.activeRequest?.unsubscribe();
    const isFirstPage = offset === 0;
    if (isFirstPage) {
      this.state.set('loading');
      this.loadError.set('');
      this.loadMoreError.set('');
      this.isLoadingMore.set(false);
      this.movies.set([]);
      this.visibleCount.set(0);
      this.totalMovies.set(0);
    } else {
      this.loadMoreError.set('');
    }

    this.activeRequest = this.movieData
      .getMovies({ offset, limit: PAGE_SIZE, query })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.movies.update((current) =>
            isFirstPage ? page.items : [...current, ...page.items],
          );
          this.totalMovies.set(page.total);
          this.visibleCount.set(offset + page.items.length);
          this.isLoadingMore.set(false);
          this.state.set('ready');
        },
        error: () => {
          this.isLoadingMore.set(false);
          if (isFirstPage) {
            this.loadError.set(
              'We could not load the movie collection. Check your connection and try again.',
            );
            this.state.set('error');
          } else {
            this.loadMoreError.set('We could not load more movies. Try again.');
          }
        },
      });
  }

  private measureSearchPosition(): void {
    const placeholder = this.searchPlaceholder?.nativeElement;
    if (!placeholder) return;
    const scrollRoot = placeholder.closest('[data-scroll-container]') as HTMLElement | null;
    const scrollTop = scrollRoot?.scrollTop ?? 0;
    this.searchStartTop = placeholder.getBoundingClientRect().top + scrollTop;
    this.searchTargetTop = window.innerWidth <= 520 ? 8 : 6;
    this.floatingSearchTop.set(Math.max(this.searchTargetTop, this.searchStartTop - scrollTop));
  }
}
