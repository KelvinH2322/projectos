/**
 * Manifest YAML parser — load file from disk + validate.
 *
 * Public surface:
 *   - readManifestFile(filePath): parse YAML + validate Zod schema
 *   - parseManifestString(yaml): parse a string (for UI editor preview)
 */

import { promises as fs } from 'fs';
import YAML from 'yaml';
import { parseManifest, type ParseResult } from './schema';

/**
 * Read manifest.yaml from disk, parse YAML, validate.
 */
export async function readManifestFile(filePath: string): Promise<ParseResult> {
  let raw: string;
  try {
    raw = await fs.readFile(filePath, 'utf-8');
  } catch (err) {
    return {
      ok: false,
      errors: [`Cannot read manifest file: ${String(err)}`],
    };
  }
  return parseManifestString(raw);
}

/**
 * Parse + validate manifest from string content.
 */
export function parseManifestString(raw: string): ParseResult {
  let yaml: unknown;
  try {
    yaml = YAML.parse(raw);
  } catch (err) {
    return {
      ok: false,
      errors: [`Invalid YAML: ${String(err)}`],
    };
  }

  if (yaml === null || yaml === undefined) {
    return { ok: false, errors: ['Manifest is empty'] };
  }

  return parseManifest(yaml);
}
