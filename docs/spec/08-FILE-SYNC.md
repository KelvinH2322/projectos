# 08 — File System Sync (chokidar + git integration)

## Goal

Bidirectional sync between **project folder** (e.g., `~/viplc/`) and **ProjectOS database**.

Both must remain authoritative — Claude Code edits files directly, ProjectOS UI also edits.

---

## Architecture

```
~/viplc/                                ProjectOS DB
├── docs/                               documents table
│   ├── decisions/ADR-001.md     ←→     row {id, project_id, path: 'docs/decisions/ADR-001.md', content}
│   ├── pmo/risk-register.md      ←→     row + risk rows extracted
│   └── sprints/S01-plan.md       ←→     row + sprint row created
├── CLAUDE.md                     ←→     row, pinned: true
└── ...

       ↑                                 ↑
       │                                 │
       │ chokidar                        │ tRPC mutations
       │ (FS → DB)                       │ (DB → FS via simple-git)
       │                                 │
       └─────────────── Worker ──────────┘
```

**Conflict resolution:** Last-write-wins (with git history as escape hatch)

---

## File Watcher Implementation

```typescript
// worker/file-watcher.ts
import chokidar from 'chokidar';
import { parse as parseFrontmatter } from 'gray-matter';
import { db } from '@/lib/db';
import { documents, projects } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import fs from 'fs/promises';
import path from 'path';
import { publishToChannel } from '@/lib/realtime/redis';
import simpleGit from 'simple-git';

interface ProjectWatcher {
  projectId: string;
  folderPath: string;
  watcher: chokidar.FSWatcher;
}

const activeWatchers = new Map<string, ProjectWatcher>();

export async function startWatchersForAllProjects() {
  const allProjects = await db.query.projects.findMany({
    where: eq(projects.status, 'active'),
  });

  for (const project of allProjects) {
    await startWatcherForProject(project.id, project.folderPath);
  }
}

export async function startWatcherForProject(
  projectId: string,
  folderPath: string
) {
  if (activeWatchers.has(projectId)) {
    await stopWatcherForProject(projectId);
  }

  const watcher = chokidar.watch(folderPath, {
    ignored: [
      /(^|[\/\\])\../,        // hidden files
      /node_modules/,
      /\.git/,
      /build|dist|out/,
      /\.log$/,
    ],
    persistent: true,
    ignoreInitial: false,     // initial scan to populate DB
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 100,
    },
  });

  watcher
    .on('add', (filePath) => handleFileAdded(projectId, folderPath, filePath))
    .on('change', (filePath) => handleFileChanged(projectId, folderPath, filePath))
    .on('unlink', (filePath) => handleFileDeleted(projectId, folderPath, filePath))
    .on('error', (err) => console.error('Watcher error:', err));

  activeWatchers.set(projectId, { projectId, folderPath, watcher });
}

export async function stopWatcherForProject(projectId: string) {
  const w = activeWatchers.get(projectId);
  if (w) {
    await w.watcher.close();
    activeWatchers.delete(projectId);
  }
}

// ============================================================
// File event handlers
// ============================================================

async function handleFileAdded(
  projectId: string,
  folderPath: string,
  absolutePath: string
) {
  // Only process certain file types
  if (!shouldProcess(absolutePath)) return;

  const relativePath = path.relative(folderPath, absolutePath);
  const content = await fs.readFile(absolutePath, 'utf-8');
  const stats = await fs.stat(absolutePath);

  let title = path.basename(relativePath, path.extname(relativePath));
  let frontmatter: any = {};
  let tags: string[] = [];
  let body = content;

  // Parse frontmatter if markdown
  if (absolutePath.endsWith('.md')) {
    const parsed = parseFrontmatter(content);
    frontmatter = parsed.data;
    body = parsed.content;
    title = frontmatter.title ?? extractH1(body) ?? title;
    tags = frontmatter.tags ?? extractTags(body);
  }

  // Get git SHA if file is tracked
  const gitSha = await getGitSha(folderPath, relativePath);

  // Upsert
  const [doc] = await db.insert(documents)
    .values({
      projectId,
      path: relativePath,
      title,
      content,
      frontmatter,
      tags,
      fileSize: stats.size,
      gitSha,
      lastModified: stats.mtime,
    })
    .onConflictDoUpdate({
      target: [documents.projectId, documents.path],
      set: {
        title,
        content,
        frontmatter,
        tags,
        fileSize: stats.size,
        gitSha,
        lastModified: stats.mtime,
        updatedAt: new Date(),
      },
    })
    .returning();

  // Trigger downstream effects
  await processSpecialFiles(projectId, relativePath, body, frontmatter);

  // Notify UI
  await publishToChannel(`project:${projectId}:activity`, {
    type: 'document.added',
    documentId: doc.id,
    path: relativePath,
  });
}

async function handleFileChanged(
  projectId: string,
  folderPath: string,
  absolutePath: string
) {
  if (!shouldProcess(absolutePath)) return;

  const relativePath = path.relative(folderPath, absolutePath);
  const existing = await db.query.documents.findFirst({
    where: and(
      eq(documents.projectId, projectId),
      eq(documents.path, relativePath),
    ),
  });

  if (!existing) {
    return handleFileAdded(projectId, folderPath, absolutePath);
  }

  const content = await fs.readFile(absolutePath, 'utf-8');
  const stats = await fs.stat(absolutePath);

  // Check if content actually changed (chokidar can fire on stat-only changes)
  if (existing.content === content) return;

  let frontmatter = existing.frontmatter ?? {};
  let tags = existing.tags ?? [];
  let body = content;
  let title = existing.title;

  if (absolutePath.endsWith('.md')) {
    const parsed = parseFrontmatter(content);
    frontmatter = parsed.data;
    body = parsed.content;
    title = frontmatter.title ?? extractH1(body) ?? title;
    tags = frontmatter.tags ?? extractTags(body);
  }

  const gitSha = await getGitSha(folderPath, relativePath);

  await db.update(documents).set({
    title,
    content,
    frontmatter,
    tags,
    fileSize: stats.size,
    gitSha,
    lastModified: stats.mtime,
    updatedAt: new Date(),
  }).where(eq(documents.id, existing.id));

  // Re-process for structured data
  await processSpecialFiles(projectId, relativePath, body, frontmatter);

  // Notify UI
  await publishToChannel(`project:${projectId}:activity`, {
    type: 'document.changed',
    documentId: existing.id,
    path: relativePath,
  });

  // If pinned document, post to #general channel
  if (existing.pinned) {
    await postToGeneralChannel(projectId, `📄 \`${relativePath}\` was updated.`);
  }
}

