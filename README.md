# CardForge frontend

React + TypeScript + Vite client for CardForge. It covers signup and email
verification, organizations, people, memberships, card templates, the card
designer, card issuing and printing, team management and workspace settings.

## Requirements

- Node.js 20 or newer
- The CardForge backend running on `http://localhost:8080`

## Getting started

```bash
npm install
cp .env.example .env   # optional: defaults already match the local backend
npm run dev
```

The app opens at <http://localhost:5173>. Vite proxies `/api` requests to the
backend, so start the backend first.

For a production build:

```bash
npm run typecheck
npm run build
npm run preview
```

## Configuration

Settings live in `.env` (git-ignored). Copy `.env.example` to start; the
defaults already match a local backend.

| Variable            | Used by    | Default                 | Purpose                                                       |
| ------------------- | ---------- | ----------------------- | ------------------------------------------------------------- |
| `VITE_API_BASE_URL` | browser    | `/api`                  | API base URL. Use an absolute URL when the API is cross-origin |
| `BACKEND_URL`       | dev server | `http://localhost:8080` | Backend origin the dev server forwards `/api` requests to     |

Only `VITE_*` variables are exposed to the client and inlined into the built
JavaScript, so they are always public and must never contain secrets. Secrets
(signing keys, database and mail credentials) belong in the backend's own
environment configuration.

The dev server listens on port 5173. Pass `--port` to change it without
touching configuration: `npm run dev -- --port 3000`.

## Scripts

| Script              | Purpose                                    |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Start the Vite dev server with hot reload  |
| `npm run typecheck` | Type-check the project                     |
| `npm run build`     | Type-check and create the production build |
| `npm run preview`   | Serve the production build locally         |

## Project layout

```
src/
  auth/                 Session context and route guards
  components/
    layout/             Sidebar and app shell
    ui/                 Small reusable UI primitives
  lib/
    api.ts              Axios client, refresh-token retry, error messages
    queries.ts          React Query hooks and API mutations
    card-layout.ts      Default card layouts, sample data, designer bindings
    images.tsx          Authorized attachment loading helpers
  pages/                One folder per feature
  types/api.ts          Shared API response types
```

## How data loading works

- All server state goes through React Query hooks in `src/lib/queries.ts`.
- Failed requests with a `401` are retried once after refreshing the access
  token. If the refresh fails, the session is cleared and the user is sent to
  the sign-in page.
- Single responses use `{ data: ... }`; paginated responses also include
  `{ meta: ... }`.

## Card rendering

Card previews and the designer use
[`@gaurav-ganguly/cardforge-card-renderer`](https://www.npmjs.com/package/@gaurav-ganguly/cardforge-card-renderer),
the same pure TypeScript renderer the backend uses for PDF output. It renders a
layout and a data snapshot to SVG.

- The designer edits a local copy of the layout and renders a live SVG preview.
- Selected elements are absolute-positioned overlays on top of the SVG. Drag an
  overlay to move it, drag a corner or edge handle to resize it, and double-click
  text to edit it in place.
- The left palette adds elements by click or by dragging onto the card. The
  toolbar edits the selected element (font size, weight, style, alignment,
  colours); the right panel holds exact numbers, layers and card properties.
- Keyboard: arrows nudge, `Shift`+arrows nudge further, `Ctrl`/`Cmd`+`D`
  duplicates, `Delete` removes, `Esc` deselects.
- Saving a draft stores the layout. Publishing a version makes it immutable and
  available for issuing cards.

## Visual lists

The templates and cards pages can switch between a table and a visual grid with
the control in the list toolbar. The choice is remembered per page in
`localStorage`. Thumbnails are server-rendered SVGs:

- Cards: `GET /api/cards/:id/render.svg?side=front`
- Templates: `GET /api/templates/:id/preview.svg?side=front`, which renders the
  newest published version against sample data.

Both endpoints require the access token, so `src/components/cards/card-thumbnail.tsx`
fetches them as blobs and renders an object URL rather than using a bare
`<img src="/api/...">`.

## Attachments

Photos and logos are private. Do not point an `<img>` at
`/api/attachments/:id` directly; use the blob helpers in `src/lib/images.tsx`
so the access token is sent with the request.
