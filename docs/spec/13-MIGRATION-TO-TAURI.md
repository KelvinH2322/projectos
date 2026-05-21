# 13 — Migration to Tauri Desktop (Phase 4)

## Goal

Wrap the existing Next.js web app into a desktop application using Tauri,
without rewriting the UI. Add native capabilities the browser lacks:

- Direct file system access (no path validation overhead)
- Native notifications (system tray)
- Auto-updater
- Smaller bundle than Electron (15MB vs 200MB)
- Offline-first mode
- OS keychain for secrets

---

## When to Migrate

**Don't migrate too early.** Web-first works for:
- Solo founder use
- Team mode
- Mobile/tablet access

**Migrate to Tauri when:**
- Users complain about browser limitations (file size, paths)
- You need offline-first
- You want app store distribution
- Performance becomes web-app-limited
- ≥1000 active users justify the engineering effort

---

## Architecture After Migration

```
┌─────────────────────────────────────────────────────┐
│        Tauri Desktop App (15-20MB)                  │
│                                                      │
│  ┌────────────────────────────────────────────┐    │
│  │   WebView (system: WKWebView/WebView2)     │    │
│  │   Renders Next.js app (static export)      │    │
│  └────────────────────────────────────────────┘    │
│            ↕ Tauri IPC bridge                       │
│  ┌────────────────────────────────────────────┐    │
│  │   Tauri Rust Core                          │    │
│  │   - File system access (no validation)     │    │
│  │   - System tray, notifications             │    │
│  │   - Auto-updater                           │    │
│  │   - Keychain (secret storage)              │    │
│  └────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
            ↕ HTTPS (still!)
   ┌──────────────────────────────┐
   │  Self-hosted backend         │
   │  (Postgres + Redis + Anthropic) │
   │  Same as web version          │
   └──────────────────────────────┘

OR fully local (Tier 0):
┌─────────────────────────────────────────────────────┐
│        Tauri Desktop App (fully offline)            │
│                                                      │
│  ┌────────────────────────────────────────────┐    │
│  │   WebView (UI)                             │    │
│  └────────────────────────────────────────────┘    │
│  ┌────────────────────────────────────────────┐    │
│  │   Tauri Rust Core + Bundled SQLite        │    │
│  │   No Postgres, no Redis                    │    │
│  │   Direct Anthropic API calls               │    │
│  └────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

---

## Two Deployment Modes

### Mode A: Desktop + Self-hosted Backend (Recommended)

- Desktop app talks to your VPS (same backend)
- Best of both: native app + multi-device sync
- User logs in to their hosted instance

### Mode B: Fully Local (Tier 0)

- Bundle SQLite + everything in the app
- No server needed
- Single-user only
- Anthropic API key stored in OS keychain
- For users who want zero cloud

---

## Step-by-Step Migration

### Step 1: Add Tauri to Existing Next.js Project

```bash
cd projectos
npm install -D @tauri-apps/cli@^2.1
npx tauri init

# Configure during init:
# - App name: ProjectOS
# - Window title: ProjectOS
# - Web assets location: ../out (Next.js static export)
# - Dev server URL: http://localhost:3000
# - Dev command: npm run dev
# - Build command: npm run build && npm run export
```

### Step 2: Configure Next.js for Static Export

```javascript
// next.config.mjs
const nextConfig = {
  output: 'export',  // <-- enable static export
  images: {
    unoptimized: true,
  },
  // For Tauri, all routes must be statically generable
  // OR keep server mode and just open hosted URL in webview
};

export default nextConfig;
```

**Important:** Full static export means no Server Components/Actions.
Alternative: keep Next.js in server mode, run it bundled in Tauri (more complex).

Recommended approach: **convert to SPA mode** for Tauri builds:

```javascript
// next.config.mjs
const isTauri = process.env.TAURI_BUILD === 'true';

const nextConfig = isTauri ? {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
} : {
  // Normal SSR config for web
};
```

### Step 3: Refactor Server Code into Tauri Commands

```rust
// src-tauri/src/main.rs
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;
use serde::{Serialize, Deserialize};
use tauri::Manager;

