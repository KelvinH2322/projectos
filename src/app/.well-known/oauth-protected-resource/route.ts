/**
 * OAuth Protected Resource Metadata — MCP Auth Spec.
 *
 * GET /.well-known/oauth-protected-resource
 *
 * MCP clients use this to discover which authorization server
 * protects the ProjectOS MCP resource endpoint.
 */

import { NextResponse } from 'next/server';
import type { ProtectedResourceMetadata } from '@/lib/oauth/types';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = `${url.protocol}//${url.host}`;

  const metadata: ProtectedResourceMetadata = {
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    scopes_supported: [
      'project:*',
      'role:*',
    ],
    bearer_methods_supported: ['header'],
  };

  return NextResponse.json(metadata, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
