/**
 * OAuth 2.1 Token Endpoint.
 *
 * POST /oauth/token
 *
 * Supports:
 *   - grant_type=authorization_code (with PKCE verification)
 *   - grant_type=refresh_token
 */

import { NextResponse } from 'next/server';
import { getOAuthStore } from '@/lib/oauth/provider';
import { generateToken } from '@/lib/oauth/store';
import { verifyCodeChallenge } from '@/lib/oauth/pkce';
import type { TokenResponse, TokenErrorResponse } from '@/lib/oauth/types';

const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function errorResponse(
  error: TokenErrorResponse['error'],
  description: string,
  status = 400
) {
  const body: TokenErrorResponse = { error, error_description: description };
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  let body: Record<string, string>;
  try {
    // Token endpoint accepts application/x-www-form-urlencoded or JSON
    const contentType = request.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      body = await request.json();
    } else {
      const formData = await request.formData();
      body = Object.fromEntries(formData.entries()) as Record<string, string>;
    }
  } catch {
    return errorResponse('invalid_request', 'Invalid request body');
  }

  const store = getOAuthStore();
  const grantType = body.grant_type;

  // ── authorization_code grant ────────────────────────────────────
  if (grantType === 'authorization_code') {
    const { code, redirect_uri, client_id, code_verifier } = body;

    if (!code || !redirect_uri || !client_id || !code_verifier) {
      return errorResponse('invalid_request', 'Missing required parameters: code, redirect_uri, client_id, code_verifier');
    }

    // Verify client exists
    const client = await store.getClient(client_id);
    if (!client) {
      return errorResponse('invalid_client', 'Client not found');
    }

    // Look up authorization code
    const authCode = await store.getAuthorizationCode(code);
    if (!authCode) {
      return errorResponse('invalid_grant', 'Authorization code not found or expired');
    }

    // Verify code belongs to this client
    if (authCode.clientId !== client_id) {
      return errorResponse('invalid_grant', 'Code was not issued to this client');
    }

    // Verify code hasn't been used (replay protection)
    if (authCode.used) {
      // Per OAuth 2.1: if code is reused, revoke all tokens issued with it
      await store.revokeAllTokensForClient(client_id);
      return errorResponse('invalid_grant', 'Authorization code already used');
    }

    // Verify redirect_uri matches
    if (authCode.redirectUri !== redirect_uri) {
      return errorResponse('invalid_grant', 'redirect_uri does not match');
    }

    // PKCE verification — the critical security check
    if (!verifyCodeChallenge(code_verifier, authCode.codeChallenge)) {
      return errorResponse('invalid_grant', 'PKCE code_verifier verification failed');
    }

    // Mark code as used
    await store.markAuthorizationCodeUsed(code);

    // Issue tokens
    const now = new Date();
    const accessToken = generateToken('pos_at_');
    const refreshToken = generateToken('pos_rt_');

    await store.saveAccessToken({
      token: accessToken,
      clientId: client_id,
      userId: authCode.userId,
      scope: authCode.scope,
      expiresAt: new Date(now.getTime() + ACCESS_TOKEN_TTL_MS),
      createdAt: now,
    });

    await store.saveRefreshToken({
      token: refreshToken,
      clientId: client_id,
      userId: authCode.userId,
      scope: authCode.scope,
      expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      createdAt: now,
    });

    const response: TokenResponse = {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      refresh_token: refreshToken,
      scope: authCode.scope,
    };

    return NextResponse.json(response, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  // ── refresh_token grant ─────────────────────────────────────────
  if (grantType === 'refresh_token') {
    const { refresh_token, client_id } = body;

    if (!refresh_token || !client_id) {
      return errorResponse('invalid_request', 'Missing required parameters: refresh_token, client_id');
    }

    const client = await store.getClient(client_id);
    if (!client) {
      return errorResponse('invalid_client', 'Client not found');
    }

    const rt = await store.getRefreshToken(refresh_token);
    if (!rt) {
      return errorResponse('invalid_grant', 'Refresh token not found, expired, or revoked');
    }

    if (rt.clientId !== client_id) {
      return errorResponse('invalid_grant', 'Refresh token was not issued to this client');
    }

    // Rotate refresh token (revoke old, issue new)
    await store.revokeRefreshToken(refresh_token);

    const now = new Date();
    const newAccessToken = generateToken('pos_at_');
    const newRefreshToken = generateToken('pos_rt_');
    const scope = body.scope ?? rt.scope; // Allow scope downgrade

    await store.saveAccessToken({
      token: newAccessToken,
      clientId: client_id,
      userId: rt.userId,
      scope,
      expiresAt: new Date(now.getTime() + ACCESS_TOKEN_TTL_MS),
      createdAt: now,
    });

    await store.saveRefreshToken({
      token: newRefreshToken,
      clientId: client_id,
      userId: rt.userId,
      scope,
      expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      createdAt: now,
    });

    const response: TokenResponse = {
      access_token: newAccessToken,
      token_type: 'Bearer',
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      refresh_token: newRefreshToken,
      scope,
    };

    return NextResponse.json(response, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return errorResponse('unsupported_grant_type', `Grant type "${grantType}" is not supported`);
}
