/**
 * NextAuth v5 configuration
 *
 * Phase 1: Credentials provider (email + password)
 * Phase 2: Add GitHub, Google OAuth
 */

import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { hasDb, getDb } from '@/lib/db';
import { users } from '@/lib/db/schema';

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

// DrizzleAdapter must receive a real DB instance, not the lazy Proxy.
// When DATABASE_URL is not set (dev/InMemory mode), skip the adapter —
// JWT sessions work fine without it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const adapter = hasDb() ? (DrizzleAdapter(getDb()) as any) : undefined;

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter,
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // refresh once per day
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        if (!hasDb()) return null; // No DB → cannot authenticate via credentials

        const database = getDb();
        const user = await database.query.users.findFirst({
          where: eq(users.email, parsed.data.email),
        });
        if (!user || !user.passwordHash) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name ?? user.email,
          image: user.avatarUrl ?? undefined,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.userId && session.user) {
        (session.user as { id?: string }).id = token.userId as string;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/auth/error',
  },
  trustHost: true,
});
