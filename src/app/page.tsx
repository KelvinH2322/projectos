/**
 * Landing / Portfolio dashboard
 * Vòng 1A: smoke test (health endpoint via RSC fetch) + welcome
 * Vòng 1B+: Will become Portfolio Dashboard (multi-project view)
 */

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type HealthResponse = {
  status: "healthy" | "degraded" | "unreachable";
  version?: string;
  timestamp?: string;
  checks?: Record<string, { ok: boolean; latencyMs: number | null }>;
  error?: string;
};

async function getHealth(): Promise<HealthResponse> {
  try {
    // Server-side fetch — call our own API route
    // Use absolute URL via env (or relative if same-origin) for Next.js 16 RSC
    const url = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/api/health`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok && res.status !== 503) {
      return { status: "unreachable", error: `HTTP ${res.status}` };
    }
    return (await res.json()) as HealthResponse;
  } catch (err) {
    return { status: "unreachable", error: String(err) };
  }
}

export default async function HomePage() {
  const health = await getHealth();

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-4xl space-y-8">
        <header>
          <h1 className="text-4xl font-bold tracking-tight">ProjectOS</h1>
          <p className="mt-2 text-muted-foreground">
            Multi-project AI-native command center — Vòng 1A (Engine + MCP)
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              System Status
              <span
                className={`inline-flex h-2 w-2 rounded-full ${
                  health.status === "healthy"
                    ? "bg-green-500"
                    : health.status === "degraded"
                      ? "bg-yellow-500"
                      : "bg-red-500"
                }`}
              />
              <span className="text-sm font-normal text-muted-foreground">
                {health.status}
              </span>
            </CardTitle>
            <CardDescription>Database connectivity smoke test (RSC + REST)</CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-md bg-muted p-4 text-xs">
              {JSON.stringify(health, null, 2)}
            </pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vòng 1A in progress</CardTitle>
            <CardDescription>
              Foundation đang xây. Xem <code>docs/spec-v2/09-ROADMAP.md</code> để biết lộ trình.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button render={<Link href="/login" />}>Sign in</Button>
            <Button variant="outline" render={<Link href="/register" />}>
              Create account
            </Button>
          </CardContent>
        </Card>

        <div className="text-xs text-muted-foreground">
          Vòng 1A: Schema v2 + MCP server + Governance engine (3 tuần)
        </div>
      </div>
    </main>
  );
}
