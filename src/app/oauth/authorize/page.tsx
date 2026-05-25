/**
 * OAuth 2.1 Authorization Endpoint — consent screen.
 *
 * GET /oauth/authorize?response_type=code&client_id=...&redirect_uri=...
 *   &scope=project:X+role:pmo_advisor&state=...&code_challenge=...&code_challenge_method=S256
 *
 * Shows a consent screen to the logged-in user. On approval, redirects
 * back to the client with an authorization code.
 */

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { getOAuthStore } from '@/lib/oauth/provider';
import { parseScope } from '@/lib/oauth/types';
import { OAuthAuthorizeForm } from './form';

interface Props {
  searchParams: Promise<{
    response_type?: string;
    client_id?: string;
    redirect_uri?: string;
    scope?: string;
    state?: string;
    code_challenge?: string;
    code_challenge_method?: string;
  }>;
}

export default async function OAuthAuthorizePage({ searchParams }: Props) {
  const params = await searchParams;
  const user = await getCurrentUser();

  // Must be logged in to consent
  if (!user) {
    const currentUrl = `/oauth/authorize?${new URLSearchParams(params as Record<string, string>).toString()}`;
    redirect(`/login?callbackUrl=${encodeURIComponent(currentUrl)}`);
  }

  // Validate required params
  const { response_type, client_id, redirect_uri, scope, state, code_challenge, code_challenge_method } = params;

  if (response_type !== 'code') {
    return <ErrorPage error="unsupported_response_type" description="Only response_type=code is supported." />;
  }
  if (!client_id) {
    return <ErrorPage error="invalid_request" description="Missing client_id parameter." />;
  }
  if (!redirect_uri) {
    return <ErrorPage error="invalid_request" description="Missing redirect_uri parameter." />;
  }
  if (!code_challenge || code_challenge_method !== 'S256') {
    return <ErrorPage error="invalid_request" description="PKCE required. Provide code_challenge with method S256." />;
  }

  // Look up registered client
  const store = getOAuthStore();
  const client = await store.getClient(client_id);
  if (!client) {
    return <ErrorPage error="invalid_client" description="Client not registered. Use /oauth/register first." />;
  }

  // Validate redirect_uri matches registered URI
  if (!client.redirectUris.includes(redirect_uri)) {
    return <ErrorPage error="invalid_request" description="redirect_uri does not match any registered URIs." />;
  }

  const parsedScope = parseScope(scope ?? '');

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg">
        <div className="text-center">
          <span className="text-4xl">🛰️</span>
          <h1 className="mt-2 text-xl font-bold">Authorize Application</h1>
        </div>

        <div className="mt-4 rounded-md bg-muted/50 p-4">
          <p className="text-sm">
            <span className="font-medium">{client.clientName ?? client.clientId}</span>
            {' '}wants to access your ProjectOS account.
          </p>
        </div>

        {parsedScope.projectIds.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Projects requested:</h3>
            <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
              {parsedScope.projectIds.map((id) => (
                <li key={id} className="flex items-center gap-2">
                  <span>📁</span> {id}
                </li>
              ))}
            </ul>
          </div>
        )}

        {parsedScope.roleSlugs.length > 0 && (
          <div className="mt-3">
            <h3 className="text-sm font-semibold">Roles requested:</h3>
            <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
              {parsedScope.roleSlugs.map((slug) => (
                <li key={slug} className="flex items-center gap-2">
                  <span>🎭</span> {slug}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 text-xs text-muted-foreground">
          Logged in as <span className="font-medium">{user.name}</span> ({user.email})
        </div>

        <OAuthAuthorizeForm
          clientId={client_id}
          redirectUri={redirect_uri}
          scope={scope ?? ''}
          state={state ?? ''}
          codeChallenge={code_challenge}
          userId={user.id}
        />
      </div>
    </main>
  );
}

function ErrorPage({ error, description }: { error: string; description: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md text-center">
        <span className="text-5xl">🚫</span>
        <h1 className="mt-4 text-xl font-bold">Authorization Error</h1>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <p className="mt-1 text-xs text-muted-foreground">Error: {error}</p>
        <Link
          href="/portfolio"
          className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Back to Portfolio
        </Link>
      </div>
    </main>
  );
}
