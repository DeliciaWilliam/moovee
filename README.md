# Moovee

An Angular movie catalogue built with standalone components, signals, and SCSS, backed by a small paginated REST API that reads the supplied movie dataset.

## Run locally

```bash
npm ci
npm start
```

`npm start` starts the API on port 3000 and Angular on port 4200. Angular proxies `/api` requests to the API. Open `http://localhost:4200/` in a browser.

If Angular is already running with `npm run serve`, start the API in a second terminal with `npm run api`. Keep both terminals running. A proxy error with `ECONNREFUSED 127.0.0.1:3000` means the API process is not running; `npm ci` installs dependencies but does not start either server.

## Project structure

```text
src/
|-- app/
|   |-- app.config.ts                         # Angular providers (router and HttpClient)
|   |-- app.routes.ts                         # Lazy-loaded feature route
|   |-- app.ts / app.html / app.scss          # Root router shell
|   |-- core/
|   |   |-- models/
|   |   |   |-- movie.model.ts                # Movie type and runtime data parser
|   |   |   `-- movie.model.spec.ts           # Parser and bad-data tests
|   |   `-- services/
|   |       |-- movie-data.service.ts         # Fetches and validates paginated API responses
|   |       `-- movie-data.service.spec.ts    # HTTP service test
|   `-- features/
|       `-- movie-catalog/
|           |-- movie-catalog.component.*     # Search, request state and infinite paging
|           |-- movie-query.ts                # Case-insensitive title filtering and year sort
|           |-- movie-query.spec.ts           # Search and sorting tests
|           `-- components/
|               |-- movie-card/               # Reusable poster card and component tests
|               `-- movie-details-dialog/     # Selected movie details and component tests
|   `-- shared/
|       `-- directives/auto-load-more.directive.* # IntersectionObserver and scroll fallback
|-- index.html
`-- styles.scss                               # Shared color tokens and global styles
server/
`-- api.ts                                     # REST endpoints backed by public/movies.json
proxy.conf.json                                # Proxies Angular /api requests to the local API
public/
|-- movies.json                               # Supplied movie data
|-- img/                                      # Logo, avatar, and local movie images
`-- font/                                     # Pacifico and Poppins font files
```

## Data flow

1. The root route lazy-loads `MovieCatalogComponent`.
2. The API reads `public/movies.json` at startup and uses `parseMovieDataset` to validate records. Invalid core records are skipped; invalid poster URLs become `null` and use the fallback artwork.
3. `MovieDataService` requests `/api/movies` through Angular's proxy. The API accepts `offset`, `limit`, and title-only `query` parameters and returns a page plus pagination metadata. Results are sorted by year descending.
4. The catalog requests 24 records at a time. Scrolling near the end requests the next page through an `IntersectionObserver`, with a scroll-position fallback when the observer is unavailable. Poster image requests are also browser-lazy-loaded.
5. Selecting a card opens the details dialog. Escape, the close button, and the backdrop dismiss it.

## API and lazy-loading notes

The local API exposes:

```text
GET /api/health
GET /api/movies?offset=0&limit=24&query=annie
```

The movies endpoint validates pagination values, caps page size at 100, filters by title without case sensitivity, and returns `items`, `total`, `offset`, and `limit`. The browser now receives only the requested page instead of downloading the full dataset.

## Checks

```bash
npm run build
npm test -- --watch=false
```

Vitest coverage is enabled with a 90% per-file threshold for statements, branches, functions, and lines. App bootstrap and route configuration are excluded from the coverage gate.

The coverage report includes `src/app/**/*.ts`; the Node REST server in `server/api.ts` is not currently included in the Vitest coverage gate.
