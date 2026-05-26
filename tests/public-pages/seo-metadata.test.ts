/**
 * Tests for SEO metadata across public pages.
 *
 * Verifies that all public pages export proper metadata
 * for search engines and social sharing.
 *
 * Note: Root layout metadata is not tested here because
 * importing it triggers Next.js/NextAuth runtime modules.
 */

import { describe, it, expect, vi } from 'vitest';

// Mock next/link which some pages import
vi.mock('next/link', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

import { metadata as demoMetadata } from '@/app/demo/page';
import { metadata as docsMetadata } from '@/app/docs/page';
import { metadata as apiMetadata } from '@/app/docs/api/page';
import { metadata as guidesMetadata } from '@/app/docs/guides/page';
import { metadata as loginMetadata } from '@/app/login/layout';
import { metadata as registerMetadata } from '@/app/register/layout';

describe('page-level metadata', () => {
  it.each([
    ['demo', demoMetadata],
    ['docs', docsMetadata],
    ['api reference', apiMetadata],
    ['guides', guidesMetadata],
    ['login', loginMetadata],
    ['register', registerMetadata],
  ])('%s page has title and description', (_name, meta) => {
    expect(meta.title).toBeTruthy();
    expect(meta.description).toBeTruthy();
  });

  it('page titles are short (template appends "— ProjectOS")', () => {
    const pageMetas = [demoMetadata, docsMetadata, apiMetadata, guidesMetadata];
    for (const meta of pageMetas) {
      const title = String(meta.title);
      // Title should NOT include "ProjectOS" — the template adds it
      expect(title).not.toContain('ProjectOS');
    }
  });

  it('demo page has appropriate description', () => {
    expect(demoMetadata.description).toContain('demo');
  });

  it('api reference page has appropriate description', () => {
    expect(apiMetadata.description).toContain('API');
  });

  it('login page has appropriate description', () => {
    expect(loginMetadata.description).toContain('Sign in');
  });

  it('register page has appropriate description', () => {
    expect(registerMetadata.description).toContain('account');
  });
});
