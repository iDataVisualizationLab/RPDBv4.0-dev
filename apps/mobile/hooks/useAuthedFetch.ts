import { authFetch } from '@/services/api';

/**
 * Returns an `authedFetch` function that mirrors the web app's authFetch:
 * - Proactively refreshes the token if it's expiring soon
 * - Retries once on 401
 * - De-dupes concurrent refresh calls
 */
export function useAuthedFetch() {
  return authFetch;
}
