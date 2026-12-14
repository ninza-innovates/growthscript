'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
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
 * Stores an implicit-grant session that arrived in the URL, then opens the dashboard.
 *
 * Email confirmation redirects to the site URL with the session in the hash.
 * The landing page never created a Supabase client, so the tokens stayed in
 * the address bar and the session was never stored. The browser client reads
 * that URL while it is constructed, before this effect runs. The hash is
 * removed immediately. Waiting for the auth request first left a rejected
 * token on screen for as long as the request took.
 */
export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {
    const href = window.location.href;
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
  }, [router]);

  return null;
}
