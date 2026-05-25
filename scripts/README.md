# Scripts

## `migrate-viplc.ts`

Convert an existing markdown-first project (like `~/viplc/`) to a ProjectOS
seed JSON.

### Usage

```bash
# Default: reads $HOME/viplc, writes ./viplc-seed.json
npx tsx scripts/migrate-viplc.ts

# Custom paths
npx tsx scripts/migrate-viplc.ts /path/to/project --out ./out.json
```

### What it imports

| From | Into |
|---|---|
| `manifest.yaml` | `ProjectSummary` + `Phase[]` |
| `docs/decisions/ADR-*.md` | `Decision[]` (with status detection) |
| `CLAUDE.md`, `README.md`, `manifest.yaml`, `AGENTS.md` | Top-level docs |
| `docs/**` recursively | Doc tree (markdown + yaml only) |
| File mtimes (last 10) | `ActivityEvent[]` |

### What it skips (V1)

- Tasks (not present in markdown-first projects; derive from in-flight work)
- KPI time-series (no source of truth in markdown)
- Violations (engine generates these on next eval)
- Audit log (fresh start)
- Channels/messages (clean slate)

### Output

A JSON file matching `InMemoryProjectStore.__seed()` shape. Load with:

```typescript
import seed from './viplc-seed.json';
import { InMemoryProjectStore } from '@/lib/project/store';

const store = new InMemoryProjectStore();
store.__seed(seed);
```

### Vòng 2 plan

When Postgres is wired in Vòng 2, this script will write directly to the DB
via Drizzle instead of producing JSON.
