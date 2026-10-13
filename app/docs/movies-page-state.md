# Movies Page State (`moviesReducer.ts`) Documentation

State management for the movie catalog admin view ([`app/admin/movies/page.tsx`](../admin/movies/page.tsx)). The page's related state lives in one `useReducer` instead of many `useState` calls, so each user action changes all the affected fields in a single, testable step.

## Why a reducer

Several pieces of state always change together:

- Opening the form sets `editingMovie`, `draft`, `error` and `drawerOpen`.
- Starting a load or save sets a busy flag and clears `error`.
- Finishing a save updates `movies`, closes the drawer and clears `saving`.

With separate `useState` calls it was easy to leave one of these out of sync (for example a stale `error` in a reopened drawer). Each action below updates every related field at once.

## State

`MoviesState`:

| Field          | Type                       | Meaning                                                                            |
| -------------- | -------------------------- | ---------------------------------------------------------------------------------- |
| `movies`       | `MovieCatalogItem[]`       | Rows shown in the data grid                                                        |
| `loading`      | `boolean`                  | Catalog list is being fetched (starts `true`)                                      |
| `saving`       | `boolean`                  | A create/update request is in flight                                               |
| `slowDatabase` | `boolean`                  | A request exceeded the slow-response threshold (drives the snackbar)               |
| `error`        | `string \| null`           | Latest load/save/validation message                                                |
| `drawerOpen`   | `boolean`                  | Add/update form is visible                                                         |
| `editingMovie` | `MovieCatalogItem \| null` | Movie being edited, or `null` when creating                                        |
| `draft`        | `MovieDraft`               | Form field values (all strings; `durationMinutes` and `tags` are parsed on submit) |

`gridMounted`, `databaseName` and `collectionName` stay as plain `useState` in the page because they are independent of the rest. The selected `dataStore` still comes from `useDatabaseSelection()`.

## Actions

| Action                               | Effect                                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `LOAD_START`                         | `loading = true`, `error = null`                                                                         |
| `LOAD_SUCCESS` (`movies`)            | Store `movies`, `loading = false`                                                                        |
| `LOAD_FAILURE` (`message`)           | `error = message`, `loading = false`                                                                     |
| `OPEN_CREATE`                        | `editingMovie = null`, `draft = EMPTY_DRAFT`, `error = null`, `drawerOpen = true`                        |
| `OPEN_EDIT` (`movie`)                | `editingMovie = movie`, `draft = toDraft(movie)`, `error = null`, `drawerOpen = true`                    |
| `CLOSE_DRAWER`                       | `drawerOpen = false`                                                                                     |
| `UPDATE_DRAFT` (`field`, `value`)    | Change one draft field                                                                                   |
| `SET_ERROR` (`message`)              | `error = message` (used for the form validation message)                                                 |
| `SAVE_START`                         | `saving = true`, `error = null`                                                                          |
| `SAVE_SUCCESS` (`movie`, `isUpdate`) | Replace the movie in place when `isUpdate`, otherwise prepend it; `drawerOpen = false`, `saving = false` |
| `SAVE_FAILURE` (`message`)           | `error = message`, `saving = false`                                                                      |
| `SET_SLOW_DATABASE` (`value`)        | `slowDatabase = value`                                                                                   |

`SAVE_SUCCESS` carries `isUpdate` because the page captures it when the save starts; the drawer state may have changed by the time the response arrives.

## Exports

- `moviesReducer(state, action)`: the pure reducer.
- `initialMoviesState`: starting state (`loading: true`, everything else empty/closed).
- `EMPTY_DRAFT`, `MovieDraft`, `toDraft(movie)`: form defaults, the draft type, and the movie-to-form mapper (moved here from `page.tsx`).

## Usage

```ts
const [state, dispatch] = React.useReducer(moviesReducer, initialMoviesState);

dispatch({ type: "OPEN_EDIT", movie });
dispatch({ type: "UPDATE_DRAFT", field: "title", value: "New title" });
dispatch({ type: "SAVE_SUCCESS", movie: saved, isUpdate: true });
```

Network calls stay in the page (`loadMovies`, `handleSubmit`); the reducer never performs I/O, it only describes how state changes. See [movies-api.md](./movies-api.md) for the endpoints those calls use.

## Tests

[`app/admin/movies/tests/moviesReducer.test.ts`](../admin/movies/tests/moviesReducer.test.ts) covers every action and `toDraft`, and the file is included in `pnpm test:coverage`.
