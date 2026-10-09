# MoviesList Component

The `MoviesList` component renders the inflight movie entertainment experience, featuring genre-based horizontal carousels, instant search, a video preview modal, and resumable session state management.

---

## Features

- **Genre-Based Infinite Carousel**: Renders movie titles grouped by genre with smooth horizontal scrolling and automatic pagination via `onScroll` triggers.
- **Personalized "For You" Recommendations**: Dynamically renders user-targeted recommendation posters at the top based on passenger favorite genres and ratings.
- **State Management & "Continue Watching"**: Reads and writes playback timestamps to `SessionContext`. Automatically displays a resume card showing progress and timestamp.
- **Video Preview Modal with "More Like This"**: Full-screen video preview that automatically seeks to the user's saved timestamp, continuously persists playback position, and renders companion recommendations.
- **Client-Side Filtering**: Instant search across loaded titles and tags.

---

## File Structure

| File                                                   | Purpose                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------------------- |
| [MoviesList.tsx](MoviesList.tsx)                       | Main client component managing search, pagination, and playback state. |
| [MovieGenreRow.tsx](MovieGenreRow.tsx)                 | Horizontally scrollable row per genre with infinite scroll detection.  |
| [MoviesList.css](MoviesList.css)                       | Custom styling for cards, scroll snapping, and scrollbars.             |
| [page.tsx](page.tsx)                                   | Next.js server page wrapper with Suspense fallback.                    |
| [MoviesList.stories.tsx](MoviesList.stories.tsx)       | Storybook component stories.                                           |
| [tests/MoviesList.test.tsx](tests/MoviesList.test.tsx) | Unit and integration test suite.                                       |

---

## Usage Example

```tsx
import MoviesList from "./ui/components/MoviesList/MoviesList";

export default function EntertainmentPage() {
  return (
    <MoviesList
      onSelectMovie={(movie) => console.log("Selected:", movie.title)}
    />
  );
}
```

---

## Props

### `MoviesListProps`

| Prop            | Type                                | Optional | Description                                    |
| --------------- | ----------------------------------- | -------- | ---------------------------------------------- |
| `onSelectMovie` | `(movie: MovieCatalogItem) => void` | Yes      | Callback invoked when a movie card is clicked. |
