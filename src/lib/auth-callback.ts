/**
 * Query keys an implicit-grant redirect may put next to the hash.
 * The hash is dropped whole. These are removed only from the query string,
 * which Supabase lets override the hash.
 */
const SESSION_QUERY_KEYS = [
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'token_type',
  'provider_token',
  'provider_refresh_token',
] as const;

/**
 * Fields the browser client requires before it will store a session from the URL.
 * An error field wins, matching `_getSessionFromURL`, so a failed redirect is
 * not treated as a session.
 */
const SESSION_FIELDS = [
  'access_token',
  'refresh_token',
  'expires_in',
  'token_type',
] as const;

/**
 * Error fields an implicit-grant redirect uses when the link is rejected.
 * The client detects them and does not store a session, but it leaves them
 * in the URL. Query parameters override the hash, same as a session.
 */
const AUTH_ERROR_KEYS = ['error', 'error_description', 'error_code'] as const;

/**
 * Shown when an email link comes back rejected.
 * The URL text is not echoed: a crafted link can put anything in
 * `error_description`.
 */
export const AUTH_REDIRECT_ERROR_MESSAGE =
  'This email link is invalid or has expired.';

/**
 * Hash and query parameters from an absolute URL.
 *
 * Query parameters override the hash, which is how the Supabase client reads
 * an implicit-grant redirect.
 */
function callbackParams(href: string): URLSearchParams | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  const params = new URLSearchParams();
  if (url.hash.startsWith('#')) {
    new URLSearchParams(url.hash.slice(1)).forEach((value, key) => {
      params.set(key, value);
    });
  }
  url.searchParams.forEach((value, key) => {
    params.set(key, value);
  });
  return params;
}

/**
 * Whether `href` carries an implicit-grant session the browser client can store.
 *
 * Email confirmation and other auth redirects append that session to the site
 * URL. A missing field, a blank value, or an error parameter means the client
 * will not store a session. A PKCE `code` by itself is not a session: this
 * app's client uses the implicit flow.
 */
export function hasImplicitAuthSession(href: string): boolean {
  const params = callbackParams(href);
  if (!params) return false;
  if (
    params.get('error') ||
    params.get('error_description') ||
    params.get('error_code')
  ) {
    return false;
  }
  return SESSION_FIELDS.every((key) => {
    const value = params.get(key);
    return value != null && value !== '';
  });
}

/**
 * Whether `href` carries a rejected implicit-grant redirect.
 *
 * An expired confirmation link arrives as `error`, `error_code`, and
 * `error_description` instead of a session. A blank value does not count.
 * An error wins over a session in the other half of the URL, matching
 * {@link hasImplicitAuthSession}.
 */
export function hasImplicitAuthRedirectError(href: string): boolean {
  const params = callbackParams(href);
  if (!params) return false;
  return AUTH_ERROR_KEYS.some((key) => Boolean(params.get(key)));
}

/**
 * Whether a stored callback session should open the dashboard.
 *
 * The dashboard already reads the session, so replacing it only remounts the
 * page. Any other path still shows the signed-out screen until something
 * navigates.
 */
export function shouldOpenDashboardAfterCallback(
  hasSessionPayload: boolean,
  hasUser: boolean,
  pathname: string,
): boolean {
  if (!hasSessionPayload || !hasUser) return false;
  const path =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  return path !== '/dashboard';
}

/**
 * Same URL with the implicit-grant session and auth error removed.
 *
 * Used when the client does not store a session, so a rejected token or an
 * expired email link does not stay in the address bar. Other query parameters
 * are kept. The hash is dropped whole because that is where the implicit
 * grant puts both the session and the error.
 */
export function locationWithoutImplicitSession(href: string): string {
  const url = new URL(href);
  url.hash = '';
  for (const key of SESSION_QUERY_KEYS) {
    url.searchParams.delete(key);
  }
  for (const key of AUTH_ERROR_KEYS) {
    url.searchParams.delete(key);
  }
  const search = url.searchParams.toString();
  return url.pathname + (search === '' ? '' : `?${search}`);
}