async function handleFileDeleted(
  projectId: string,
  folderPath: string,
  absolutePath: string
) {
  const relativePath = path.relative(folderPath, absolutePath);
  await db.update(documents).set({
    deletedAt: new Date(),
  }).where(and(
    eq(documents.projectId, projectId),
    eq(documents.path, relativePath),
  ));

  await publishToChannel(`project:${projectId}:activity`, {
    type: 'document.deleted',
    path: relativePath,
  });
}

// ============================================================
// Special file processing
// ============================================================

async function processSpecialFiles(
  projectId: string,
  relativePath: string,
  body: string,
  frontmatter: any
) {
  // ADRs in docs/decisions/
  if (relativePath.startsWith('docs/decisions/') && relativePath.endsWith('.md')) {
    await syncAdrFromMarkdown(projectId, relativePath, body, frontmatter);
  }

  // Risk register
  if (relativePath === 'docs/pmo/risk-register.md') {
    await syncRisksFromMarkdown(projectId, body);
  }

  // Sprint plans
  if (relativePath.match(/docs\/sprints\/S\d+-plan\.md/)) {
    await syncSprintFromMarkdown(projectId, relativePath, body, frontmatter);
  }

  // KPI dashboard (extract metrics)
  if (relativePath === 'docs/pmo/kpi-dashboard.md') {
    await extractKpisFromDashboard(projectId, body);
  }
}

