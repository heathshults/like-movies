# Template Component

The `Template` component provides the top-level structural layout for the entire application, wrapping children with global state providers and rendering the inflight portal background.

---

## Features

- **Global State Providers**:
  - `DatabaseSelectionProvider`: Manages active database backend (`cosmos` vs `mongo`).
  - `SessionProvider`: Manages passenger session state, playback tracking, and Wi-Fi state.
- **Inflight Visual Skin**: Applies American Airlines inflight portal SVG background (`.default-template`) stretched to 100% width and 100vh height.
- **Header Slot**: Automatically mounts the global `<Navigation />` bar.

---

## File Structure

| File                                               | Purpose                                                       |
| -------------------------------------------------- | ------------------------------------------------------------- |
| [Template.tsx](Template.tsx)                       | Root layout wrapper with providers and full-height container. |
| [Template.css](Template.css)                       | Fixed background styling and gradient layering.               |
| [page.tsx](page.tsx)                               | Page export wrapper.                                          |
| [tests/Template.test.tsx](tests/Template.test.tsx) | Unit test suite.                                              |

---

## Usage Example

```tsx
import Template from "./ui/components/Template/Template";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Template>{children}</Template>;
}
```

---

## Props

### `TemplateProps`

| Prop       | Type              | Optional | Default              | Description                                     |
| ---------- | ----------------- | -------- | -------------------- | ----------------------------------------------- |
| `children` | `React.ReactNode` | Yes      | `undefined`          | Page content rendered inside the layout.        |
| `classes`  | `string`          | Yes      | `"default-template"` | CSS class names applied to the outer container. |
