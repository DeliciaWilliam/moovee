import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { parseMovieDataset } from '../src/app/core/models/movie.model.ts';
import { searchMoviesByTitle } from '../src/app/features/movie-catalog/movie-query.ts';

const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 100;
const DATASET_URL = new URL('../public/movies.json', import.meta.url);

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

function parseIntegerParameter(value: string | null, fallback: number): number | null {
  if (value === null) return fallback;
  if (!/^(0|[1-9]\d*)$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function handleRequest(
  request: IncomingMessage,
  response: ServerResponse,
  movies: ReturnType<typeof parseMovieDataset>['movies'],
): void {
  const requestUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);

  if (requestUrl.pathname === '/api/health') {
    sendJson(response, 200, { status: 'ok' });
    return;
  }

  if (requestUrl.pathname !== '/api/movies') {
    sendJson(response, 404, { error: 'Route not found.' });
    return;
  }

  if (request.method !== 'GET') {
    response.setHeader('allow', 'GET');
    sendJson(response, 405, { error: 'Only GET is supported for this resource.' });
    return;
  }

  const offset = parseIntegerParameter(requestUrl.searchParams.get('offset'), 0);
  const limit = parseIntegerParameter(requestUrl.searchParams.get('limit'), DEFAULT_LIMIT);
  const query = (requestUrl.searchParams.get('query') ?? '').trim();

  if (offset === null || limit === null || limit < 1 || limit > MAX_LIMIT || query.length > 120) {
    sendJson(response, 400, {
      error: `Use a non-negative offset, a limit from 1 to ${MAX_LIMIT}, and a query up to 120 characters.`,
    });
    return;
  }

  const matches = searchMoviesByTitle(movies, query);
  if (offset > matches.length) {
    sendJson(response, 400, { error: 'Offset is outside the matching movie results.' });
    return;
  }

  sendJson(response, 200, {
    items: matches.slice(offset, offset + limit),
    total: matches.length,
    offset,
    limit,
  });
}

async function startApi(): Promise<void> {
  const rawDataset: unknown = JSON.parse(await readFile(DATASET_URL, 'utf8'));
  const parsedDataset = parseMovieDataset(rawDataset);
  const movies = [...parsedDataset.movies].sort((left, right) => right.year - left.year);
  const server = createServer((request, response) => handleRequest(request, response, movies));
  const port = Number(process.env['API_PORT'] ?? 3000);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('API_PORT must be a valid TCP port.');
  }

  server.listen(port, '127.0.0.1', () => {
    console.log(`Moovee REST API listening at http://127.0.0.1:${port}`);
    console.log(`Loaded ${movies.length} valid movies (${parsedDataset.skippedRecords} invalid records skipped).`);
  });

  const shutdown = (): void => server.close(() => process.exit(0));
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startApi().catch((error: unknown) => {
  console.error('Could not start the Moovee REST API.', error);
  process.exitCode = 1;
});
