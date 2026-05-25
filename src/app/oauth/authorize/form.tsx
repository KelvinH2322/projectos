'use client';

import { useTransition } from 'react';
import { approveAuthorization, denyAuthorization } from './actions';

interface Props {
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  codeChallenge: string;
  userId: string;
}

export function OAuthAuthorizeForm({
  clientId,
  redirectUri,
  scope,
  state,
  codeChallenge,
  userId,
}: Props) {
  const [isPending, startTransition] = useTransition();

  function handleApprove() {
    startTransition(async () => {
      await approveAuthorization({
        clientId,
        redirectUri,
        scope,
        state,
        codeChallenge,
        userId,
      });
    });
  }

  function handleDeny() {
    startTransition(async () => {
      await denyAuthorization({ redirectUri, state });
    });
  }

  return (
    <div className="mt-6 flex gap-3">
      <button
        onClick={handleApprove}
        disabled={isPending}
        className="flex-1 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {isPending ? 'Authorizing...' : 'Authorize'}
      </button>
      <button
        onClick={handleDeny}
        disabled={isPending}
        className="flex-1 rounded-md border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
      >
        Deny
      </button>
    </div>
  );
}
