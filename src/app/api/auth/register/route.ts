/**
 * Registration endpoint — creates user + initial workspace
 *
 * POST /api/auth/register
 * Body: { email, name, password }
 */

import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users, workspaces, workspaceMembers } from '@/lib/db/schema';

const schema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(100),
  password: z.string().min(8).max(200),
});

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 40);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { email, name, password } = parsed.data;

  // Check if user exists
  const existing = await db.query.users.findFirst({
    where: eq(users.email, email),
  });
  if (existing) {
    return NextResponse.json(
      { error: 'Email already registered' },
      { status: 409 }
    );
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const result = await db.transaction(async (tx) => {
      // Create user
      const [user] = await tx
        .insert(users)
        .values({ email, name, passwordHash })
        .returning();

      // Create default workspace
      const workspaceSlug = slugify(name) + '-' + user.id.slice(0, 8);
      const [workspace] = await tx
        .insert(workspaces)
        .values({
          name: `${name}'s Workspace`,
          slug: workspaceSlug,
          ownerId: user.id,
        })
        .returning();

      // Add user as admin
      await tx.insert(workspaceMembers).values({
        workspaceId: workspace.id,
        userId: user.id,
        role: 'admin',
      });

      return { userId: user.id, workspaceId: workspace.id };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('Registration error:', err);
    return NextResponse.json(
      { error: 'Failed to create account' },
      { status: 500 }
    );
  }
}
