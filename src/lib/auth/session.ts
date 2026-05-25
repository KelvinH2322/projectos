/**
 * Session Helpers — Vòng 2 Tuần 9
 *
 * RSC-friendly helpers for getting the current user from NextAuth session.
 * Graceful degradation: returns null in dev mode when no auth is configured.
 */

import { auth } from './config';
import { hasDb } from '@/lib/db';

// ────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  image?: string;
}

// ────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────

/** Dev mode fallback user when no DB/auth is configured */
const DEV_USER: SessionUser = {
  id: 'dev-user-00000000-0000-4000-a000-000000000001',
  email: 'khoah@example.com',
  name: 'Khoa (dev)',
  image: undefined,
};

/**
 * Get the current authenticated user from NextAuth session.
 *
 * In dev mode without DATABASE_URL, returns a fallback dev user
 * so pages can render without requiring full auth setup.
 *
 * Returns null if not authenticated (and not in dev fallback mode).
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  // If no DB, return dev fallback (InMemory mode)
  if (!hasDb()) {
    return DEV_USER;
  }

  try {
    const session = await auth();
    if (!session?.user) return null;

    const user = session.user as { id?: string; email?: string | null; name?: string | null; image?: string | null };
    if (!user.id || !user.email) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name ?? user.email,
      image: user.image ?? undefined,
    };
  } catch {
    // Auth might fail if DB is misconfigured — fall back gracefully
    return null;
  }
}

/**
 * Get the current user or throw 401-style error.
 * Use in pages that require authentication.
 */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }
  return user;
}

/**
 * Check if we're running in dev/InMemory mode (no real auth).
 */
export function isDevMode(): boolean {
  return !hasDb();
}
