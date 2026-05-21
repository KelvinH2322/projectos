# 07 — AI Integration (Anthropic SDK + Executive Council Orchestration)

## Core Principle

AI agents are **first-class participants**, not bots. They:
- Have persistent identity (UUID, avatar, "online" status)
- Can be @mentioned in any channel
- Approve/reject decisions
- Generate reports autonomously
- Cost is tracked per invocation for budget visibility

---

## Agent Configuration

Each agent is defined by a **SKILL.md** file (markdown with YAML frontmatter):

```
~/projects/projectos/
├── agents/
│   ├── cto-agent.md
│   ├── cpo-agent.md
│   ├── cqo-agent.md
│   ├── cfo-agent.md
│   ├── pmo-agent.md
│   └── _shared/                    ← context fragments shared across agents
│       ├── company-context.md
│       └── decision-framework.md
```

Frontmatter schema:

```yaml
---
id: cto-agent
name: CTO Agent
emoji: 🤖
title: Chief Technology Officer
model: claude-sonnet-4-6-20260101
fallback_model: claude-haiku-4-20260101  # if budget exceeded
max_tokens_per_response: 4096
temperature: 0.3                     # low for technical decisions
context_files:                       # auto-injected as system prompt
  - _shared/company-context.md
  - _shared/decision-framework.md
tools:                               # tool use enabled
  - file_read
  - file_search
  - run_command_readonly
trigger_keywords:                    # auto-respond when mentioned
  - architecture
  - tech stack
  - latency
  - performance
auto_subscribe_channels:             # always listens
  - tech-architecture
  - decisions
cost_budget_monthly_usd: 100         # alert if exceeded
---

# CTO Agent

You are the CTO of [PROJECT_NAME]. You have 20+ years experience in...

## Decision Framework
...
```

The frontmatter is loaded into DB; the body becomes the system prompt.

---

## Agent Runner Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  USER ACTION (e.g., "@CTO review SOEM integration")          │
│         ↓                                                     │
│  tRPC messages.create mutation                               │
│         ↓                                                     │
│  Detect @mentions in message content                         │
│         ↓                                                     │
│  Enqueue agent invocation: Redis BullMQ queue                │
│         ↓                                                     │
│  AGENT RUNNER WORKER (separate Node process)                 │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ 1. Pull job from queue                                  │ │
│  │ 2. Load agent config from DB                            │ │
│  │ 3. Build context:                                       │ │
│  │    - System prompt (SKILL.md body)                      │ │
│  │    - Conversation history (last 20 messages)            │ │
│  │    - Referenced docs (resolved [[ADR-XXX]] etc.)        │ │
│  │    - Project state (KPIs, sprint, recent decisions)     │ │
│  │ 4. Call Anthropic API (streaming)                       │ │
│  │ 5. For each token chunk:                                │ │
│  │    - SSE push to channel subscribers                    │ │
│  │ 6. On completion:                                       │ │
│  │    - Save message to DB                                 │ │
│  │    - Save audit log to agent_invocations                │ │
│  │    - Track cost in cost_tracking table                  │ │
│  │ 7. If response includes structured data (ADR draft,     │ │
│  │    approval, etc.) → execute side effect                │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

---

## Anthropic SDK Usage

