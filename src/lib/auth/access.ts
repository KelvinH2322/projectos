/**
 * Access Control Guards — Vòng 2 Tuần 9
 *
 * Server-side functions for checking workspace and project membership.
 * Used by Server Components and Server Actions to scope data access.
 *
 * In dev mode (no DB), all access is granted to the dev user.
 */

import { getCurrentUser, isDevMode, type SessionUser } from './session';

// ────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────

export interface AccessContext {
  user: SessionUser;
  /** Workspace ID the user is accessing (null if global page) */
  workspaceId?: string;
  /** Project slug the user is accessing (null if not project-scoped) */
  projectSlug?: string;
}

export interface AccessResult {
  granted: boolean;
  reason?: string;
  context: AccessContext;
}

// ────────────────────────────────────────────────────────────────────
// Guards
// ────────────────────────────────────────────────────────────────────

/**
 * Require that the current user is a member of ANY workspace.
 * In dev mode, always granted.
 */
export async function requireWorkspaceAccess(): Promise<AccessResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { granted: false, reason: 'Not authenticated', context: { user: user! } };
  }

  // Dev mode: always allowed
  if (isDevMode()) {
    return { granted: true, context: { user, workspaceId: 'ws-personal' } };
  }

  // In DB mode: query workspace_members for this user
  // TODO(Tuần 10): Implement real DB query
  return { granted: true, context: { user } };
}

/**
 * Require that the current user can access a specific project.
 * In dev mode, always granted.
 */
export async function requireProjectAccess(
  projectSlug: string
): Promise<AccessResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      granted: false,
      reason: 'Not authenticated',
      context: { user: user!, projectSlug },
    };
  }

  // Dev mode: always allowed
  if (isDevMode()) {
    return { granted: true, context: { user, projectSlug } };
  }

  // In DB mode: query project_members for this user + project
  // TODO(Tuần 10): Implement real DB query
  return { granted: true, context: { user, projectSlug } };
}
