#!/usr/bin/env node
/**
 * ViPLC → ProjectOS migration script.
 *
 * Reads:
 *   - ~/viplc/manifest.yaml (if exists) OR builds minimal manifest from CLAUDE.md
 *   - ~/viplc/docs/decisions/*.md  → import as ADRs
 *   - ~/viplc/docs/pmo/*.md         → import as project artifacts (read-only)
 *
 * Outputs:
 *   - JSON file at ~/projectos/data/viplc-seed.json
 *   - Console summary of what was imported
 *
 * Usage:
 *   npx tsx scripts/migrate-viplc.ts [/path/to/viplc]
 *
 * After running:
 *   - Load seed into ProjectOS (Vòng 2 will wire DB import)
 *   - For now: manually copy values to seed file or use in dev console
 */

import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import { parseManifestString } from '../src/lib/manifest/parse';

interface MigratedProject {
  manifest: unknown | null;
  manifestErrors: string[];
  decisions: Array<{
    path: string;
    adrNumber: number;
    title: string;
    status: string;
    bodyMd: string;
  }>;
  pmoDocs: Array<{ path: string; bodyMd: string }>;
  summary: {
    sourceDir: string;
    decisionCount: number;
    pmoDocCount: number;
    hasManifest: boolean;
  };
}

async function migrate(sourceDir: string): Promise<MigratedProject> {
  const out: MigratedProject = {
    manifest: null,
    manifestErrors: [],
    decisions: [],
    pmoDocs: [],
    summary: {
      sourceDir,
      decisionCount: 0,
      pmoDocCount: 0,
      hasManifest: false,
    },
  };

  // 1) Try manifest.yaml
  const manifestPath = path.join(sourceDir, 'manifest.yaml');
  try {
    const raw = await fs.readFile(manifestPath, 'utf-8');
    out.summary.hasManifest = true;
    const parsed = parseManifestString(raw);
    if (parsed.ok) {
      out.manifest = parsed.manifest;
    } else {
      out.manifestErrors = parsed.errors;
    }
  } catch {
    // No manifest — leave as null; UI can offer to bootstrap one
  }

  // 2) docs/decisions/*.md
  const decisionsDir = path.join(sourceDir, 'docs', 'decisions');
  try {
    const files = await fs.readdir(decisionsDir);
    for (const f of files) {
      if (!f.endsWith('.md')) continue;
      const filePath = path.join(decisionsDir, f);
      const body = await fs.readFile(filePath, 'utf-8');
      const adrMatch = f.match(/ADR-?(\d+)/i);
      if (!adrMatch) continue;
      const adrNumber = parseInt(adrMatch[1], 10);

      const titleMatch = body.match(/^#\s+(?:ADR-\d+:\s*)?(.+)$/m);
      const title = titleMatch ? titleMatch[1].trim() : f.replace(/\.md$/, '');

      const statusMatch = body.match(/\*\*Status:?\*\*\s*([^\n]+)/i);
      const statusText = statusMatch ? statusMatch[1].toLowerCase() : '';
      let status = 'proposed';
      if (statusText.includes('accept')) status = 'accepted';
      else if (statusText.includes('reject')) status = 'rejected';
      else if (statusText.includes('deprecat')) status = 'deprecated';

      out.decisions.push({
        path: filePath,
        adrNumber,
        title,
        status,
        bodyMd: body,
      });
    }
    out.summary.decisionCount = out.decisions.length;
  } catch {
    // No decisions dir — OK
  }

  // 3) docs/pmo/*.md
  const pmoDir = path.join(sourceDir, 'docs', 'pmo');
  try {
    const files = await fs.readdir(pmoDir);
    for (const f of files) {
      if (!f.endsWith('.md')) continue;
      const filePath = path.join(pmoDir, f);
      const body = await fs.readFile(filePath, 'utf-8');
      out.pmoDocs.push({ path: filePath, bodyMd: body });
    }
    out.summary.pmoDocCount = out.pmoDocs.length;
  } catch {
    // No pmo dir
  }

  return out;
}

function printSummary(result: MigratedProject): void {
  console.log('\n══════ ViPLC → ProjectOS migration summary ══════\n');
  console.log(`Source: ${result.summary.sourceDir}`);
  console.log(`Manifest: ${result.summary.hasManifest ? '✓ found' : '✗ not present (will need bootstrap)'}`);
  if (result.manifestErrors.length > 0) {
    console.log('  ⚠ Manifest validation errors:');
    for (const err of result.manifestErrors.slice(0, 5)) {
      console.log(`    - ${err}`);
    }
  }
  console.log(`Decisions: ${result.summary.decisionCount}`);
  for (const d of result.decisions.slice(0, 5)) {
    console.log(`  ADR-${String(d.adrNumber).padStart(3, '0')} [${d.status}] ${d.title}`);
  }
  if (result.decisions.length > 5) {
    console.log(`  ... and ${result.decisions.length - 5} more`);
  }
  console.log(`PMO docs: ${result.summary.pmoDocCount}`);
  console.log('\n═══════════════════════════════════════════════\n');
}

async function main(): Promise<void> {
  const sourceArg = process.argv[2];
  const sourceDir = sourceArg
    ? path.resolve(sourceArg)
    : path.join(os.homedir(), 'viplc');

  // Validate source exists
  try {
    await fs.access(sourceDir);
  } catch {
    console.error(`✗ Source directory not found: ${sourceDir}`);
    console.error('  Usage: npx tsx scripts/migrate-viplc.ts [/path/to/viplc]');
    process.exit(1);
  }

  const result = await migrate(sourceDir);
  printSummary(result);

  const outDir = path.join(process.cwd(), 'data');
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, 'viplc-seed.json');
  await fs.writeFile(outPath, JSON.stringify(result, null, 2), 'utf-8');
  console.log(`✓ Seed written: ${outPath}\n`);
  console.log('Next step (Vòng 2):');
  console.log('  - Load seed into Postgres via npm run db:seed:viplc');
  console.log('  - For now: review JSON content + manually wire into store.\n');
}

main().catch((err) => {
  console.error('✗ Migration failed:', err);
  process.exit(1);
});
