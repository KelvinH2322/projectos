/**
 * DB Seed Script — Vòng 2 Tuần 9
 *
 * Populates a live Postgres database with demo data matching the
 * InMemory seed (demo-seed.ts). Run via:
 *
 *   npm run db:seed
 *
 * Prerequisites:
 *   1. DATABASE_URL must be set in .env.local
 *   2. Run `npm run db:push` first to apply schema
 *   3. Then run this script to populate data
 *
 * This script is idempotent — it uses ON CONFLICT DO NOTHING
 * so it can be run multiple times safely.
 *
 * Wire-up steps for Postgres mode:
 * ─────────────────────────────────
 * 1. Start Postgres: `npm run docker:dev:up`
 * 2. Push schema:    `npm run db:push`
 * 3. Seed data:      `npm run db:seed`
 * 4. Set env:        `USE_DB=true` in .env.local
 * 5. Start app:      `npm run dev`
 *
 * The store providers (project/provider.ts, settings/provider.ts) will
 * automatically use DrizzleProjectStore when USE_DB=true + DATABASE_URL.
 */

import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../src/lib/db/schema';
import bcrypt from 'bcryptjs';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('❌ DATABASE_URL is not set. Add it to .env.local');
  process.exit(1);
}

const client = postgres(connectionString, { max: 1 });
const db = drizzle(client, { schema });

function days(n: number): Date {
  return new Date(Date.now() - n * 86_400_000);
}

