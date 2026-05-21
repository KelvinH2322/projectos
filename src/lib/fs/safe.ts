/**
 * Safe filesystem operations for ProjectOS.
 *
 * AUDIT FIX #3 (spec-v2.1):
 *   - Atomic writes via temp-file + rename
 *   - Path validation against allowed roots (anti-traversal)
 *   - Size limits
 *
 * Use these instead of `fs.writeFile` whenever writing project files.
 */

import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const FORBIDDEN_PATTERNS = [
  /\/etc\//,
  /\/sys\//,
  /\/proc\//,
  /\/dev\//,
  /\/root\//,
  /\\Windows\\/,
  /\\Program Files/,
  /\.ssh[\\/]/,
  /\.gnupg[\\/]/,
  /\.aws[\\/]/,
];

/**
 * Validate that `relativePath` resolves WITHIN `projectFolder`.
 * Throws if it escapes (e.g., `../../etc/passwd`).
 */
export function validatePath(
  projectFolder: string,
  relativePath: string
): string {
  const absolute = path.resolve(projectFolder, relativePath);
  const projectAbsolute = path.resolve(projectFolder);

  // Allow exact projectFolder path too (for reading the folder itself)
  if (
    absolute !== projectAbsolute &&
    !absolute.startsWith(projectAbsolute + path.sep)
  ) {
    throw new Error(
      `Path escapes project folder: "${relativePath}" → "${absolute}"`
    );
  }

  // Check forbidden patterns
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(absolute)) {
      throw new Error(`Blocked path pattern: ${absolute}`);
    }
  }

  // Check ALLOWED_PROJECT_ROOTS if set
  const allowedRoots = process.env.ALLOWED_PROJECT_ROOTS?.split(',') ?? [];
  if (allowedRoots.length > 0) {
    const allowed = allowedRoots.some((root) => {
      const resolvedRoot = path.resolve(root.trim());
      return absolute.startsWith(resolvedRoot);
    });
    if (!allowed) {
      throw new Error(
        `Path "${absolute}" not within ALLOWED_PROJECT_ROOTS: ${allowedRoots.join(', ')}`
      );
    }
  }

  return absolute;
}

/**
 * Read file safely (with size + path validation).
 */
export async function safeReadFile(
  projectFolder: string,
  relativePath: string
): Promise<string> {
  const absolute = validatePath(projectFolder, relativePath);
  const stats = await fs.stat(absolute);
  if (stats.size > MAX_FILE_SIZE) {
    throw new Error(
      `File too large: ${stats.size} bytes > limit ${MAX_FILE_SIZE}`
    );
  }
  return await fs.readFile(absolute, 'utf-8');
}

/**
 * Write file atomically: write to .tmp then rename.
 *
 * On POSIX systems, rename() is atomic — readers either see the old
 * content or the new content, never a partial write. On NTFS (Windows),
 * fs.rename uses MoveFileEx which is also atomic for same-volume moves.
 *
 * This is REQUIRED for manifest.yaml and docs/ writes to prevent
 * chokidar from picking up partial content.
 */
export async function writeFileSafely(
  projectFolder: string,
  relativePath: string,
  content: string
): Promise<void> {
  const absolute = validatePath(projectFolder, relativePath);

  if (content.length > MAX_FILE_SIZE) {
    throw new Error(
      `Content too large: ${content.length} bytes > limit ${MAX_FILE_SIZE}`
    );
  }

  // Ensure parent dir exists
  await fs.mkdir(path.dirname(absolute), { recursive: true });

  const tempName = `.${path.basename(absolute)}.tmp.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`;
  const tempPath = path.join(path.dirname(absolute), tempName);

  try {
    await fs.writeFile(tempPath, content, { encoding: 'utf-8', flag: 'wx' });
    await fs.rename(tempPath, absolute);
  } catch (err) {
    // Cleanup temp on failure
    await fs.unlink(tempPath).catch(() => {});
    throw err;
  }
}

/**
 * Compute SHA-256 of file content (for file_versions table).
 */
export function sha256(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf-8').digest('hex');
}
