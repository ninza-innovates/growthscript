/** What `/dashboard` should show after checking the Supabase session. */
export type DashboardSession =
  | { status: 'signed-out' }
  | { status: 'signed-in'; email: string | null }
  | { status: 'unavailable'; message: string };

/** Shown when a session check fails and Supabase did not provide a message. */
const SESSION_CHECK_FAILED = 'Could not check your session. Try again.';

/**
 * Auth error fields the dashboard needs. Matches `AuthError` from
 * `@supabase/auth-js` without importing it, so this module stays free of
 * the client.
 */
export type DashboardAuthError = {
  message: string;
  name?: string;
  code?: string;
};

/**
 * Map a Supabase user to the signed-in or signed-out view.
 *
 * A missing user is signed out. A user with a blank email is still signed in;
 * the page then omits the address instead of treating them as logged out.
 */
export function dashboardSessionFromUser(
  user: { email?: string | null } | null | undefined,
): DashboardSession {
  if (user == null) {
    return { status: 'signed-out' };
  }

  const email = user.email?.trim() ?? '';
  return {
    status: 'signed-in',
    email: email === '' ? null : email,
  };
}

/**
 * Map a Supabase `getUser` result to the dashboard view.
 *
 * A present user is signed in, even if an error was also returned. No user
 * and no error, a missing session, a stored session that can no longer be
 * refreshed, or a session whose account was deleted is the normal logged-out
 * result. Any other error (network, 5xx, an unexpected auth failure) is
 * `unavailable`, so the page does not tell that visitor they are simply
 * signed out.
 */
export function dashboardSessionFromAuth(input: {
  user: { email?: string | null } | null | undefined;
  error: DashboardAuthError | null;
}): DashboardSession {
  if (input.user != null) {
    return dashboardSessionFromUser(input.user);
  }

  if (isMissingSession(input.error)) {
    return { status: 'signed-out' };
  }

  return {
    status: 'unavailable',
    message: messageOrFallback(input.error?.message ?? ''),
  };
}

/**
 * Map a thrown session-check failure to dashboard copy.
 * `getUser` usually returns `{ error }` instead of throwing; this covers
 * the cases that do throw.
 */
export function dashboardSessionFromThrown(error: unknown): {
  status: 'unavailable';
  message: string;
} {
  if (error instanceof Error) {
    return { status: 'unavailable', message: messageOrFallback(error.message) };
  }
  return { status: 'unavailable', message: SESSION_CHECK_FAILED };
}

/**
 * Whether this result means nobody is logged in.
 *
 * The client reports a missing session as `AuthSessionMissingError` with the
 * message "Auth session missing!". `session_not_found` is the same outcome
 * when the API code is still attached.
 *
 * After the access token has expired, `getUser` returns
 * `refresh_token_not_found`, `refresh_token_already_used`, or
 * `session_expired` when the stored session cannot be refreshed.
 * `user_not_found` is the same outcome while the access token is still
 * valid: the account was deleted. The client rewrites `session_not_found`
 * into a missing-session error, but it leaves `user_not_found` as an API
 * error, so retrying still cannot restore the account. The code has to
 * match; a message that only looks like one of those failures is a real
 * error. Any other message, including one that only contains "Auth session
 * missing!", is a real failure too. A banned account stays an error.
 */
function isMissingSession(error: DashboardAuthError | null): boolean {
  if (error == null) return true;
  if (error.name === 'AuthSessionMissingError') return true;
  if (
    error.code === 'session_not_found' ||
    error.code === 'refresh_token_not_found' ||
    error.code === 'refresh_token_already_used' ||
    error.code === 'session_expired' ||
    error.code === 'user_not_found'
  ) {
    return true;
  }
  return error.message.trim() === 'Auth session missing!';
}

function messageOrFallback(message: string): string {
  const trimmed = message.trim();
  return trimmed === '' ? SESSION_CHECK_FAILED : trimmed;
}
