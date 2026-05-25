/**
 * OAuth 2.1 Token Revocation — RFC 7009.
 *
 * POST /oauth/revoke
 *
 * Revokes an access token or refresh token. Always returns 200
 * even if the token was not found (per spec — no information leak).
 */

import { NextResponse } from 'next/server';
import { getOAuthStore } from '@/lib/oauth/provider';

export async function POST(request: Request) {
  let body: Record<string, string>;
  try {
    const contentType = request.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      body = await request.json();
    } else {
      const formData = await request.formData();
      body = Object.fromEntries(formData.entries()) as Record<string, string>;
    }
  } catch {
    return NextResponse.json(
      { error: 'invalid_request', error_description: 'Invalid request body' },
      { status: 400 }
    );
  }

  const { token, token_type_hint } = body;

  if (!token) {
    return NextResponse.json(
      { error: 'invalid_request', error_description: 'Missing token parameter' },
      { status: 400 }
    );
  }

  const store = getOAuthStore();

  // Try to revoke based on hint, or try both
  if (token_type_hint === 'refresh_token') {
    await store.revokeRefreshToken(token);
  } else if (token_type_hint === 'access_token') {
    await store.revokeAccessToken(token);
  } else {
    // No hint — try both (access token first, then refresh)
    await store.revokeAccessToken(token);
    await store.revokeRefreshToken(token);
  }

  // Per RFC 7009: always return 200, even if token was not found
  return new NextResponse(null, { status: 200 });
}