#[derive(Serialize, Deserialize)]
struct Document {
    id: String,
    path: String,
    content: String,
}

// Tauri command: read file from project folder
#[tauri::command]
async fn read_project_file(
    project_path: String,
    relative_path: String,
) -> Result<String, String> {
    let full_path = PathBuf::from(&project_path).join(&relative_path);

    // Validate path (no escape)
    if !full_path.starts_with(&project_path) {
        return Err("Path escape detected".into());
    }

    tokio::fs::read_to_string(full_path)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn write_project_file(
    project_path: String,
    relative_path: String,
    content: String,
) -> Result<(), String> {
    let full_path = PathBuf::from(&project_path).join(&relative_path);

    if !full_path.starts_with(&project_path) {
        return Err("Path escape detected".into());
    }

    tokio::fs::write(full_path, content)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn list_project_files(project_path: String) -> Result<Vec<String>, String> {
    // Walk directory, return list of markdown files
    // Use walkdir crate
    use walkdir::WalkDir;

    let files: Vec<String> = WalkDir::new(&project_path)
        .into_iter()
        .filter_map(|e| e.ok())
        .filter(|e| e.path().extension().map_or(false, |ext| ext == "md"))
        .map(|e| {
            e.path()
                .strip_prefix(&project_path)
                .unwrap()
                .to_string_lossy()
                .to_string()
        })
        .collect();

    Ok(files)
}

// Anthropic API call from Rust
#[tauri::command]
async fn invoke_claude(
    system_prompt: String,
    messages: Vec<serde_json::Value>,
    model: String,
) -> Result<String, String> {
    let api_key = std::env::var("ANTHROPIC_API_KEY")
        .map_err(|_| "ANTHROPIC_API_KEY not set")?;

    let client = reqwest::Client::new();
    let response = client
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", api_key)
        .header("anthropic-version", "2023-06-01")
        .json(&serde_json::json!({
            "model": model,
            "max_tokens": 4096,
            "system": system_prompt,
            "messages": messages,
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let text = response.text().await.map_err(|e| e.to_string())?;
    Ok(text)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            read_project_file,
            write_project_file,
            list_project_files,
            invoke_claude,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

### Step 4: Call from React

```typescript
// src/lib/tauri/files.ts
import { invoke } from '@tauri-apps/api/core';

export async function readProjectFile(
  projectPath: string,
  relativePath: string
): Promise<string> {
  return await invoke('read_project_file', { projectPath, relativePath });
}

export async function writeProjectFile(
  projectPath: string,
  relativePath: string,
  content: string
): Promise<void> {
  return await invoke('write_project_file', { projectPath, relativePath, content });
}

// Detection helper
export const isTauri = typeof window !== 'undefined'
  && '__TAURI__' in window;
```

### Step 5: Conditional UI for Tauri Features

```typescript
// src/components/DocumentEditor.tsx
import { isTauri, writeProjectFile } from '@/lib/tauri/files';
import { trpc } from '@/lib/trpc/client';

export function DocumentEditor({ doc }: { doc: Document }) {
  const updateMutation = trpc.documents.update.useMutation();

  async function save(content: string) {
    if (isTauri) {
      // Direct file write, no server roundtrip
      await writeProjectFile(doc.project.folderPath, doc.path, content);
    } else {
      // Web mode: through server
      await updateMutation.mutateAsync({ id: doc.id, content });
    }
  }

  // ... rendering
}
```

### Step 6: System Tray + Notifications

```rust
// src-tauri/src/main.rs
use tauri::{SystemTray, SystemTrayMenu, SystemTrayMenuItem, CustomMenuItem};

fn main() {
    let tray_menu = SystemTrayMenu::new()
        .add_item(CustomMenuItem::new("show", "Show"))
        .add_item(CustomMenuItem::new("standup", "Daily Standup"))
        .add_native_item(SystemTrayMenuItem::Separator)
        .add_item(CustomMenuItem::new("quit", "Quit"));

    let tray = SystemTray::new().with_menu(tray_menu);

    tauri::Builder::default()
        .system_tray(tray)
        .on_system_tray_event(|app, event| {
            if let SystemTrayEvent::MenuItemClick { id, .. } = event {
                match id.as_str() {
                    "standup" => {
                        // Trigger daily standup generation
                        app.emit_all("trigger-standup", ()).unwrap();
                    }
                    "quit" => std::process::exit(0),
                    _ => {}
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error");
}
```

### Step 7: Auto-Updater

```bash
# tauri.conf.json
{
  "tauri": {
    "updater": {
      "active": true,
      "endpoints": [
        "https://releases.projectos.dev/{{target}}/{{current_version}}"
      ],
      "dialog": true,
      "pubkey": "YOUR_PUBLIC_KEY_HERE"
    }
  }
}
```

### Step 8: OS Keychain for Secrets

```rust
// Cargo.toml
[dependencies]
keyring = "2"

// src-tauri/src/main.rs
#[tauri::command]
fn store_api_key(key_name: String, value: String) -> Result<(), String> {
    let entry = keyring::Entry::new("projectos", &key_name)
        .map_err(|e| e.to_string())?;
    entry.set_password(&value).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_api_key(key_name: String) -> Result<Option<String>, String> {
    let entry = keyring::Entry::new("projectos", &key_name)
        .map_err(|e| e.to_string())?;
    match entry.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}
```

### Step 9: Build Distributables

```bash
# Build for current platform
npm run tauri build

# Output:
# - macOS:   src-tauri/target/release/bundle/dmg/ProjectOS_1.0.0.dmg
# - Windows: src-tauri/target/release/bundle/msi/ProjectOS_1.0.0_x64.msi
# - Linux:   src-tauri/target/release/bundle/appimage/projectos_1.0.0_amd64.AppImage

# Cross-platform builds via GitHub Actions
```

```yaml
# .github/workflows/tauri-release.yml
name: Tauri Release

on:
  push:
    tags: ['v*']

jobs:
  build:
    strategy:
      matrix:
        platform: [macos-latest, ubuntu-22.04, windows-latest]
    runs-on: ${{ matrix.platform }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - uses: dtolnay/rust-toolchain@stable
      - run: npm ci
      - run: npm run tauri build
      - uses: actions/upload-artifact@v4
        with:
          name: projectos-${{ matrix.platform }}
          path: src-tauri/target/release/bundle/
```

---

## Tauri-Specific Considerations

### What changes from web → Tauri

| Aspect | Web | Tauri Desktop |
|--------|-----|---------------|
| File access | Server-side, validated | Direct via Tauri command |
| File watcher | Server process | OS-level (notify crate) |
| Database | Postgres (server) | SQLite (local) OR remote Postgres |
| Auth | NextAuth + cookies | OS keychain + token |
| Notifications | Web Push | Native (tauri-plugin-notification) |
| File picker | Browser input | Native dialog |
| URL handling | Browser | Native (open external in default browser) |
| Updates | Refresh page | Auto-updater |

### What stays the same

- Entire React/UI codebase
- tRPC routers (if using remote backend)
- Anthropic SDK usage
- All business logic

---

## Estimated Migration Effort

For an existing v1.0 web app:

- **Setup Tauri tooling:** 1 day
- **Configure static export:** 1 day
- **Refactor file ops to Tauri commands:** 3-5 days
- **Add native features (tray, updater, keychain):** 2-3 days
- **Cross-platform testing:** 2-3 days
- **CI/CD for releases:** 1 day
- **Total:** 2-3 weeks

---

## When Tauri Doesn't Make Sense

- Web users would lose feature parity
- Mobile is critical (Tauri Mobile is beta)
- You need iframe embedding
- Team-first product (web is universal)

In those cases, stick with web + PWA install for "app-like" experience.

---

## Bonus: Tauri Mobile (Future)

Tauri 2 supports iOS + Android. Same codebase, mobile-specific tweaks:

```bash
# Initialize mobile
npm run tauri ios init
npm run tauri android init

# Build
npm run tauri ios build
npm run tauri android build
```

This is alpha-quality as of 2026. Re-evaluate when stable.
