/**
 * OAuth 2.1 Dynamic Client Registration — RFC 7591.
 *
 * POST /oauth/register
 *
 * MCP clients call this to register themselves and receive a client_id.
 * No authentication required for registration (per MCP spec).
 */

import { NextResponse } from 'next/server';
import { DCRRequestSchema, type DCRResponse } from '@/lib/oauth/types';
import { generateClientId, generateClientSecret } from '@/lib/oauth/store';
import { getOAuthStore } from '@/lib/oauth/provider';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'invalid_client_metadata', error_description: 'Invalid JSON body' },
      { status: 400 }
    );
  }

  const parsed = DCRRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'invalid_client_metadata',
        error_description: parsed.error.issues.map((i) => i.message).join('; '),
      },
      { status: 400 }
    );
  }

  const req = parsed.data;
  const store = getOAuthStore();

  // Generate credentials
  const clientId = generateClientId();
  const needsSecret = req.token_endpoint_auth_method !== 'none';
  const clientSecret = needsSecret ? generateClientSecret() : undefined;

  // Store client
  await store.createClient({
    clientId,
    clientSecret,
    clientName: req.client_name,
    redirectUris: req.redirect_uris,
    grantTypes: req.grant_types,
    responseTypes: req.response_types,
    tokenEndpointAuthMethod: req.token_endpoint_auth_method,
    scope: req.scope,
    createdAt: new Date(),
  });

  // Response per RFC 7591 §3.2
  const response: DCRResponse = {
    client_id: clientId,
    ...(clientSecret ? { client_secret: clientSecret } : {}),
    client_name: req.client_name,
    redirect_uris: req.redirect_uris,
    grant_types: req.grant_types,
    response_types: req.response_types,
    token_endpoint_auth_method: req.token_endpoint_auth_method,
    scope: req.scope,
    client_id_issued_at: Math.floor(Date.now() / 1000),
  };

  return NextResponse.json(response, { status: 201 });
}
