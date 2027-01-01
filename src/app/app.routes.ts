import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/movie-catalog/movie-catalog.component').then(
        ({ MovieCatalogComponent }) => MovieCatalogComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