async function syncAdrFromMarkdown(
  projectId: string,
  filePath: string,
  body: string,
  frontmatter: any
) {
  // Extract ADR number from filename: ADR-012-xxx.md → 12
  const match = filePath.match(/ADR-(\d+)/);
  if (!match) return;
  const adrNumber = parseInt(match[1]);

  // Parse sections from markdown
  const sections = parseAdrSections(body);

  await db.insert(decisions)
    .values({
      projectId,
      adrNumber,
      title: sections.title ?? frontmatter.title,
      status: frontmatter.status?.toLowerCase() ?? 'proposed',
      context: sections.context,
      decision: sections.decision,
      rationale: sections.rationale,
      alternatives: sections.alternatives ?? [],
      consequences: sections.consequences ?? {},
      validationCriteria: sections.validation,
      filePath,
    })
    .onConflictDoUpdate({
      target: [decisions.projectId, decisions.adrNumber],
      set: {
        title: sections.title,
        status: frontmatter.status?.toLowerCase(),
        context: sections.context,
        decision: sections.decision,
        rationale: sections.rationale,
        alternatives: sections.alternatives,
        consequences: sections.consequences,
        validationCriteria: sections.validation,
      },
    });
}
```

---

## Reverse Sync (DB → File)

When user edits via UI, we write back to filesystem:

```typescript
// src/server/api/routers/documents.ts
import simpleGit from 'simple-git';

