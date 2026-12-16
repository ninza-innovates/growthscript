'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  AUTH_REDIRECT_ERROR_MESSAGE,
  hasImplicitAuthRedirectError,
  hasImplicitAuthSession,
  locationWithoutImplicitSession,
  shouldOpenDashboardAfterCallback,
} from '@/lib/auth-callback';
import { supabase } from '@/lib/supabase';

/**
 * The URL from the page load that carried an implicit-grant session.
 * Strict mode runs the effect, cleans up, and runs it again after the hash
 * is already gone. The second run still has to finish the session check.
 * Cleared once that check completes.
 */
let pendingCallbackHref: string | null = null;

/**
 * A rejected email link, remembered the same way as the session URL.
 * Strict mode cleans the address bar on the first run, so the second run
 * can no longer see the error. Cleared only by a full page load.
 */
let pendingAuthErrorPath: string | null = null;

/**
 * Stores an implicit-grant session that arrived in the URL, then opens the dashboard.
 *
 * Email confirmation redirects to the site URL with the session in the hash.
 * The landing page never created a Supabase client, so the tokens stayed in
 * the address bar and the session was never stored. The browser client reads
 * that URL while it is constructed, before this effect runs. The hash is
 * removed immediately. Waiting for the auth request first left a rejected
 * token on screen for as long as the request took.
 *
 * A rejected link (expired confirmation, for example) has no session to store.
 * The client leaves that error in the address bar and this page used to ignore
 * it, so the visitor saw the ordinary landing page with the failure still in
 * the URL. The error is removed and shown on the page that received it.
 */
export default function AuthCallback() {
  const router = useRouter();
  const pathname = usePathname();
  const [authErrorPath, setAuthErrorPath] = useState<string | null>(null);

  useEffect(() => {
    const href = window.location.href;
    if (hasImplicitAuthRedirectError(href)) {
      pendingAuthErrorPath = pathname;
      window.history.replaceState(
        window.history.state,
        '',
        locationWithoutImplicitSession(href),
      );
    }
    if (pendingAuthErrorPath) {
      setAuthErrorPath(pendingAuthErrorPath);
    }

    if (hasImplicitAuthSession(href)) {
      pendingCallbackHref = href;
      window.history.replaceState(
        window.history.state,
        '',
        locationWithoutImplicitSession(href),
      );
    }

    if (!pendingCallbackHref || !hasImplicitAuthSession(pendingCallbackHref)) {
      return;
    }

    let cancelled = false;

    void (async () => {
      let hasUser = false;
      try {
        const { data } = await supabase.auth.getUser();
        hasUser = data.user != null;
      } catch {
        hasUser = false;
      }

      if (cancelled) return;
      pendingCallbackHref = null;

      if (
        shouldOpenDashboardAfterCallback(
          true,
          hasUser,
          window.location.pathname,
        )
      ) {
        router.replace('/dashboard');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (authErrorPath == null || authErrorPath !== pathname) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-10 flex justify-center px-4">
      <p
        role="alert"
        className="pointer-events-auto w-full max-w-md rounded-lg bg-white p-4 text-center text-sm text-red-700 shadow-lg"
      >
        {AUTH_REDIRECT_ERROR_MESSAGE}
      </p>
    </div>
  );
}
