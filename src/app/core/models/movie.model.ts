export interface Movie {
  readonly id: string;
  readonly title: string;
  readonly year: number;
  readonly directors: readonly string[];
  readonly releaseDate: string | null;
  readonly rating: number | null;
  readonly genres: readonly string[];
  readonly posterUrl: string | null;
  readonly plot: string | null;
  readonly rank: number | null;
  readonly runningTimeSeconds: number | null;
  readonly actors: readonly string[];
}

export interface MovieDataset {
  readonly movies: readonly Movie[];
  readonly skippedRecords: number;
  readonly invalidPosterCount: number;
}

export interface MoviePage {
  readonly items: readonly Movie[];
  readonly total: number;
  readonly offset: number;
  readonly limit: number;
}

export interface MoviePageRequest {
  readonly offset: number;
  readonly limit: number;
  readonly query: string;
}

type RawRecord = Record<string, unknown>;

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const normalized = String(value).trim();
  return normalized.length > 0 ? normalized : null;
}

function numberValue(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function list(value: unknown): readonly string[] {
  if (Array.isArray(value)) {
    return value.map(text).filter((item): item is string => item !== null);
  }
  const valueText = text(value);
  return valueText ? valueText.split(',').map((item) => item.trim()).filter(Boolean) : [];
}

function httpUrl(value: unknown): string | null {
  const valueText = text(value);
  if (!valueText) return null;
  if (valueText.startsWith('/') && !valueText.startsWith('//')) return valueText;
  try {
    const parsed = new URL(valueText);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export function parseMovieDataset(payload: unknown): MovieDataset {
  if (!Array.isArray(payload)) {
    throw new Error('Movie data must be a JSON array.');
  }

  let skippedRecords = 0;
  let invalidPosterCount = 0;
  const movies: Movie[] = [];

  payload.forEach((candidate: unknown, index: number) => {
    if (!isRecord(candidate)) {
      skippedRecords += 1;
      return;
    }

    const title = text(candidate['Title']);
    const year = numberValue(candidate['Year']);
    if (!title || year === null || !Number.isInteger(year) || year < 1888 || year > 3000) {
      skippedRecords += 1;
      return;
    }

    const posterUrl = httpUrl(candidate['Image URL']);
    if (!posterUrl) invalidPosterCount += 1;

    const ratingValue = numberValue(candidate['Rating']);
    const runtimeValue = numberValue(candidate['Running Time (secs)']);
    const rankValue = numberValue(candidate['Rank']);
    const releaseDateValue = text(candidate['Release Date']);

    movies.push({
      id: `${year}-${index}-${title.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title,
      year,
      directors: list(candidate['Directors']),
      releaseDate: releaseDateValue,
      rating: ratingValue !== null && ratingValue >= 0 && ratingValue <= 10 ? ratingValue : null,
      genres: list(candidate['Genres']),
      posterUrl,
      plot: text(candidate['Plot']),
      rank: rankValue !== null && rankValue >= 0 ? rankValue : null,
      runningTimeSeconds: runtimeValue !== null && runtimeValue >= 0 ? runtimeValue : null,
      actors: list(candidate['Actors']),
    });
  });

  return { movies, skippedRecords, invalidPosterCount };
}

/** Validates and normalizes the paginated response returned by the REST API. */
export function parseMoviePage(payload: unknown): MoviePage {
  if (!isRecord(payload)) {
    throw new Error('Movie API response must be an object.');
  }

  const total = numberValue(payload['total']);
  const offset = numberValue(payload['offset']);
  const limit = numberValue(payload['limit']);
  const rawItems = payload['items'];
  if (
    total === null || !Number.isSafeInteger(total) || total < 0 ||
    offset === null || !Number.isSafeInteger(offset) || offset < 0 || offset > total ||
    limit === null || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
    !Array.isArray(rawItems) || rawItems.length > limit || offset + rawItems.length > total
  ) {
    throw new Error('Movie API response has invalid pagination data.');
  }

  const records = rawItems.map((candidate: unknown) => {
    if (!isRecord(candidate)) throw new Error('Movie API response contains an invalid movie.');
    const id = text(candidate['id']);
    if (!id) throw new Error('Movie API response contains a movie without an id.');

    return {
      id,
      raw: {
        Title: candidate['title'],
        Year: candidate['year'],
        Directors: candidate['directors'],
        'Release Date': candidate['releaseDate'],
        Rating: candidate['rating'],
        Genres: candidate['genres'],
        'Image URL': candidate['posterUrl'],
        Plot: candidate['plot'],
        Rank: candidate['rank'],
        'Running Time (secs)': candidate['runningTimeSeconds'],
        Actors: candidate['actors'],
      },
    };
  });
  const parsed = parseMovieDataset(records.map(({ raw }) => raw));
  if (parsed.skippedRecords > 0 || parsed.movies.length !== records.length) {
    throw new Error('Movie API response contains invalid movie data.');
  }

  return {
    items: parsed.movies.map((movie, index) => ({ ...movie, id: records[index].id })),
    total,
    offset,
    limit,
  };
}