async function seed() {
  console.log('🌱 Seeding database...\n');

  // ── 1. Users ─────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('password123', 10);

  const [user1] = await db
    .insert(schema.users)
    .values({
      id: '00000000-0000-4000-a000-000000000001',
      email: 'khoah@example.com',
      name: 'Khoa',
      passwordHash,
    })
    .onConflictDoNothing()
    .returning();
  console.log('  ✅ User: Khoa');

  await db
    .insert(schema.users)
    .values({
      id: '00000000-0000-4000-a000-000000000002',
      email: 'collaborator@example.com',
      name: 'Collaborator',
      passwordHash,
    })
    .onConflictDoNothing();
  console.log('  ✅ User: Collaborator');

  // ── 2. Workspace ─────────────────────────────────────────────
  const WS_ID = '00000000-0000-4000-b000-000000000001';
  await db
    .insert(schema.workspaces)
    .values({
      id: WS_ID,
      name: 'Personal Ventures',
      slug: 'personal',
      ownerId: '00000000-0000-4000-a000-000000000001',
      settings: { description: "Khoa's solo + AI builder portfolio", iconEmoji: '🏠' },
    })
    .onConflictDoNothing();
  console.log('  ✅ Workspace: Personal Ventures');

  // ── 3. Workspace members ─────────────────────────────────────
  await db
    .insert(schema.workspaceMembers)
    .values([
      { workspaceId: WS_ID, userId: '00000000-0000-4000-a000-000000000001', role: 'owner' },
      { workspaceId: WS_ID, userId: '00000000-0000-4000-a000-000000000002', role: 'member' },
    ])
    .onConflictDoNothing();
  console.log('  ✅ Workspace members: 2');

  // ── 4. Projects ──────────────────────────────────────────────
  const VIPLC_ID = '00000000-0000-4000-c000-000000000001';
  const SF_ID = '00000000-0000-4000-c000-000000000002';
  const EV_ID = '00000000-0000-4000-c000-000000000003';

  await db
    .insert(schema.projects)
    .values([
      {
        id: VIPLC_ID,
        workspaceId: WS_ID,
        name: 'ViPLC',
        slug: 'viplc',
        description: 'Make-in-Vietnam Industrial PLC',
        folderPath: '/projects/viplc',
        status: 'active',
        iconEmoji: '⚙️',
        colorHex: '#dc2626',
        startDate: days(90),
      },
      {
        id: SF_ID,
        workspaceId: WS_ID,
        name: 'SmartFarm',
        slug: 'smartfarm',
        description: 'Agricultural IoT — shrimp pond monitoring',
        folderPath: '/projects/smartfarm',
        status: 'active',
        iconEmoji: '🦐',
        colorHex: '#10b981',
        startDate: days(120),
      },
      {
        id: EV_ID,
        workspaceId: WS_ID,
        name: 'EVCharger',
        slug: 'evcharger',
        description: 'EV charging stations — sold IP Jan 2026',
        folderPath: '/projects/evcharger',
        status: 'archived',
        iconEmoji: '🔌',
        colorHex: '#6b7280',
        startDate: days(365),
        endDate: days(30),
      },
    ])
    .onConflictDoNothing();
  console.log('  ✅ Projects: ViPLC, SmartFarm, EVCharger');

  // ── 5. Participants (humans + agents) ────────────────────────
  const KHOA_PARTICIPANT = '00000000-0000-4000-d000-000000000001';
  const PMO_PARTICIPANT = '00000000-0000-4000-d000-000000000010';
  const QA_PARTICIPANT = '00000000-0000-4000-d000-000000000011';

  await db
    .insert(schema.participants)
    .values([
      {
        id: KHOA_PARTICIPANT,
        workspaceId: WS_ID,
        type: 'human',
        userId: '00000000-0000-4000-a000-000000000001',
        displayName: 'Khoa',
        avatarEmoji: '👤',
      },
      {
        id: PMO_PARTICIPANT,
        workspaceId: WS_ID,
        type: 'agent',
        agentName: 'pmo_claude_desktop',
        agentVendor: 'anthropic',
        displayName: 'PMO Advisor (Claude Desktop)',
        avatarEmoji: '🤖',
      },
      {
        id: QA_PARTICIPANT,
        workspaceId: WS_ID,
        type: 'agent',
        agentName: 'qa_cursor',
        agentVendor: 'cursor',
        displayName: 'QA Reviewer (Cursor)',
        avatarEmoji: '🤖',
      },
    ])
    .onConflictDoNothing();
  console.log('  ✅ Participants: 1 human + 2 agents');

  // ── 6. ViPLC Phases ──────────────────────────────────────────
  await db
    .insert(schema.projectPhases)
    .values([
      { id: '00000000-0000-4000-e000-000000000001', projectId: VIPLC_ID, order: 1, name: 'R1: Foundation', status: 'completed', startedAt: days(90), completedAt: days(60) },
      { id: '00000000-0000-4000-e000-000000000002', projectId: VIPLC_ID, order: 2, name: 'R2: Protocols Core', status: 'active', startedAt: days(58) },
      { id: '00000000-0000-4000-e000-000000000003', projectId: VIPLC_ID, order: 3, name: 'R3: Industrial Ethernet', status: 'planned' },
      { id: '00000000-0000-4000-e000-000000000004', projectId: VIPLC_ID, order: 4, name: 'R4: Hardware + Pilots', status: 'planned' },
      { id: '00000000-0000-4000-e000-000000000005', projectId: VIPLC_ID, order: 5, name: 'R5: Certifications + Launch', status: 'planned' },
    ])
    .onConflictDoNothing();
  console.log('  ✅ ViPLC phases: 5');

  // ── 7. ViPLC Tasks ───────────────────────────────────────────
  await db
    .insert(schema.tasks)
    .values([
      { id: '00000000-0000-4000-f000-000000000001', projectId: VIPLC_ID, phaseId: '00000000-0000-4000-e000-000000000001', assigneeId: KHOA_PARTICIPANT, taskKey: 'VPC-001', title: 'PREEMPT_RT kernel install + baseline', status: 'done', isDeliverable: true, tags: ['setup', 'rt-kernel'] },
      { id: '00000000-0000-4000-f000-000000000002', projectId: VIPLC_ID, phaseId: '00000000-0000-4000-e000-000000000002', assigneeId: KHOA_PARTICIPANT, taskKey: 'VPC-042', title: 'SOEM integration spike', status: 'in_progress', isDeliverable: true, tags: ['protocol-core', 'ethercat'] },
      { id: '00000000-0000-4000-f000-000000000003', projectId: VIPLC_ID, phaseId: '00000000-0000-4000-e000-000000000002', assigneeId: KHOA_PARTICIPANT, taskKey: 'VPC-043', title: 'OPC-UA server integration', status: 'in_progress', isDeliverable: true, tags: ['protocol-core'] },
      { id: '00000000-0000-4000-f000-000000000004', projectId: VIPLC_ID, phaseId: '00000000-0000-4000-e000-000000000002', assigneeId: KHOA_PARTICIPANT, taskKey: 'VPC-051', title: 'Modbus TCP slave conformance', status: 'in_progress', isDeliverable: true, tags: ['protocol-core'] },
    ])
    .onConflictDoNothing();
  console.log('  ✅ ViPLC tasks: 4');

  // ── 8. Violations ────────────────────────────────────────────
  await db
    .insert(schema.violations)
    .values([
      { projectId: VIPLC_ID, ruleId: 'wip_limit', violationKey: 'wip_Khoa', severity: 'warning', message: 'Khoa has 3 tasks in_progress (limit: 3)', context: { assignee: 'Khoa', count: 3 } },
      { projectId: SF_ID, ruleId: 'decision_latency', violationKey: 'adr_04', severity: 'critical', message: 'SF-ADR-04 pending 22 days', context: { adr: 4, days: 22 } },
    ])
    .onConflictDoNothing();
  console.log('  ✅ Violations: 2');

  // ── 9. KPI measurements ──────────────────────────────────────
  const kpiValues = [
    { projectId: VIPLC_ID, metricName: 'spi', values: [0.88, 0.90, 0.91, 0.93, 0.95] },
    { projectId: VIPLC_ID, metricName: 'cpi', values: [1.02, 1.04, 1.05, 1.05, 1.05] },
    { projectId: VIPLC_ID, metricName: 'test_coverage', values: [72, 76, 80, 81, 82] },
  ];

  for (const { projectId, metricName, values } of kpiValues) {
    await db
      .insert(schema.kpiMeasurements)
      .values(
        values.map((value, i) => ({
          projectId,
          metricName,
          value,
          timestamp: days(values.length - 1 - i),
        }))
      )
      .onConflictDoNothing();
  }
  console.log('  ✅ KPI measurements: 15 data points');

  // ── 10. Events (activity) ────────────────────────────────────
  await db
    .insert(schema.events)
    .values([
      { projectId: VIPLC_ID, actorId: PMO_PARTICIPANT, type: 'advice_posted', payload: { message: 'Posted advice on WIP violation' }, createdAt: days(0.02) },
      { projectId: VIPLC_ID, actorId: KHOA_PARTICIPANT, type: 'task_completed', payload: { message: 'Completed VPC-002: Process Image kernel module' }, createdAt: days(2) },
      { projectId: VIPLC_ID, actorId: QA_PARTICIPANT, type: 'measurement', payload: { message: 'Recorded test_coverage = 82%' }, createdAt: days(0.5) },
    ])
    .onConflictDoNothing();
  console.log('  ✅ Events: 3');

  console.log('\n🎉 Database seeded successfully!');
  console.log('   Set USE_DB=true in .env.local to enable Postgres mode.\n');
  await client.end();
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
