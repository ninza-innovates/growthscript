import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AUTH_REDIRECT_ERROR_MESSAGE,
  hasImplicitAuthRedirectError,
  hasImplicitAuthSession,
  locationWithoutImplicitSession,
  shouldOpenDashboardAfterCallback,
} from './auth-callback.ts';

const sessionHash =
  '#access_token=access&refresh_token=refresh&expires_in=3600&token_type=bearer&type=signup';

describe('hasImplicitAuthSession', () => {
  it('recognizes an implicit session in the hash', () => {
    assert.equal(
      hasImplicitAuthSession(`https://example.com/${sessionHash}`),
      true,
    );
  });

  it('recognizes an implicit session in the query string', () => {
    assert.equal(
      hasImplicitAuthSession(
        'https://example.com/?access_token=access&refresh_token=refresh&expires_in=3600&token_type=bearer',
      ),
      true,
    );
  });

  it('lets an error in the query override a session in the hash', () => {
    assert.equal(
      hasImplicitAuthSession(
        `https://example.com/?error=access_denied${sessionHash}`,
      ),
      false,
    );
  });

  it('rejects ordinary URLs, PKCE codes, and incomplete sessions', () => {
    for (const href of [
      'https://example.com/',
      'https://example.com/login',
      'https://example.com/?code=auth-code',
      'https://example.com/#section',
      'https://example.com/#access_token=access&refresh_token=refresh',
      'https://example.com/#error=server_error&error_description=invalid',
      'not a url',
    ]) {
      assert.equal(hasImplicitAuthSession(href), false, href);
    }
  });
});

describe('hasImplicitAuthRedirectError', () => {
  it('recognizes a rejected email link in the hash', () => {
    assert.equal(
      hasImplicitAuthRedirectError(
        'https://example.com/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      ),
      true,
    );
  });

  it('recognizes a rejected email link in the query string', () => {
    assert.equal(
      hasImplicitAuthRedirectError(
        'https://example.com/login?error=server_error&error_description=invalid',
      ),
      true,
    );
  });

  it('lets an error in the query override a session in the hash', () => {
    assert.equal(
      hasImplicitAuthRedirectError(
        `https://example.com/?error=access_denied${sessionHash}`,
      ),
      true,
    );
  });

  it('ignores a session, a PKCE code, blank error fields, and ordinary URLs', () => {
    for (const href of [
      `https://example.com/${sessionHash}`,
      'https://example.com/?code=auth-code',
      'https://example.com/?error=&error_description=&error_code=',
      'https://example.com/',
      'https://example.com/#section',
      'not a url',
    ]) {
      assert.equal(hasImplicitAuthRedirectError(href), false, href);
    }
  });

  it('uses a fixed message so the URL description is not shown', () => {
    assert.equal(
      AUTH_REDIRECT_ERROR_MESSAGE.includes('error_description'),
      false,
    );
    assert.equal(
      AUTH_REDIRECT_ERROR_MESSAGE,
      'This email link is invalid or has expired.',
    );
  });
});

describe('shouldOpenDashboardAfterCallback', () => {
  it('opens the dashboard from any other path once a user is stored', () => {
    assert.equal(
      shouldOpenDashboardAfterCallback(true, true, '/'),
      true,
    );
    assert.equal(
      shouldOpenDashboardAfterCallback(true, true, '/login'),
      true,
    );
  });

  it('stays on the dashboard', () => {
    assert.equal(
      shouldOpenDashboardAfterCallback(true, true, '/dashboard'),
      false,
    );
    assert.equal(
      shouldOpenDashboardAfterCallback(true, true, '/dashboard/'),
      false,
    );
  });

  it('does nothing without a session payload or a user', () => {
    assert.equal(shouldOpenDashboardAfterCallback(false, true, '/'), false);
    assert.equal(shouldOpenDashboardAfterCallback(true, false, '/login'), false);
  });
});

describe('locationWithoutImplicitSession', () => {
  it('drops the hash and auth query keys, and keeps other query keys', () => {
    assert.equal(
      locationWithoutImplicitSession(
        `https://example.com/login?next=%2Fdashboard&access_token=access${sessionHash}`,
      ),
      '/login?next=%2Fdashboard',
    );
  });

  it('keeps a URL that has no auth session', () => {
    assert.equal(
      locationWithoutImplicitSession('https://example.com/login?next=1'),
      '/login?next=1',
    );
  });

  it('drops a rejected email link from the hash and the query string', () => {
    assert.equal(
      locationWithoutImplicitSession(
        'https://example.com/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      ),
      '/',
    );
    assert.equal(
      locationWithoutImplicitSession(
        'https://example.com/login?next=%2Fdashboard&error=access_denied&error_code=otp_expired&error_description=expired',
      ),
      '/login?next=%2Fdashboard',
    );
  });
});
