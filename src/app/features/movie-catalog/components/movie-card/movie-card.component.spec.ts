import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Movie } from '../../../../core/models/movie.model';
import { MovieCardComponent } from './movie-card.component';

const makeMovie = (overrides: Partial<Movie> = {}): Movie => ({
  id: 'movie-1',
  title: 'Test Movie',
  year: 2020,
  directors: ['Director'],
  releaseDate: '2020-06-01T00:00:00Z',
  rating: 7.4,
  genres: ['Action', 'Drama', 'Thriller', 'Adventure'],
  posterUrl: 'https://example.com/poster.jpg',
  plot: 'A test plot.',
  rank: 100,
  runningTimeSeconds: 7200,
  actors: ['Actor One'],
  ...overrides,
});

describe('MovieCardComponent', () => {
  it('renders movie details, poster, rating, and at most three genres', async () => {
    await TestBed.configureTestingModule({ imports: [MovieCardComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieCardComponent);
    fixture.componentRef.setInput('movie', makeMovie());
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.movie-card')?.getAttribute('aria-label')).toBe(
      'View details for Test Movie, 2020',
    );
    expect(element.querySelector('.poster')?.getAttribute('src')).toBe(
      'https://example.com/poster.jpg',
    );
    expect(element.querySelector('.movie-year')?.textContent?.trim()).toBe('2020');
    expect(element.querySelector('.movie-title')?.textContent?.trim()).toBe('Test Movie');
    expect([...element.querySelectorAll('.genre-list span')].map((node) => node.textContent?.trim())).toEqual([
      'Action',
      'Drama',
      'Thriller',
    ]);
    expect(element.querySelector('.rating-value')?.textContent?.trim()).toBe('7.4');
  });

  it('uses the fallback poster when there is no poster URL or the image fails', async () => {
    await TestBed.configureTestingModule({ imports: [MovieCardComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieCardComponent);
    fixture.componentRef.setInput('movie', makeMovie({ posterUrl: null }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.poster-fallback')).toBeTruthy();

    fixture.componentRef.setInput('movie', makeMovie());
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.poster').dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.poster')).toBeNull();
    expect(fixture.nativeElement.querySelector('.poster-fallback')).toBeTruthy();
  });

  it('omits a missing rating, wraps accent colors, and emits the selected movie', async () => {
    await TestBed.configureTestingModule({ imports: [MovieCardComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MovieCardComponent);
    const selected: Movie[] = [];
    const expected = makeMovie({ rating: null });
    fixture.componentRef.setInput('movie', expected);
    fixture.componentRef.setInput('accentIndex', 5);
    fixture.componentInstance.selected.subscribe((movie) => selected.push(movie));
    fixture.detectChanges();

    const card: HTMLButtonElement = fixture.nativeElement.querySelector('.movie-card');
    expect(fixture.nativeElement.querySelector('.rating')).toBeNull();
    expect(card.style.getPropertyValue('--card-accent')).toBe('#fe797b');
    card.click();
    expect(selected).toEqual([expected]);
  });
});
