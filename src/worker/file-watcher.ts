/**
 * File watcher worker (Vòng 1A).
 *
 * Watches each active project's folder, detects changes to manifest.yaml +
 * docs/**, parses, and mirrors into Postgres (DB index).
 *
 * AUDIT FIX:
 *   - awaitWriteFinish stabilityThreshold: 1000ms (defensive)
 *   - chokidar uses scoped patterns (avoid inotify exhaustion)
 *   - Parser mutex per project (no concurrent parses)
 *
 * For V1, the watcher runs in-process with the Next.js server (via instrumentation).
 * V2 will split it out as a separate Node worker process.
 */

import chokidar, { type FSWatcher } from 'chokidar';
import path from 'path';
import { promises as fs } from 'fs';
import { readManifestFile } from '@/lib/manifest/parse';
import { withProjectLock } from '@/lib/manifest/mutex';
import { sha256 } from '@/lib/fs/safe';

type WatcherInfo = {
  projectId: string;
  folderPath: string;
  watcher: FSWatcher;
};

const activeWatchers = new Map<string, WatcherInfo>();

const WATCH_PATTERNS = [
  'manifest.yaml',
  'manifest.yml',
  'README.md',
  'CLAUDE.md',
  'docs/**/*.md',
  'timeline/**/*.md',
  '.projectos/state.json',
];

const IGNORE_PATTERNS = [
  /node_modules/,
  /\.git[\\/]/,
  /build[\\/]/,
  /dist[\\/]/,
  /\.next[\\/]/,
  /\.log$/,
  /\.projectos[\\/]cache/,
  /\.projectos[\\/]audit\.jsonl/,
];

export interface FileChangeEvent {
  projectId: string;
  projectFolder: string;
  relativePath: string;
  type: 'add' | 'change' | 'unlink';
}

export type FileChangeHandler = (e: FileChangeEvent) => Promise<void>;

/**
 * Start watching a project's folder. Idempotent — calling twice is safe.
 */
export async function watchProject(
  projectId: string,
  folderPath: string,
  onChange: FileChangeHandler
): Promise<void> {
  if (activeWatchers.has(projectId)) {
    await stopWatching(projectId);
  }

  // Verify folder exists
  try {
    await fs.access(folderPath);
  } catch {
    console.warn(
      `[file-watcher] project ${projectId}: folder not accessible: ${folderPath}`
    );
    return;
  }

  const watcher = chokidar.watch(WATCH_PATTERNS, {
    cwd: folderPath,
    ignored: IGNORE_PATTERNS,
    persistent: true,
    ignoreInitial: false, // initial scan to populate DB
    awaitWriteFinish: {
      stabilityThreshold: 1000, // ★ audit-fix: bumped from 500
      pollInterval: 100,
    },
  });

  const handler = (eventType: 'add' | 'change' | 'unlink') => (relPath: string) => {
    // Run inside the per-project mutex
    void withProjectLock(projectId, async () => {
      try {
        await onChange({
          projectId,
          projectFolder: folderPath,
          relativePath: relPath,
          type: eventType,
        });
      } catch (err) {
        console.error(
          `[file-watcher] handler failed for ${relPath}:`,
          err
        );
      }
    });
  };

  watcher
    .on('add', handler('add'))
    .on('change', handler('change'))
    .on('unlink', handler('unlink'))
    .on('error', (err) => {
      console.error(`[file-watcher] project ${projectId} error:`, err);
    });

  activeWatchers.set(projectId, { projectId, folderPath, watcher });

  console.log(`[file-watcher] watching project ${projectId} at ${folderPath}`);
}

export async function stopWatching(projectId: string): Promise<void> {
  const info = activeWatchers.get(projectId);
  if (!info) return;
  await info.watcher.close();
  activeWatchers.delete(projectId);
}

export async function stopAllWatchers(): Promise<void> {
  await Promise.all(
    Array.from(activeWatchers.values()).map((w) => w.watcher.close())
  );
  activeWatchers.clear();
}

/**
 * Default handler: parse manifest.yaml on change, log others.
 * Real DB-sync handlers wire in via watchProject(callback).
 */
export async function defaultManifestHandler(
  e: FileChangeEvent
): Promise<void> {
  if (e.relativePath !== 'manifest.yaml' && e.relativePath !== 'manifest.yml') {
    return;
  }

  if (e.type === 'unlink') {
    console.warn(
      `[file-watcher] manifest.yaml DELETED for project ${e.projectId}`
    );
    return;
  }

  const result = await readManifestFile(
    path.join(e.projectFolder, e.relativePath)
  );

  if (!result.ok) {
    console.error(
      `[file-watcher] manifest invalid for project ${e.projectId}:`
    );
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    return;
  }

  // Compute SHA for cache invalidation
  const raw = await fs.readFile(
    path.join(e.projectFolder, e.relativePath),
    'utf-8'
  );
  const hash = sha256(raw).slice(0, 12);

  console.log(
    `[file-watcher] manifest parsed OK for project ${e.projectId} (sha=${hash}, name="${result.manifest.project.name}")`
  );
}
