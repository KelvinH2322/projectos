import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create your free ProjectOS account and start managing projects with AI agents.',
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
