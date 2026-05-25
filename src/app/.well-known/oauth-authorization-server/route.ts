/**
 * OAuth 2.1 Authorization Server Metadata — RFC 8414.
 *
 * GET /.well-known/oauth-authorization-server
 *
 * MCP clients discover this to find authorization, token, and
 * registration endpoints. PKCE (S256) is required.
 */

import { NextResponse } from 'next/server';
import type { AuthorizationServerMetadata } from '@/lib/oauth/types';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const issuer = `${url.protocol}//${url.host}`;

  const metadata: AuthorizationServerMetadata = {
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    registration_endpoint: `${issuer}/oauth/register`,
    revocation_endpoint: `${issuer}/oauth/revoke`,
    scopes_supported: [
      'project:*',  // access to a specific project
      'role:*',     // assume a specific role
    ],
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic', 'none'],
    code_challenge_methods_supported: ['S256'],
    service_documentation: `${issuer}/docs`,
  };

  return NextResponse.json(metadata, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
