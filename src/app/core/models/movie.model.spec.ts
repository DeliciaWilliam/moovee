import { describe, expect, it } from 'vitest';
import { parseMovieDataset, parseMoviePage } from './movie.model';

describe('parseMovieDataset', () => {
  it('rejects a payload that is not an array', () => {
    expect(() => parseMovieDataset({ Title: 'Not a list' })).toThrow(
      'Movie data must be a JSON array.',
    );
  });

  it('normalizes valid records and counts invalid records and poster URLs', () => {
    const result = parseMovieDataset([
      {
        Title: '  Example Film  ',
        Year: '2001',
        Directors: 'Director One, Director Two',
        Genres: ['Drama', '  Mystery  ', ''],
        Actors: 'Actor One, Actor Two',
        Rating: '7.6',
        'Running Time (secs)': '6420',
        'Image URL': 'javascript:alert(1)',
      },
      { Title: '', Year: 2000 },
      { Title: 'Invalid year', Year: 1887 },
      null,
      [],
    ]);

    expect(result.movies).toHaveLength(1);
    expect(result.movies[0]).toMatchObject({
      title: 'Example Film',
      year: 2001,
      directors: ['Director One', 'Director Two'],
      genres: ['Drama', 'Mystery'],
      actors: ['Actor One', 'Actor Two'],
      rating: 7.6,
      runningTimeSeconds: 6420,
      posterUrl: null,
    });
    expect(result.skippedRecords).toBe(4);
    expect(result.invalidPosterCount).toBe(1);
  });

  it('allows optional fields to be missing and validates ratings and URLs', () => {
    const result = parseMovieDataset([
      { Title: 'Minimal Film', Year: 2020, Rating: 11, 'Image URL': '//unsafe.example/poster.jpg' },
    ]);

    expect(result.movies[0]).toMatchObject({
      title: 'Minimal Film',
      year: 2020,
      rating: null,
      posterUrl: null,
      directors: [],
      genres: [],
      actors: [],
      plot: null,
    });
    expect(result.invalidPosterCount).toBe(1);
  });

  it('accepts local and HTTP poster URLs and sanitizes optional numeric fields', () => {
    const result = parseMovieDataset([
      {
        Title: 123,
        Year: 2021,
        'Image URL': '/posters/local.jpg',
        Rating: 'not-a-number',
        Rank: '8',
        'Running Time (secs)': '-2',
      },
      { Title: 'Remote Poster', Year: 2022, 'Image URL': 'https://example.com/poster.jpg' },
      { Title: 'Malformed URL', Year: 2023, 'Image URL': 'http://[' },
    ]);

    expect(result.movies.map(({ title }) => title)).toEqual(['123', 'Remote Poster', 'Malformed URL']);
    expect(result.movies[0]).toMatchObject({
      posterUrl: '/posters/local.jpg',
      rating: null,
      rank: 8,
      runningTimeSeconds: null,
    });
    expect(result.movies[1].posterUrl).toBe('https://example.com/poster.jpg');
    expect(result.movies[2].posterUrl).toBeNull();
    expect(result.invalidPosterCount).toBe(1);
  });
});

describe('parseMoviePage', () => {
  const pageMovie = {
    id: '2024-unique-film',
    title: 'Unique Film',
    year: 2024,
    directors: ['Director'],
    releaseDate: null,
    rating: 8,
    genres: ['Drama'],
    posterUrl: '/posters/unique.jpg',
    plot: 'A plot.',
    rank: 12,
    runningTimeSeconds: 5400,
    actors: ['Actor'],
  };

  it('validates page metadata and preserves normalized movie ids', () => {
    expect(
      parseMoviePage({ items: [pageMovie], total: 50, offset: 24, limit: 24 }),
    ).toMatchObject({
      items: [{ id: '2024-unique-film', title: 'Unique Film', year: 2024 }],
      total: 50,
      offset: 24,
      limit: 24,
    });
  });

  it('rejects malformed page envelopes and pagination ranges', () => {
    expect(() => parseMoviePage(null)).toThrow('must be an object');
    expect(() => parseMoviePage({ items: [], total: 1, offset: 2, limit: 24 })).toThrow(
      'invalid pagination data',
    );
    expect(() => parseMoviePage({ items: [], total: 1, offset: 0, limit: 101 })).toThrow(
      'invalid pagination data',
    );
    expect(() => parseMoviePage({ items: {}, total: 0, offset: 0, limit: 24 })).toThrow(
      'invalid pagination data',
    );
  });

  it('rejects non-movie items and movie records without ids or valid titles', () => {
    const envelope = { total: 1, offset: 0, limit: 24 };
    expect(() => parseMoviePage({ ...envelope, items: [null] })).toThrow('invalid movie');
    expect(() => parseMoviePage({ ...envelope, items: [{ ...pageMovie, id: '' }] })).toThrow(
      'without an id',
    );
    expect(() => parseMoviePage({ ...envelope, items: [{ ...pageMovie, title: '' }] })).toThrow(
      'invalid movie data',
    );
  });
});
