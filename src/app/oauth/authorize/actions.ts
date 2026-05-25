'use server';

import { redirect } from 'next/navigation';
import crypto from 'crypto';
import { getOAuthStore } from '@/lib/oauth/provider';
import type { AuthorizationCode } from '@/lib/oauth/types';

const CODE_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes (per OAuth 2.1 recommendation)

interface ApproveParams {
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  codeChallenge: string;
  userId: string;
}

export async function approveAuthorization(params: ApproveParams) {
  const store = getOAuthStore();

  // Generate authorization code
  const code = crypto.randomBytes(32).toString('hex');

  const authCode: AuthorizationCode = {
    code,
    clientId: params.clientId,
    redirectUri: params.redirectUri,
    scope: params.scope,
    userId: params.userId,
    codeChallenge: params.codeChallenge,
    codeChallengeMethod: 'S256',
    expiresAt: new Date(Date.now() + CODE_EXPIRY_MS),
    used: false,
  };

  await store.saveAuthorizationCode(authCode);

  // Redirect back to client with code
  const url = new URL(params.redirectUri);
  url.searchParams.set('code', code);
  if (params.state) {
    url.searchParams.set('state', params.state);
  }

  redirect(url.toString());
}

interface DenyParams {
  redirectUri: string;
  state: string;
}

export async function denyAuthorization(params: DenyParams) {
  const url = new URL(params.redirectUri);
  url.searchParams.set('error', 'access_denied');
  url.searchParams.set('error_description', 'User denied the authorization request');
  if (params.state) {
    url.searchParams.set('state', params.state);
  }

  redirect(url.toString());
}
