# writing-studio

[中文](README.md)

A local writing studio for long-form fiction: single-user, binds `127.0.0.1` only, reads and writes your own Markdown vault directly (Obsidian-compatible), with the panel's own data (SQLite) kept entirely out of the vault.

## Read these two things first

- **The interface and the AI prompts are in Simplified Chinese only.** The `localePreset` setting in the project config only affects sidebar section headings and lint rules (`en` has no built-in rules).
- **There is no authentication.** The panel listens on this machine only, but any other process on the same machine can read and write your vault, and can spend your AI account's credits through the CLI you configured. See [SECURITY.md](SECURITY.md).

## What it is

- **Vault editing and drafts**: the panel lists the chapter tree your project config describes. You can edit the manuscript, drafts, the sidebar files you declare, and the relationship tables. If a file changed elsewhere, the save is stopped instead of overwriting it. Drafts are written inside the vault, so Obsidian sees them too.
- **Sidebar**: shows the setting index, characters, writing status, and foreshadowing, and refreshes when the files change elsewhere. Content marked as author-only is left out of the writer AI's context; the marker text is set by `authorOnlyMarkers`.
- **Rewrites and versions**: an AI rewrite is shown as a comparison first. It enters the editor only after you confirm, and the vault only after you save. The text before and after a rewrite and every save are recorded, so you can compare and restore versions.
- **Canon conflict check**: the AI checks the current chapter against your setting notes and lists contradictions in the panel.
- **AI backends**: works with Claude Code, Codex, OpenCode, Grok CLI, and Pi. The built-in `echo` backend needs no external program and is good for a first try. External CLIs can only use the writer profile for now; only `echo` supports the planner profile.
- **Relationship graph**: once a project has a `graph` config, a graph shows how characters, places, and so on relate. Relationships come only from Markdown tables you write. The default is a local 2D graph around the current document, and you can switch to a global 3D graph or a list. Graph data is not given to the AI automatically. See [how to write the tables](docs/design/2026-07-22-worldgraph.md) (in Chinese).

## What you need

- Node.js >= 22
- pnpm 11.5.2 (the repo pins the exact version via Corepack; `corepack enable` picks it up automatically)
- A Markdown vault you want to write in (not required up front — the repo ships a minimal example)
- macOS, if you want to write with Claude, OpenCode, Grok, or Codex in its default mode: they rely on macOS's `sandbox-exec` to restrict file access. `echo`, `pi`, and Codex with `WRITING_STUDIO_CODEX_SANDBOX=native` work on any platform; see [SECURITY.md](SECURITY.md) for how far each is isolated

## Install

```bash
git clone https://github.com/lepetitprince716-prog/writing-studio-oss.git
cd writing-studio-oss
corepack enable
pnpm install
```

## First run

Right after cloning you can run `pnpm dev`: if `data/registry.json` doesn't exist yet, the server still starts normally, `GET /api/projects` returns an empty array, and nothing on disk is scanned or modified. To see something, register a project first:

```bash
cp data/registry.example.json data/registry.json
pnpm dev
```

Then open `http://localhost:5183` in your browser.

`registry.example.json` enables the repo's minimal example vault (`examples/basic-vault`) by default: one manuscript chapter, one setting index, one character card, one writing-status record, and a two-node relationship graph, all placeholder content. Keep the writing-status file: `graph.stopSourceId` points at it, and without it the graph's writer view returns an error. To start from an empty list instead, set that entry's `enabled` to `false`.

## Pointing at your own vault

There are two ways to register a real project.

**Option one: hand-write a registry entry.** Edit `data/registry.json`, add an entry pointing at your vault, and put a `.writing-studio/project.json` inside that vault (you can copy `examples/basic-vault/.writing-studio/project.json` and adjust it to your own directory layout). The project `id` must match in both places.

**Option two: use the scaffolding command**, which generates an empty skeleton and registers it for you:

```bash
pnpm --filter @writing-studio/server create-project -- \
  --id my-novel --name "Project display name" --vault /absolute/path/to/your-vault --locale en
```

`--locale` accepts `zh-CN` (default) or `en`. It sets the skeleton's file names and headings, and which lint rules load. It does not turn the UI or the AI prompts into English. The skeleton's setting-index and character-card examples are placeholder markers only; once you fill in real content, or move an example out of its comment, remove the marker itself. A new project's writing-status "story stop" section starts empty: the author view shows the full graph with a "no stop point yet" notice, and the writer view is empty. Once you write a chapter reference into the stop-point section, the writer view shows content up to that chapter. Creating a chapter alone does not move the stop point.

`vaultRoot` can be an absolute path, or a path relative to the directory `registry.json` lives in.

After hand-writing or editing `project.json`, you can validate it on its own with `pnpm --filter @writing-studio/server validate-config -- <absolute vault root> [--json]` — a read-only check of the schema and cross-field constraints (such as whether `graph.stopSourceId` resolves), which does not modify anything.

## Configuring a project

The vault's `.writing-studio/project.json` describes the project's structure. Below is an excerpt of the common fields, not a complete file; the full example is `examples/basic-vault/.writing-studio/project.json`:

```jsonc
{
  "schemaVersion": 1,
  "id": "project identifier, must match the registry entry",
  "displayName": "project display name",
  "localePreset": "en",               // or "zh-CN"; see above
  "contentTree": { "root": "manuscript directory name", "levels": [ /* chapter-tree level patterns */ ] },
  "draftsDir": "drafts directory name",
  "sidebarSources": [ /* parsing rules for setting-index, character-card, writing-status, etc. Markdown files */ ],
  "graph": { "schemaVersion": 1 /* optional; declaring it enables the read-only relationship graph */ },
  "aiProfiles": {
    "writer": { "readable": ["globs the AI may read"], "forbidden": [], "contextSources": ["sidebar source ids auto-injected each turn"] },
    "planner": { /* required, same fields as writer; external CLIs do not use it yet, so copy the example */ },
    "defaultProfile": "writer"
  },
  "defaultAgentId": "default agent id, e.g. echo"
}
```

