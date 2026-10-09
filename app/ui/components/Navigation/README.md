# Navigation Component

The `Navigation` component renders the global application top bar, providing routing controls, database backend switching, and real-time inflight passenger session state.

---

## Features

- **Route Navigation**: Quick navigation across Home, Movies catalog, and demo pages.
- **Database Backend Toggle**: Switches between Azure Cosmos DB NoSQL and MongoDB (`DatabaseSelectionContext`).
- **Interactive Wi-Fi & Session Badge**: Displays live captive-portal Wi-Fi state (`authenticated`, `throttled`, `unauthenticated`) with interactive toggle and session TTL countdown (`SessionContext`).
- **Responsive Layout**: Desktop toolbar and mobile collapse drawer menu.

---

## File Structure

| File                                                   | Purpose                                                                      |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [Navigation.tsx](Navigation.tsx)                       | App bar component with route buttons, data store toggles, and session badge. |
| [Navigation.css](Navigation.css)                       | Custom styling rules for navigation items and brand headers.                 |
| [page.tsx](page.tsx)                                   | Page container export.                                                       |
| [Navigation.stories.tsx](Navigation.stories.tsx)       | Storybook visual stories.                                                    |
| [tests/Navigation.test.tsx](tests/Navigation.test.tsx) | Unit tests for navigation and menu interactions.                             |

---

## Usage Example

```tsx
import Navigation from "./ui/components/Navigation/Navigation";

export default function Header() {
  return <Navigation />;
}
```
