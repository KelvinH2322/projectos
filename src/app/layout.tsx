import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://projectos.dev';

export const metadata: Metadata = {
  title: {
    default: 'ProjectOS — AI-Native Project Management',
    template: '%s — ProjectOS',
  },
  description:
    'Replace Slack + Notion + Linear + Tableau with one MCP-native platform where humans and AI agents collaborate on projects.',
  keywords: [
    'project management',
    'AI agents',
    'MCP',
    'Model Context Protocol',
    'Claude',
    'governance',
    'KPI',
  ],
  authors: [{ name: 'ProjectOS' }],
  creator: 'ProjectOS',
  metadataBase: new URL(siteUrl),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteUrl,
    siteName: 'ProjectOS',
    title: 'ProjectOS — AI-Native Project Management',
    description:
      'One MCP-native platform where humans and AI agents collaborate on projects.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ProjectOS — AI-Native Project Management',
    description:
      'One MCP-native platform where humans and AI agents collaborate on projects.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans">
        {/* Skip to main content — accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-none"
        >
          Skip to main content
        </a>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