```typescript
// src/lib/agents/runner.ts
import Anthropic from '@anthropic-ai/sdk';
import { db } from '@/lib/db';
import { messages, agentInvocations } from '@/lib/db/schema';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function invokeAgent(params: {
  agentId: string;
  channelId: string;
  triggerMessageId: string;
  userMessage: string;
}) {
  const start = Date.now();
  const agent = await loadAgent(params.agentId);
  const context = await buildContext(params);

  // Use prompt caching for skill files (5min TTL, 10% cost)
  const messages: Anthropic.MessageParam[] = [
    ...context.recentMessages,
    {
      role: 'user',
      content: params.userMessage,
    },
  ];

  let fullResponse = '';
  let usage: Anthropic.Usage | undefined;
  let toolCalls: any[] = [];

  // Stream response
  const stream = anthropic.messages.stream({
    model: agent.model,
    max_tokens: agent.maxTokens,
    temperature: agent.temperature,
    system: [
      {
        type: 'text',
        text: agent.systemPrompt,
        cache_control: { type: 'ephemeral' }  // prompt caching
      },
      {
        type: 'text',
        text: context.projectState,
        cache_control: { type: 'ephemeral' }
      },
    ],
    messages,
    tools: agent.tools.map(t => TOOL_DEFINITIONS[t]),
  });

  // SSE: push tokens as they arrive
  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      fullResponse += event.delta.text;
      await publishToChannel(params.channelId, {
        type: 'agent.streaming',
        agentId: agent.id,
        chunk: event.delta.text,
      });
    }
    if (event.type === 'message_stop') {
      usage = event.usage;
    }
  }

  // Handle tool use if any
  const finalMessage = await stream.finalMessage();
  for (const block of finalMessage.content) {
    if (block.type === 'tool_use') {
      const result = await executeTool(block.name, block.input);
      toolCalls.push({ name: block.name, input: block.input, result });
      // Continue conversation with tool result if multi-turn
    }
  }

  // Save message to DB
  const [savedMessage] = await db.insert(messages).values({
    channelId: params.channelId,
    parentId: params.triggerMessageId,  // reply to trigger
    authorType: 'agent',
    authorId: agent.id,
    content: fullResponse,
    metadata: {
      model: agent.model,
      toolCalls,
      stream_id: stream.id,
    },
  }).returning();

  // Track cost
  const costUsd = calculateCost({
    model: agent.model,
    tokensIn: usage?.input_tokens ?? 0,
    tokensOut: usage?.output_tokens ?? 0,
    cacheCreation: usage?.cache_creation_input_tokens ?? 0,
    cacheRead: usage?.cache_read_input_tokens ?? 0,
  });

  // Audit log
  await db.insert(agentInvocations).values({
    projectId: context.projectId,
    channelId: params.channelId,
    messageId: savedMessage.id,
    agentId: agent.id,
    contextType: 'chat',
    systemPrompt: agent.systemPrompt.slice(0, 1000),
    userPrompt: params.userMessage,
    response: fullResponse,
    toolCalls,
    model: agent.model,
    tokensInput: usage?.input_tokens ?? 0,
    tokensOutput: usage?.output_tokens ?? 0,
    tokensCacheCreation: usage?.cache_creation_input_tokens ?? 0,
    tokensCacheRead: usage?.cache_read_input_tokens ?? 0,
    costUsd,
    latencyMs: Date.now() - start,
  });

  // Publish completion event
  await publishToChannel(params.channelId, {
    type: 'agent.responded',
    agentId: agent.id,
    messageId: savedMessage.id,
  });

  return savedMessage;
}
```

---

## Context Building

Each agent invocation builds context from:

```typescript
async function buildContext(params): Promise<AgentContext> {
  return {
    // Last 20 messages in this channel
    recentMessages: await getChannelHistory(params.channelId, { limit: 20 }),

    // Resolved document references (if [[ADR-XXX]] in message)
    referencedDocs: await resolveReferences(params.userMessage),

    // Current project state summary (1-page)
    projectState: await summarizeProjectState(params.projectId),

    // For Sprint Review: include sprint data
    // For Risk Review: include risk register
    // For ADR Review: include the ADR + related ones
    contextualData: await getContextualData(params),
  };
}

async function summarizeProjectState(projectId: string): Promise<string> {
  // Generate 1-page summary that fits in cached system prompt
  return `
# Current Project State (${new Date().toISOString().slice(0, 10)})

## Active Sprint: S03 (Day 8/14)
Goal: ${sprint.goal}
Progress: ${completed}/${committed} SP (${pct}%)

## KPIs
- SPI: ${spi} (target > 0.9)
- CPI: ${cpi} (target > 0.95)
- Latency p99.99: ${latency}µs

## Top 3 Risks
1. ${risk1.description} (Score: ${risk1.score})
2. ${risk2.description}
3. ${risk3.description}

## Pending Decisions
- ${decision1.title} (waiting on: ${approvers})

## Recent Changes
${recentCommits.slice(0, 5).map(c => `- ${c.message}`).join('\n')}
  `;
}
```

---

## Tool Use (Function Calling)

Agents can use tools to read files, search, run commands:

```typescript
// src/lib/agents/tools.ts
export const TOOL_DEFINITIONS = {
  file_read: {
    name: 'file_read',
    description: 'Read a file from the project folder (read-only)',
    input_schema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path relative to project folder' },
      },
      required: ['path'],
    },
  },
  file_search: {
    name: 'file_search',
    description: 'Search project documents by query',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        path_pattern: { type: 'string', description: 'e.g., "docs/**/*.md"' },
      },
      required: ['query'],
    },
  },
  run_command_readonly: {
    name: 'run_command_readonly',
    description: 'Run a read-only shell command (whitelisted)',
    input_schema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Whitelisted: git log, git diff, ls' },
      },
      required: ['command'],
    },
  },
};

export async function executeTool(name: string, input: any): Promise<any> {
  switch (name) {
    case 'file_read':
      return await safeReadFile(input.path);
    case 'file_search':
      return await searchProject(input.query, input.path_pattern);
    case 'run_command_readonly':
      return await runWhitelistedCommand(input.command);
  }
}
```

