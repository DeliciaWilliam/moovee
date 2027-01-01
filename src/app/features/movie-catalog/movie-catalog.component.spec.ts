import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Movie, MoviePage, MoviePageRequest } from '../../core/models/movie.model';
import { MovieDataService } from '../../core/services/movie-data.service';
import { MovieCatalogComponent } from './movie-catalog.component';
import { searchMoviesByTitle } from './movie-query';

const makeMovie = (index: number, year = 2020): Movie => ({
  id: `movie-${index}`,
  title: `Film ${index}`,
  year,
  directors: ['Director'],
  releaseDate: '2020-06-01T00:00:00Z',
  rating: 7.5,
  genres: ['Drama'],
  posterUrl: null,
  plot: 'Plot',
  rank: index,
  runningTimeSeconds: 7200,
  actors: ['Actor'],
});

const pageFor = (movies: readonly Movie[], request: MoviePageRequest): MoviePage => {
  const matches = searchMoviesByTitle(movies, request.query);
  return {
    items: matches.slice(request.offset, request.offset + request.limit),
    total: matches.length,
    offset: request.offset,
    limit: request.limit,
  };
};

const createApiMock = (movies: readonly Movie[]) => ({
  getMovies: vi.fn((request: MoviePageRequest) => of(pageFor(movies, request))),
});

class IntersectionObserverMock {
  static instances: IntersectionObserverMock[] = [];
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    IntersectionObserverMock.instances.push(this);
  }
}

describe('MovieCatalogComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    IntersectionObserverMock.instances = [];
  });

  it('renders fetched movies sorted newest first and filters by title input', async () => {
    const api = createApiMock([makeMovie(1, 2018), { ...makeMovie(2, 2022), title: 'Annie' }]);
    await TestBed.configureTestingModule({
      imports: [MovieCatalogComponent],
      providers: [{ provide: MovieDataService, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovieCatalogComponent);
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('app-movie-card')).toHaveLength(2);
    expect(element.querySelector('app-movie-card')?.textContent).toContain('Annie');
    const search = element.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'Film 1';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element.querySelectorAll('app-movie-card')).toHaveLength(1);
    expect(element.querySelector('app-movie-card')?.textContent).toContain('Film 1');
    expect(api.getMovies).toHaveBeenLastCalledWith({ offset: 0, limit: 24, query: 'Film 1' });
  });

  it('shows a loading state until the data stream emits', async () => {
    const response = new Subject<MoviePage>();
    const getMovies = vi.fn(() => response.asObservable());
    await TestBed.configureTestingModule({
      imports: [MovieCatalogComponent],
      providers: [{ provide: MovieDataService, useValue: { getMovies } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovieCatalogComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain(
      'Finding the good stuff',
    );

    response.next(pageFor([makeMovie(1)], { offset: 0, limit: 24, query: '' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-movie-card')).toBeTruthy();
  });

  it('shows an error and retries the failed request', async () => {
    const getMovies = vi
      .fn<(request: MoviePageRequest) => Observable<MoviePage>>()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockImplementation((request) => of(pageFor([makeMovie(1)], request)));
    await TestBed.configureTestingModule({
      imports: [MovieCatalogComponent],
      providers: [{ provide: MovieDataService, useValue: { getMovies } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovieCatalogComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      'could not load',
    );

    (fixture.nativeElement.querySelector('.action-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(getMovies).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('app-movie-card')).toBeTruthy();
  });

  it('opens and closes the selected movie details', async () => {
    await TestBed.configureTestingModule({
      imports: [MovieCatalogComponent],
      providers: [{ provide: MovieDataService, useValue: createApiMock([makeMovie(1)]) }],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovieCatalogComponent);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.movie-card') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();
    (fixture.nativeElement.querySelector('.close-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('requests the next server page and resets pagination when the title query changes', async () => {
    vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);
    const movies = Array.from({ length: 49 }, (_, index) => makeMovie(index));
    const api = createApiMock(movies);
    await TestBed.configureTestingModule({
      imports: [MovieCatalogComponent],
      providers: [{ provide: MovieDataService, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovieCatalogComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as any;

    component.loadMore();
    fixture.detectChanges();
    expect(component.visibleCount()).toBe(48);
    expect(component.isLoadingMore()).toBe(false);
    expect(api.getMovies).toHaveBeenLastCalledWith({ offset: 24, limit: 24, query: '' });

    component.loadMore();
    expect(component.visibleCount()).toBe(49);
    component.loadMore();
    expect(api.getMovies).toHaveBeenCalledTimes(3);
    const search = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'Film 1';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.isLoadingMore()).toBe(false);
    expect(component.visibleCount()).toBe(11);
    expect(fixture.nativeElement.querySelectorAll('app-movie-card')).toHaveLength(11);
    expect(api.getMovies).toHaveBeenLastCalledWith({ offset: 0, limit: 24, query: 'Film 1' });

    search.value = 'none';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-title')?.textContent).toContain('No films found');
    component.loadMore();
    expect(component.isLoadingMore()).toBe(false);
    search.value = 'Film 1';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    component.loadMore();
    expect(component.visibleCount()).toBe(11);
    expect(component.isLoadingMore()).toBe(false);
    fixture.destroy();
  });

  it('ignores non-input events and invalid scroll targets, and remeasures on resize', async () => {
    await TestBed.configureTestingModule({
      imports: [MovieCatalogComponent],
      providers: [{ provide: MovieDataService, useValue: createApiMock([makeMovie(1)]) }],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovieCatalogComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as any;
    const originalQuery = component.query();
    component.onSearchInput(new Event('input'));
    expect(component.query()).toBe(originalQuery);
    component.onCatalogScroll(new Event('scroll'));
    const scrollRoot = fixture.nativeElement.querySelector('.content-scroll') as HTMLElement;
    scrollRoot.scrollTop = 100;
    scrollRoot.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();
    expect(component.floatingSearchTop()).not.toBeNull();
  });

  it('uses the mobile search target when the viewport is narrow', async () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375 });
    await TestBed.configureTestingModule({
      imports: [MovieCatalogComponent],
      providers: [{ provide: MovieDataService, useValue: createApiMock([makeMovie(1)]) }],
    }).compileComponents();
    const fixture = TestBed.createComponent(MovieCatalogComponent);
    fixture.detectChanges();
    window.dispatchEvent(new Event('resize'));
    fixture.detectChanges();

    expect(fixture.componentInstance['floatingSearchTop']()).toBeGreaterThanOrEqual(8);
    fixture.destroy();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
  });
});
