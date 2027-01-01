import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MovieDataService } from './movie-data.service';

describe('MovieDataService', () => {
  let service: MovieDataService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MovieDataService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MovieDataService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests a page from the REST endpoint and normalizes the response', () => {
    let receivedTitle = '';
    let receivedId = '';
    service.getMovies({ offset: 24, limit: 24, query: ' ann ' }).subscribe((page) => {
      receivedTitle = page.items[0]?.title ?? '';
      receivedId = page.items[0]?.id ?? '';
    });

    const request = http.expectOne('/api/movies?offset=24&limit=24&query=ann');
    expect(request.request.method).toBe('GET');
    request.flush({
      items: [{
        id: 'movie-2010-1',
        title: 'Annie',
        year: 2010,
        directors: ['Director'],
        releaseDate: null,
        rating: 7.2,
        genres: ['Comedy'],
        posterUrl: null,
        plot: null,
        rank: null,
        runningTimeSeconds: null,
        actors: [],
      }],
      total: 45,
      offset: 24,
      limit: 24,
    });

    expect(receivedTitle).toBe('Annie');
    expect(receivedId).toBe('movie-2010-1');
  });

  it('surfaces malformed API page responses as observable errors', () => {
    let receivedError: unknown;
    service.getMovies({ offset: 0, limit: 24, query: '' }).subscribe({
      error: (error: unknown) => (receivedError = error),
    });
    http
      .expectOne('/api/movies?offset=0&limit=24&query=')
      .flush({ items: [], total: 'bad', offset: 0, limit: 24 });

    expect(receivedError).toBeInstanceOf(Error);
    expect((receivedError as Error).message).toContain('invalid pagination');
  });
});