export const documentsRouter = router({
  update: protectedProcedure
    .input(z.object({
      id: z.string().uuid(),
      content: z.string(),
      commitMessage: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const doc = await ctx.db.query.documents.findFirst({
        where: eq(documents.id, input.id),
        with: { project: true },
      });
      if (!doc) throw new TRPCError({ code: 'NOT_FOUND' });

      const absolutePath = path.join(doc.project.folderPath, doc.path);

      // Pause file watcher to avoid feedback loop
      pauseWatcher(doc.projectId, doc.path);

      try {
        // Write file
        await fs.writeFile(absolutePath, input.content, 'utf-8');

        // Auto-commit via git
        if (doc.project.settings?.autoCommit !== false) {
          const git = simpleGit(doc.project.folderPath);
          await git.add(doc.path);
          await git.commit(
            input.commitMessage ?? `docs: update ${doc.path} via ProjectOS UI`
          );
        }

        // Update DB
        const [updated] = await ctx.db.update(documents).set({
          content: input.content,
          updatedAt: new Date(),
        }).where(eq(documents.id, input.id)).returning();

        return updated;
      } finally {
        // Resume watcher
        setTimeout(() => resumeWatcher(doc.projectId, doc.path), 1000);
      }
    }),
});
```

---

## Path Safety Validation

**Critical:** Never let users read/write outside their project folder.

```typescript
function validatePath(folderPath: string, requestedPath: string): string {
  const absolute = path.resolve(folderPath, requestedPath);

  // Ensure within project folder
  if (!absolute.startsWith(path.resolve(folderPath))) {
    throw new Error('Path escapes project folder');
  }

  // Block sensitive system paths
  const blocked = ['/etc/', '/sys/', '/proc/', 'C:\\Windows\\', 'C:\\Program Files\\'];
  for (const b of blocked) {
    if (absolute.includes(b)) {
      throw new Error('Sensitive path blocked');
    }
  }

  return absolute;
}
```

---

## Performance Considerations

### Debouncing

```typescript
// Debounce rapid changes (e.g., during git operations)
const debouncedHandlers = new Map<string, NodeJS.Timeout>();

function debouncedFileChanged(projectId: string, absolutePath: string) {
  const key = `${projectId}:${absolutePath}`;
  const existing = debouncedHandlers.get(key);
  if (existing) clearTimeout(existing);

  const timeout = setTimeout(() => {
    handleFileChanged(projectId, folderPath, absolutePath);
    debouncedHandlers.delete(key);
  }, 500);

  debouncedHandlers.set(key, timeout);
}
```

### Initial scan optimization

For large projects (1000+ files), initial scan can be slow.
Use `ignoreInitial: true` and run a one-time `pendingPaths` queue.

### File size limits

```typescript
const MAX_FILE_SIZE = 1024 * 1024;  // 1 MB

function shouldProcess(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  const allowedExts = ['.md', '.mdx', '.txt', '.json', '.yaml', '.yml'];
  if (!allowedExts.includes(ext)) return false;
  // Size check happens in handler
  return true;
}
```

---

## Git Integration

### Auto-commit policy

```typescript
// Per-project setting (default: true)
{
  "autoCommit": true,
  "commitMessageTemplate": "{action}({path}): {summary}",
  "skipPaths": ["docs/scratchpad/**"]
}
```

### Pull from remote (manual trigger)

```typescript
export async function pullProjectChanges(projectId: string) {
  const project = await getProject(projectId);
  const git = simpleGit(project.folderPath);

  // Pause watcher
  await pauseWatcherFor(projectId);

  try {
    const result = await git.pull();
    // After pull, scan all changed files
    if (result.summary.changes > 0) {
      const changedFiles = await git.diff(['--name-only', 'HEAD@{1}', 'HEAD']);
      for (const file of changedFiles.split('\n').filter(Boolean)) {
        const absPath = path.join(project.folderPath, file);
        await handleFileChanged(projectId, project.folderPath, absPath);
      }
    }
    return result;
  } finally {
    await resumeWatcherFor(projectId);
  }
}
```

### Show file history

```typescript
export async function getFileHistory(projectId: string, filePath: string) {
  const project = await getProject(projectId);
  const git = simpleGit(project.folderPath);
  const log = await git.log({ file: filePath, maxCount: 50 });
  return log.all.map(commit => ({
    sha: commit.hash,
    author: commit.author_name,
    date: commit.date,
    message: commit.message,
  }));
}
```

---

## Failure Recovery

### Watcher process crash

```typescript
// worker/index.ts
process.on('uncaughtException', async (err) => {
  console.error('Worker crashed:', err);
  // Save state to disk
  await saveWatcherState();
  // Exit, supervisor will restart
  process.exit(1);
});

process.on('SIGTERM', async () => {
  // Graceful shutdown
  for (const [, watcher] of activeWatchers) {
    await watcher.watcher.close();
  }
  process.exit(0);
});
```

Run worker under PM2 or systemd for auto-restart.

### Stale DB rows (file deleted while watcher was down)

Periodic reconciliation:

```typescript
// Cron: every 6 hours
export async function reconcileProject(projectId: string) {
  const project = await getProject(projectId);
  const dbDocs = await db.query.documents.findMany({
    where: eq(documents.projectId, projectId),
  });

  for (const doc of dbDocs) {
    const absPath = path.join(project.folderPath, doc.path);
    try {
      await fs.access(absPath);
    } catch {
      // File no longer exists
      await db.update(documents).set({ deletedAt: new Date() })
        .where(eq(documents.id, doc.id));
    }
  }

  // Also scan filesystem for files not in DB
  const fsFiles = await glob('**/*.md', { cwd: project.folderPath });
  for (const file of fsFiles) {
    const exists = dbDocs.find(d => d.path === file);
    if (!exists) {
      const absPath = path.join(project.folderPath, file);
      await handleFileAdded(projectId, project.folderPath, absPath);
    }
  }
}
```

---

## Testing the File Sync

```typescript
// tests/integration/file-sync.test.ts
import { test, expect } from 'vitest';
import { startWatcherForProject } from '@/worker/file-watcher';
import fs from 'fs/promises';
import path from 'path';

test('detects new ADR file', async () => {
  const projectFolder = '/tmp/test-project';
  await fs.mkdir(`${projectFolder}/docs/decisions`, { recursive: true });

  await startWatcherForProject('test-project-id', projectFolder);

  // Wait for watcher to be ready
  await new Promise(r => setTimeout(r, 500));

  // Create ADR
  await fs.writeFile(
    `${projectFolder}/docs/decisions/ADR-001-test.md`,
    `---\ntitle: Test\nstatus: proposed\n---\n# Decision`
  );

  // Wait for sync
  await new Promise(r => setTimeout(r, 1000));

  // Verify in DB
  const adr = await db.query.decisions.findFirst({
    where: eq(decisions.adrNumber, 1),
  });
  expect(adr).toBeDefined();
  expect(adr.title).toBe('Test');
});
```
