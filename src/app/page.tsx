/**
 * Landing / Portfolio dashboard
 * Phase 0: smoke test (health endpoint) + welcome
 * Phase 1+: Will become Portfolio Dashboard (multi-project view)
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
import { api } from "@/lib/trpc/server";

export default async function HomePage() {
  // Smoke test: call tRPC from RSC
  const caller = await api();
  const health = await caller.health.status().catch((err) => ({
    status: "unreachable" as const,
    error: String(err),
  }));

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-4xl space-y-8">
        <header>
          <h1 className="text-4xl font-bold tracking-tight">ProjectOS</h1>
          <p className="mt-2 text-muted-foreground">
            Multi-project AI-native command center — Phase 0 (Foundation)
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
            <CardDescription>tRPC + Database smoke test</CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-md bg-muted p-4 text-xs">
              {JSON.stringify(health, null, 2)}
            </pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Welcome to Phase 1</CardTitle>
            <CardDescription>
              The foundation is in place. Next steps in{" "}
              <code>docs/spec/14-ROADMAP.md</code>.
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
          Phase 0 ✅ Repo + deps + Drizzle schema + tRPC + NextAuth scaffolded.
        </div>
      </div>
    </main>
  );
}
