import { describe, expect, it } from 'vitest';
import { Movie } from '../../core/models/movie.model';
import { searchMoviesByTitle } from './movie-query';

const movie = (
  id: string,
  title: string,
  year: number,
  actors: readonly string[] = [],
): Movie => ({
  id,
  title,
  year,
  directors: [],
  releaseDate: null,
  rating: null,
  genres: [],
  posterUrl: null,
  plot: null,
  rank: null,
  runningTimeSeconds: null,
  actors,
});

describe('searchMoviesByTitle', () => {
  const movies = [
    movie('older', 'Annie Hall', 1977),
    movie('newest', 'Annie', 2014),
    movie('actor-match', 'A Different Film', 2020, ['Annie Actor']),
    movie('unrelated', 'Another Story', 2000),
  ];

  it('matches only titles, without case sensitivity', () => {
    expect(searchMoviesByTitle(movies, 'ANNI').map(({ id }) => id)).toEqual([
      'newest',
      'older',
    ]);
  });

  it('trims surrounding whitespace from the query', () => {
    expect(searchMoviesByTitle(movies, '  hall  ').map(({ title }) => title)).toEqual([
      'Annie Hall',
    ]);
  });

  it('returns all movies when the query is blank, sorted newest first', () => {
    expect(searchMoviesByTitle(movies, '  ').map(({ id }) => id)).toEqual([
      'actor-match',
      'newest',
      'unrelated',
      'older',
    ]);
  });

  it('returns an empty list when no title matches', () => {
    expect(searchMoviesByTitle(movies, 'missing')).toEqual([]);
  });
});
