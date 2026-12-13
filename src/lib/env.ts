/**
 * Base URL the browser uses to call the API.
 *
 * Defaults to `/api`, which means "same origin" — in development Vite proxies
 * that path to the backend (see `BACKEND_URL` in `.env`), and in
 * production it is expected to be behind a reverse proxy.
 *
 * Set `VITE_API_BASE_URL` (e.g. `https://api.example.com/api`) when the API is
 * served from a different origin.
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || "/api"
).replace(/\/+$/, "");
