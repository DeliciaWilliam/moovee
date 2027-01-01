import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Movie } from '../../../../core/models/movie.model';
import { MovieDetailsDialogComponent } from './movie-details-dialog.component';

const makeMovie = (overrides: Partial<Movie> = {}): Movie => ({
  id: 'movie-1',
  title: 'Test Movie',
  year: 2020,
  directors: ['Director One', 'Director Two'],
  releaseDate: '2020-06-01T00:00:00Z',
  rating: 7.4,
  genres: ['Action', 'Drama'],
  posterUrl: 'https://example.com/poster.jpg',
  plot: 'A test plot.',
  rank: 100,
  runningTimeSeconds: 3660,
  actors: ['Actor One', 'Actor Two'],
  ...overrides,
});

describe('MovieDetailsDialogComponent', () => {
  it('renders movie metadata, release date, runtime, genres, and poster', async () => {
    await TestBed.configureTestingModule({ imports: [MovieDetailsDialogComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieDetailsDialogComponent);
    fixture.componentRef.setInput('movie', makeMovie());
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('[role="dialog"]')?.getAttribute('aria-modal')).toBe('true');
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Test Movie');
    expect(element.querySelector('.details-poster img')?.getAttribute('src')).toBe(
      'https://example.com/poster.jpg',
    );
    expect(element.querySelector('.details-year')?.textContent).toContain('2020');
    expect(element.querySelector('.details-rating')?.textContent).toContain('7.4');
    expect(element.querySelector('.plot')?.textContent).toContain('A test plot.');
    expect(element.querySelector('.details-genres')?.textContent).toContain('Action');
    expect(element.querySelector('.metadata')?.textContent).toContain('Directors');
    expect(element.querySelector('.metadata')?.textContent).toContain('Director One, Director Two');
    expect(element.querySelector('.metadata')?.textContent).toContain('Actor One, Actor Two');
    expect(element.querySelector('.metadata')?.textContent).toContain('1h 1m');
  });

  it('shows fallbacks for missing metadata and does not render an absent rating', async () => {
    await TestBed.configureTestingModule({ imports: [MovieDetailsDialogComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieDetailsDialogComponent);
    fixture.componentRef.setInput(
      'movie',
      makeMovie({
        directors: [],
        releaseDate: 'not-a-date',
        rating: null,
        genres: [],
        posterUrl: null,
        plot: null,
        runningTimeSeconds: null,
        actors: [],
      }),
    );
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.details-poster-fallback')).toBeTruthy();
    expect(element.querySelector('.details-rating')).toBeNull();
    expect(element.querySelector('.details-year')?.textContent).toContain('Release date unavailable');
    expect(element.querySelector('.plot')?.textContent).toContain('Plot summary unavailable.');
    expect(element.querySelector('.metadata')?.textContent).toContain('Unavailable');
    expect(element.querySelector('.metadata')?.textContent).toContain('Runtime unavailable');
  });

  it('formats a runtime shorter than an hour in minutes', async () => {
    await TestBed.configureTestingModule({ imports: [MovieDetailsDialogComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieDetailsDialogComponent);
    fixture.componentRef.setInput('movie', makeMovie({ runningTimeSeconds: 90 }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.metadata')?.textContent).toContain('2m');
  });

  it('closes from the close button or backdrop, but not from dialog content', async () => {
    await TestBed.configureTestingModule({ imports: [MovieDetailsDialogComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieDetailsDialogComponent);
    fixture.componentRef.setInput('movie', makeMovie());
    const closeEvents: number[] = [];
    fixture.componentInstance.closed.subscribe(() => closeEvents.push(closeEvents.length + 1));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.details-dialog').click();
    expect(closeEvents).toHaveLength(0);
    fixture.nativeElement.querySelector('.close-button').click();
    expect(closeEvents).toHaveLength(1);
    fixture.nativeElement.querySelector('.dialog-backdrop').click();
    expect(closeEvents).toHaveLength(2);
  });

  it('closes on Escape and falls back when the poster image fails', async () => {
    await TestBed.configureTestingModule({ imports: [MovieDetailsDialogComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieDetailsDialogComponent);
    fixture.componentRef.setInput('movie', makeMovie());
    let closeCount = 0;
    fixture.componentInstance.closed.subscribe(() => closeCount++);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closeCount).toBe(1);

    fixture.nativeElement.querySelector('.details-poster img').dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.details-poster img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.details-poster-fallback')).toBeTruthy();
  });
});
