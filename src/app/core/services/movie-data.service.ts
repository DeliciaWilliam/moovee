import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { MoviePage, MoviePageRequest, parseMoviePage } from '../models/movie.model';

const MOVIE_DATA_URL = '/api/movies';

@Injectable({ providedIn: 'root' })
export class MovieDataService {
  private readonly http = inject(HttpClient);

  getMovies(request: MoviePageRequest): Observable<MoviePage> {
    const params = new HttpParams()
      .set('offset', request.offset)
      .set('limit', request.limit)
      .set('query', request.query.trim());

    return this.http.get<unknown>(MOVIE_DATA_URL, { params }).pipe(map(parseMoviePage));
  }
}