A few security-relevant fields worth knowing:

- `aiProfiles.<name>.readable` / `forbidden`: glob allow/deny lists; deny always wins.
- `contextSources`: sidebar sources auto-injected into model context each turn; author-only content is filtered out first, and `plain` sources cannot be auto-injected.
- `lint`: custom style rules, disabling built-in rules by id, replacing the idiom-stacking word list.
- `graph`: needs its own `schemaVersion` (currently 1), the relationship file path, and a data source id that resolves the stop point; if unset, no graph entry point is exposed anywhere.

The writing-status data source (the `sidebarSources` entry whose `parserConfig.kind` is `writingStatus`) looks up each section in the writing-status file by the heading name in `parserConfig.sectionHeadings`. Leave that field unset and each section matches its `localePreset` locale's default heading instead (under `zh-CN`, the storylines section defaults to the heading 故事线; the other sections work the same way). If your writing-status file uses a different heading — whether from an older convention or your own habit — put the actual heading text into `sectionHeadings.storylines` (and the matching field for any other section: `stopPoint`, `activeForeshadow`, `characterOneLiners`, `redLines`, `expressionBaseline`) so parsing recognizes it.

The zod schemas in `packages/contract` define every field.

## Running it

```bash
pnpm dev          # start server + web together, dev mode
pnpm build        # production build for web
```

Common environment overrides:

```bash
WRITING_STUDIO_DATA_DIR=/absolute/path      # where the panel's own data (SQLite, registry) lives; defaults to data/ in the repo
WRITING_STUDIO_REGISTRY_PATH=/absolute/path/to/registry.json   # changes only the registry file's location
WRITING_STUDIO_PORT=8787                    # server port
WRITING_STUDIO_WEB_PORT=5183                # web port; Vite proxies API/WebSocket traffic to the server port above
WRITING_STUDIO_RUN_TIMEOUT_MS=600000        # timeout for a single Agent CLI run (chat, rewrite, etc.); defaults to 300000 (5 minutes)
WRITING_STUDIO_GENERATE_TIMEOUT_MS=900000   # timeout for a whole-chapter generation run (origin: generate); defaults to 600000 (10 minutes)
```

Don't commit your personal `data/registry.json` or any `.sqlite` file — `.gitignore` already excludes them. The only template meant to be committed is `data/registry.example.json`.

The manuscript editor prefers `LXGW WenKai` if it's installed locally, falling back to Source Han Serif or a system serif font otherwise. Nothing is fetched over the network for fonts; install one yourself if you want it.

## Wiring up an AI backend

The built-in `echo` backend needs no external program and is enough to smoke-test the whole UI/API flow. To wire up a real model, point the corresponding CLI's executable path: `WRITING_STUDIO_CLAUDE_PATH`, `WRITING_STUDIO_CODEX_PATH`, `WRITING_STUDIO_OPENCODE_PATH`, and `WRITING_STUDIO_GROK_PATH` default to a bare-command `PATH` lookup; `WRITING_STUDIO_PI_PATH` defaults to `~/.local/bin/pi` (an absolute path, not looked up on `PATH`). All of them can be overridden explicitly:

```bash
WRITING_STUDIO_CLAUDE_PATH=/path/to/claude \
WRITING_STUDIO_CODEX_PATH=/path/to/codex \
WRITING_STUDIO_CODEX_SANDBOX=seatbelt \
WRITING_STUDIO_OPENCODE_PATH=/path/to/opencode \
WRITING_STUDIO_GROK_PATH=/path/to/grok \
WRITING_STUDIO_PI_PATH=/path/to/pi \
pnpm dev
```

The panel probes each CLI and only lets you pick the ones available right now.

The model catalog is just a hint for the selector, not a server-side allowlist. To override an agent's preset model list, add `agent-models.json` in the panel's data directory (`WRITING_STUDIO_DATA_DIR`, `data/` by default):

```json
{
  "opencode": [
    { "id": "provider/model-id", "label": "My display label", "isDefault": true }
  ]
}
```

For the security model and credential boundary — which processes can read/write your vault, whose credentials an AI CLI actually runs with — see [SECURITY.md](SECURITY.md).

## Tests

```bash
pnpm typecheck    # type-checks every workspace; the gate for contract changes
pnpm test         # tests across every workspace: contract + server + web
pnpm verify       # typecheck → build → test, in order
```

Some tests only run on macOS; seeing them skipped on other platforms is normal. Optional test switches are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Reference docs

- [SECURITY.md](SECURITY.md) — threat model, the authentication boundary, sandbox platform limits, the AI CLI credential model
- [CONTRIBUTING.md](CONTRIBUTING.md) — dev setup, `pnpm verify`, workspace layout
- [docs/design/2026-07-22-worldgraph.md](docs/design/2026-07-22-worldgraph.md) — how to write the relationship tables, what the time and visibility fields mean, and the `graph` config (in Chinese)
- [docs/design/2026-07-24-context-menu.md](docs/design/2026-07-24-context-menu.md) — the panel's shared context-menu component, positioning, and per-surface behavior
- `examples/basic-vault/` — a minimal, runnable vault template with a sample project config

## License

[MIT](LICENSE)
