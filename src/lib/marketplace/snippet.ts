/**
 * YAML snippet generator for one-click role installation.
 *
 * Generates a manifest.yaml-compatible snippet that users can paste
 * into their project's custom_roles section.
 */

import type { RoleTemplate } from './types';

/**
 * Generate a YAML snippet for installing a role template into manifest.yaml.
 */
export function generateInstallSnippet(template: RoleTemplate): string {
  const lines: string[] = [];

  lines.push(`# Add to your manifest.yaml under custom_roles:`);
  lines.push(`- slug: "${template.slug}"`);
  lines.push(`  name: "${template.name}"`);
  lines.push(`  description: "${template.summary}"`);

  if (template.extendsRole) {
    lines.push(`  extends: "${template.extendsRole}"`);
  }

  // Permissions
  lines.push(`  permissions:`);
  for (const p of template.permissions) {
    lines.push(`    - "${p}"`);
  }

  // Allowed tools
  lines.push(`  allowed_tools:`);
  for (const t of template.allowedTools) {
    lines.push(`    - "${t}"`);
  }

  // Allowed resources
  if (template.allowedResources.length > 0) {
    lines.push(`  allowed_resources:`);
    for (const r of template.allowedResources) {
      lines.push(`    - "${r}"`);
    }
  }

  // Prompt template
  if (template.promptTemplate) {
    lines.push(`  prompt: |`);
    const promptLines = template.promptTemplate.split('\n');
    for (const pl of promptLines) {
      lines.push(`    ${pl}`);
    }
  }

  return lines.join('\n');
}