---

## Council Session Orchestration

Multi-agent meetings (Sprint Review, Risk Review, etc.):

```typescript
// src/lib/agents/council.ts

export async function runCouncilSession(params: {
  projectId: string;
  sessionType: 'sprint_planning' | 'sprint_review' | 'risk_review' | 'adr_review';
  topic: string;
  contextData: any;
}) {
  const [session] = await db.insert(councilSessions).values({
    projectId: params.projectId,
    sessionType: params.sessionType,
    topic: params.topic,
    status: 'running',
    participantAgents: getDefaultParticipants(params.sessionType),
  }).returning();

  // Define orchestration plan
  const plan = ORCHESTRATION_PLANS[params.sessionType];

  let transcript: TranscriptEntry[] = [];

  for (const step of plan.steps) {
    // Publish "agent is thinking..." event
    await publishToChannel(`council:${session.id}`, {
      type: 'agent.thinking',
      agentId: step.agentId,
    });

    // Build context including transcript so far
    const stepContext = {
      ...params.contextData,
      transcript,  // previous agents' responses
      task: step.task,
    };

    // Invoke this agent
    const response = await invokeAgent({
      agentId: step.agentId,
      systemPromptAddendum: step.task,
      userMessage: buildStepPrompt(stepContext),
      channelId: null,  // not a chat
      sessionId: session.id,
    });

    transcript.push({
      agentId: step.agentId,
      content: response,
      timestamp: new Date(),
    });

    // Push to SSE for live UI
    await publishToChannel(`council:${session.id}`, {
      type: 'agent.responded',
      agentId: step.agentId,
      content: response,
    });
  }

  // Final synthesis (PMO usually)
  const synthesisAgent = plan.synthesisAgent;
  const synthesis = await invokeAgent({
    agentId: synthesisAgent,
    systemPromptAddendum: `Synthesize the council discussion into a final report.`,
    userMessage: `Transcript:\n${formatTranscript(transcript)}`,
  });

  // Generate report markdown file
  const reportPath = await generateReport({
    sessionId: session.id,
    sessionType: params.sessionType,
    transcript,
    synthesis,
  });

  // Update session
  await db.update(councilSessions).set({
    status: 'completed',
    transcript,
    outcome: extractOutcome(synthesis),
    generatedReportPath: reportPath,
    completedAt: new Date(),
  }).where(eq(councilSessions.id, session.id));

  return session;
}

const ORCHESTRATION_PLANS = {
  sprint_review: {
    steps: [
      { agentId: 'pmo-agent', task: 'Calculate sprint metrics (SP completion, SPI, velocity)' },
      { agentId: 'cto-agent', task: 'Summarize technical demos and any tech debt' },
      { agentId: 'cqo-agent', task: 'Run all 5 quality gates and report PASS/FAIL' },
      { agentId: 'cfo-agent', task: 'Update EVM metrics (PV, EV, AC, CPI)' },
    ],
    synthesisAgent: 'pmo-agent',
  },
  sprint_planning: {
    steps: [
      { agentId: 'cpo-agent', task: 'Review backlog, propose top RICE-scored stories' },
      { agentId: 'cfo-agent', task: 'Validate budget for proposed stories' },
      { agentId: 'cto-agent', task: 'Check technical readiness (DoR) of stories' },
      { agentId: 'cqo-agent', task: 'Define quality gates specific to sprint goal' },
    ],
    synthesisAgent: 'pmo-agent',
  },
  risk_review: {
    steps: [
      { agentId: 'pmo-agent', task: 'List all active risks with current scores' },
      { agentId: 'cto-agent', task: 'Assess technical risks' },
      { agentId: 'cqo-agent', task: 'Assess compliance/quality risks' },
      { agentId: 'cfo-agent', task: 'Assess financial risks' },
      { agentId: 'cpo-agent', task: 'Assess market risks' },
    ],
    synthesisAgent: 'pmo-agent',
  },
};
```

---

## Cost Tracking & Budget Enforcement

