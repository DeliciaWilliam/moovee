import { Movie } from '../../core/models/movie.model';

/** Filters movies by a trimmed, case-insensitive title query and sorts newest first. */
export function searchMoviesByTitle(
  movies: readonly Movie[],
  query: string,
): readonly Movie[] {
  const sortedMovies = [...movies].sort((left, right) => right.year - left.year);
  const normalizedQuery = query.trim().toLocaleLowerCase();

  if (!normalizedQuery) return sortedMovies;

  return sortedMovies.filter((movie) =>
    movie.title.toLocaleLowerCase().includes(normalizedQuery),
  );
}