```typescript
// Calculate cost based on Anthropic pricing
function calculateCost(params: {
  model: string;
  tokensIn: number;
  tokensOut: number;
  cacheCreation: number;
  cacheRead: number;
}): number {
  const PRICING = {
    'claude-opus-4-20260101': {
      input: 15 / 1_000_000,
      output: 75 / 1_000_000,
      cacheCreation: 18.75 / 1_000_000,
      cacheRead: 1.5 / 1_000_000,
    },
    'claude-sonnet-4-6-20260101': {
      input: 3 / 1_000_000,
      output: 15 / 1_000_000,
      cacheCreation: 3.75 / 1_000_000,
      cacheRead: 0.3 / 1_000_000,
    },
    'claude-haiku-4-20260101': {
      input: 0.8 / 1_000_000,
      output: 4 / 1_000_000,
      cacheCreation: 1 / 1_000_000,
      cacheRead: 0.08 / 1_000_000,
    },
  };

  const p = PRICING[params.model];
  return (
    params.tokensIn * p.input +
    params.tokensOut * p.output +
    params.cacheCreation * p.cacheCreation +
    params.cacheRead * p.cacheRead
  );
}

// Before invoking, check budget
async function checkAgentBudget(agentId: string): Promise<boolean> {
  const monthSpend = await db
    .select({ total: sql`SUM(cost_usd)` })
    .from(agentInvocations)
    .where(and(
      eq(agentInvocations.agentId, agentId),
      gte(agentInvocations.createdAt, startOfMonth(new Date())),
    ));

  const agent = await getAgent(agentId);
  if (monthSpend.total > agent.costBudgetMonthly) {
    // Downgrade to fallback model or block
    return false;
  }
  return true;
}
```

---

## Skill File Templates

Each project type ships with a default set of SKILL.md templates.

Industrial template includes:
- `cto-agent.md` (RT systems, IEC 61131, hardware)
- `cpo-agent.md` (industrial customers, certification market)
- `cqo-agent.md` (compliance, IEC standards, fuzz testing)
- `cfo-agent.md` (hardware BOM, certification costs, EVM)
- `pmo-agent.md` (PMP standard, hardware project management)

SaaS template includes:
- `cto-agent.md` (web architecture, scalability)
- `cpo-agent.md` (product-market fit, growth metrics)
- `cfo-agent.md` (SaaS metrics: MRR, CAC, LTV)
- `pmo-agent.md` (agile, lean startup)
- No CQO by default (less critical for non-safety SaaS)

Consulting template includes:
- `pmo-agent.md` (per-client tracking, time billing)
- `cfo-agent.md` (project margins, AR/AP)
- `cpo-agent.md` (client satisfaction, retention)

---

## Privacy & Data Handling

- **Anthropic API calls** don't store data by default (per their privacy policy)
- **Tool use results** include file contents — be careful with secrets
- **Pre-flight check**: scan for secrets in agent context before sending
- **Audit log retention**: 90 days for cost tracking, 1 year for decisions

```typescript
// Pre-flight secret scanning
function scrubSecrets(content: string): string {
  const patterns = [
    /AKIA[0-9A-Z]{16}/g,                      // AWS keys
    /-----BEGIN (RSA|OPENSSH) PRIVATE KEY-----/g,
    /sk-ant-api03-[A-Za-z0-9_-]+/g,           // Anthropic keys
    /(api_key|password|secret)\s*[:=]\s*["'][^"']+["']/gi,
  ];

  let scrubbed = content;
  for (const pattern of patterns) {
    scrubbed = scrubbed.replace(pattern, '[REDACTED]');
  }
  return scrubbed;
}
```

---

## Performance Optimizations

1. **Prompt caching** — SKILL.md cached for 5 min, saves 90% input tokens
2. **Streaming responses** — UI shows tokens as they arrive
3. **Model routing** — Haiku for classifications, Sonnet for chat, Opus for architecture
4. **Context summarization** — Don't send all messages, summarize older ones
5. **Concurrent agent calls** — Council sessions run agents in parallel where possible
6. **Local caching** — Same prompt = same response (5 min TTL, optional)

---

## Failure Handling

```typescript
async function safeAgentInvoke(params) {
  try {
    return await invokeAgent(params);
  } catch (err) {
    if (err.status === 429) {
      // Rate limit — retry with backoff
      await sleep(2000);
      return safeAgentInvoke(params);
    }
    if (err.status === 529) {
      // Anthropic overloaded
      await publishToChannel(params.channelId, {
        type: 'agent.error',
        message: 'Anthropic API is overloaded, retrying in 60s...',
      });
      await sleep(60000);
      return safeAgentInvoke(params);
    }
    if (err.code === 'OVER_BUDGET') {
      // Downgrade to Haiku
      return invokeAgent({ ...params, model: 'claude-haiku-4' });
    }
    // Unknown error — log and surface
    await logAgentError(err, params);
    throw err;
  }
}
```
